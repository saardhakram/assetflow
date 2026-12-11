import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/auth';
import {
  unwrapOne,
  type AssetWithValueRow,
  type CategoryOption,
  type DepartmentOption,
  type EmployeeOption,
  type LocationOption,
} from '@/lib/assets-data';
import { AssetsRegisterClient } from '@/components/assets/assets-register-client';

export const dynamic = 'force-dynamic';

export default async function AssetsPage({
  searchParams,
}: {
  searchParams?: { q?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [
    profileRes,
    assetsRes,
    categoriesRes,
    locationsRes,
    departmentsRes,
    employeesRes,
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, role, department_id')
      .eq('id', user.id)
      .single(),
    supabase
      .from('assets_with_value')
      .select('*')
      .order('asset_tag', { ascending: true }),
    supabase
      .from('categories')
      .select('id, name, code, icon, useful_life_years, default_salvage_percent')
      .order('name'),
    supabase
      .from('locations')
      .select('id, name, code, building, floor, city')
      .order('name'),
    supabase.from('departments').select('id, name, code').order('name'),
    supabase
      .from('profiles')
      .select('id, full_name, email, job_title, department_id, is_active, departments!profiles_department_id_fkey(name)')
      .eq('is_active', true)
      .order('full_name'),
  ]);

  const userRole = (profileRes.data?.role ?? 'employee') as UserRole;
  const userDepartmentId = profileRes.data?.department_id ?? null;

  const employees: EmployeeOption[] = (employeesRes.data ?? []).map((row) => {
    const dept = unwrapOne(
      row.departments as { name: string } | { name: string }[] | null
    );
    return {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      job_title: row.job_title,
      department_id: row.department_id,
      department_name: dept?.name ?? null,
      is_active: row.is_active,
    };
  });

  return (
    <AssetsRegisterClient
      initialAssets={(assetsRes.data ?? []) as unknown as AssetWithValueRow[]}
      categories={(categoriesRes.data ?? []) as CategoryOption[]}
      locations={(locationsRes.data ?? []) as LocationOption[]}
      departments={(departmentsRes.data ?? []) as DepartmentOption[]}
      employees={employees}
      userId={user.id}
      userRole={userRole}
      userDepartmentId={userDepartmentId}
      initialSearch={searchParams?.q ?? ''}
    />
  );
}
