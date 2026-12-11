import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { canAccessRoute, getRoleHomePath, type UserRole } from '@/lib/auth';
import type { Database } from '@/types/database';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          if (headers) {
            Object.entries(headers).forEach(([key, value]) =>
              supabaseResponse.headers.set(key, value)
            );
          }
        },
      },
    }
  );

  // IMPORTANT: Do not run code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const userId = claims?.sub;

  const pathname = request.nextUrl.pathname;
  const isPublicAuthRoute =
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/auth');

  const redirectWithCookies = (targetPathname: string) => {
    const url = request.nextUrl.clone();
    url.pathname = targetPathname;
    url.search = '';
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  };

  if (!userId) {
    if (pathname.startsWith('/api/')) {
      return supabaseResponse;
    }
    if (!isPublicAuthRoute) {
      return redirectWithCookies('/login');
    }
    return supabaseResponse;
  }

  // Authenticated user: resolve role from profiles (with app_metadata fallback)
  let role: UserRole =
    ((claims?.app_metadata as { role?: UserRole } | undefined)?.role) ??
    'employee';

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();

  if (profile?.role) {
    role = profile.role;
  }

  if (pathname === '/' || pathname.startsWith('/login')) {
    return redirectWithCookies(getRoleHomePath(role));
  }

  if (pathname.startsWith('/requests') && (role === 'admin' || role === 'manager')) {
    return redirectWithCookies('/approvals');
  }

  if (!canAccessRoute(pathname, role)) {
    return redirectWithCookies(getRoleHomePath(role));
  }

  return supabaseResponse;
}
