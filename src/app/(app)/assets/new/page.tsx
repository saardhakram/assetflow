import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/auth';
import type {
  CategoryOption,
  DepartmentOption,
  LocationOption,
} from '@/lib/assets-data';
import { AssetForm } from '@/components/assets/asset-form';

export const dynamic = 'force-dynamic';

export default async function NewAssetPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, department_id')
    .eq('id', user.id)
    .single();

  const userRole = (profile?.role ?? 'employee') as UserRole;
  if (userRole !== 'admin' && userRole !== 'manager') {
    redirect('/assets');
  }

  const [categoriesRes, locationsRes, departmentsRes, tagRes] =
    await Promise.all([
      supabase
        .from('categories')
        .select('id, name, code, icon, useful_life_years, default_salvage_percent')
        .order('name'),
      supabase
        .from('locations')
        .select('id, name, code, building, floor, city')
        .order('name'),
      supabase.from('departments').select('id, name, code').order('name'),
      supabase.rpc('generate_next_asset_tag'),
    ]);

  const suggestedTag = tagRes.data ?? 'AST-0001';

  return (
    <AssetForm
      mode="create"
      suggestedTag={suggestedTag}
      categories={(categoriesRes.data ?? []) as CategoryOption[]}
      locations={(locationsRes.data ?? []) as LocationOption[]}
      departments={(departmentsRes.data ?? []) as DepartmentOption[]}
      userId={user.id}
      userRole={userRole}
      userDepartmentId={profile?.department_id ?? null}
    />
  );
}
