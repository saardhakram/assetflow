import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/auth';
import type { EmployeeOption } from '@/lib/assets-data';
import { ScanClient } from '@/components/scan/scan-client';

export const dynamic = 'force-dynamic';

export default async function ScanPage({
  searchParams,
}: {
  searchParams?: { tag?: string };
}) {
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
  const userDepartmentId = profile?.department_id ?? null;

  let employees: EmployeeOption[] = [];
  if (userRole === 'admin' || userRole === 'manager') {
    const { data: rawEmployees } = await supabase
      .from('profiles')
      .select('id, full_name, email, job_title, department_id, is_active, departments!profiles_department_id_fkey(name)')
      .eq('is_active', true)
      .order('full_name');

    employees = (rawEmployees ?? []).map((emp) => {
      const deptRel = Array.isArray(emp.departments)
        ? emp.departments[0]
        : emp.departments;
      return {
        id: emp.id,
        full_name: emp.full_name,
        email: emp.email,
        job_title: emp.job_title,
        department_id: emp.department_id,
        department_name: deptRel?.name ?? null,
        is_active: emp.is_active,
      };
    });
  }

  return (
    <ScanClient
      userId={user.id}
      userRole={userRole}
      userDepartmentId={userDepartmentId}
      employees={employees}
      initialTag={searchParams?.tag ?? ''}
    />
  );
}
