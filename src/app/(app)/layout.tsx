import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/app-shell';
import type { UserRole } from '@/lib/auth';

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [
    { data: profileRow, error: profileError },
    { data: notifications, error: notificationsError },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, full_name, email, role, job_title, departments!profiles_department_id_fkey(name)'
      )
      .eq('id', user.id)
      .single(),
    supabase
      .from('notifications')
      .select('id, title, message, type, link, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  if (profileError || !profileRow) {
    console.error(
      '[ProtectedAppLayout] Failed to load profile for user:',
      user.id,
      profileError
    );
    throw new Error(
      `Failed to load user profile${profileError?.message ? `: ${profileError.message}` : ''}`
    );
  }

  if (notificationsError) {
    console.error(
      '[ProtectedAppLayout] Failed to load notifications for user:',
      user.id,
      notificationsError
    );
  }

  const deptRel = profileRow.departments as
    | { name: string }
    | { name: string }[]
    | null
    | undefined;
  const departmentName = Array.isArray(deptRel)
    ? deptRel[0]?.name ?? null
    : deptRel?.name ?? null;

  const profile = {
    id: profileRow.id,
    full_name: profileRow.full_name,
    email: profileRow.email,
    role: profileRow.role as UserRole,
    job_title: profileRow.job_title ?? null,
    departmentName,
  };

  return (
    <AppShell
      profile={profile}
      initialNotifications={notifications ?? []}
    >
      {children}
    </AppShell>
  );
}
