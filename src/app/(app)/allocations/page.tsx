import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getRoleHomePath, type UserRole } from '@/lib/auth';
import { unwrapOne, type EmployeeOption } from '@/lib/assets-data';
import {
  AllocationsClient,
  type AllocationRow,
} from '@/components/allocations/allocations-client';

export const dynamic = 'force-dynamic';

export default async function AllocationsPage() {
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
    redirect(getRoleHomePath(userRole));
  }

  const userDepartmentId = profile?.department_id ?? null;

  const [allocationsRes, employeesRes, departmentsRes] = await Promise.all([
    supabase
      .from('allocations')
      .select(
        `
        id,
        asset_id,
        employee_id,
        assigned_at,
        expected_return_date,
        returned_at,
        acknowledged_at,
        assets(id, asset_tag, name, condition, department_id, current_assignee_id),
        employee:profiles!allocations_employee_id_fkey(id, full_name, email, department_id)
      `
      )
      .order('assigned_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id, full_name, email, job_title, department_id, is_active')
      .eq('is_active', true)
      .order('full_name'),
    supabase.from('departments').select('id, name'),
  ]);

  const deptNameById = new Map<string, string>();
  for (const d of departmentsRes.data ?? []) {
    deptNameById.set(d.id, d.name);
  }
  const departmentName = userDepartmentId
    ? deptNameById.get(userDepartmentId) ?? null
    : null;

  const initialAllocations: AllocationRow[] = (allocationsRes.data ?? [])
    .map((row) => {
      const assetRel = unwrapOne(
        row.assets as
          | {
              id: string;
              asset_tag: string;
              name: string;
              condition: string;
              department_id: string | null;
              current_assignee_id: string | null;
            }
          | Array<{
              id: string;
              asset_tag: string;
              name: string;
              condition: string;
              department_id: string | null;
              current_assignee_id: string | null;
            }>
          | null
      );
      const empRel = unwrapOne(
        row.employee as
          | {
              id: string;
              full_name: string;
              email: string;
              department_id: string | null;
            }
          | Array<{
              id: string;
              full_name: string;
              email: string;
              department_id: string | null;
            }>
          | null
      );

      return {
        id: row.id,
        asset_id: row.asset_id,
        asset_tag: assetRel?.asset_tag ?? 'AST',
        asset_name: assetRel?.name ?? 'Asset',
        asset_condition: assetRel?.condition ?? 'good',
        asset_department_id: assetRel?.department_id ?? null,
        current_assignee_id: assetRel?.current_assignee_id ?? null,
        employee_id: row.employee_id,
        employee_name: empRel?.full_name ?? 'Employee',
        employee_email: empRel?.email ?? '',
        employee_department_id: empRel?.department_id ?? null,
        department_name: empRel?.department_id
          ? deptNameById.get(empRel.department_id) ?? null
          : null,
        assigned_at: row.assigned_at,
        expected_return_date: row.expected_return_date,
        returned_at: row.returned_at,
        acknowledged_at: row.acknowledged_at,
      };
    })
    .filter((item) => {
      if (userRole === 'manager' && userDepartmentId) {
        return (
          item.asset_department_id === userDepartmentId ||
          item.employee_department_id === userDepartmentId
        );
      }
      return true;
    });

  const employees: EmployeeOption[] = (employeesRes.data ?? []).map((row) => ({
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    job_title: row.job_title,
    department_id: row.department_id,
    department_name: row.department_id
      ? deptNameById.get(row.department_id) ?? null
      : null,
    is_active: row.is_active,
  }));

  return (
    <AllocationsClient
      initialAllocations={initialAllocations}
      employees={employees}
      userRole={userRole}
      userDepartmentId={userDepartmentId}
      departmentName={departmentName}
    />
  );
}
