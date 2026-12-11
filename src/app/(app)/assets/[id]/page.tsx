import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/auth';
import {
  unwrapOne,
  type AllocationDetailRow,
  type AssetAuditLogRow,
  type AssetWithValueRow,
  type EmployeeOption,
  type MaintenanceTicketDetailRow,
} from '@/lib/assets-data';
import { AssetDetailClient } from '@/components/assets/asset-detail-client';
import type { RiskLevel } from '@/components/ui/risk-badge';

export interface AssetRiskDetail {
  risk_percent: number;
  risk_level: RiskLevel;
  top_reasons: string[];
}

export const dynamic = 'force-dynamic';

export default async function AssetDetailPage({
  params,
}: {
  params: { id: string };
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
  const canManage = userRole === 'admin' || userRole === 'manager';

  const [assetRes, allocRes, ticketsRes, auditRes, employeesRes, riskRes] =
    await Promise.all([
      supabase
        .from('assets_with_value')
        .select('*')
        .eq('id', params.id)
        .maybeSingle(),
      supabase
        .from('allocations')
        .select(
          'id, asset_id, employee_id, assigned_by, returned_to, assigned_at, acknowledged_at, expected_return_date, returned_at, condition_on_assign, condition_on_return, notes, return_notes, employee:profiles!allocations_employee_id_fkey(id, full_name, email, job_title, department_id, departments!profiles_department_id_fkey(name)), assigner:profiles!allocations_assigned_by_fkey(full_name), returner:profiles!allocations_returned_to_fkey(full_name)'
        )
        .eq('asset_id', params.id)
        .order('assigned_at', { ascending: false }),
      supabase
        .from('maintenance_tickets')
        .select(
          'id, ticket_number, asset_id, title, description, status, priority, issue_type, estimated_cost, actual_cost, vendor, resolution_notes, opened_at, started_at, resolved_at, closed_at, due_date, reporter:profiles!maintenance_tickets_reported_by_fkey(full_name), assignee:profiles!maintenance_tickets_assigned_to_fkey(full_name)'
        )
        .eq('asset_id', params.id)
        .order('opened_at', { ascending: false }),
      supabase
        .from('audit_log')
        .select(
          'id, table_name, record_id, action, actor_id, old_data, new_data, changed_fields, created_at, profiles!audit_log_actor_id_fkey(full_name, email)'
        )
        .eq('table_name', 'assets')
        .eq('record_id', params.id)
        .order('created_at', { ascending: false }),
      canManage
        ? supabase
            .from('profiles')
            .select(
              'id, full_name, email, job_title, department_id, is_active, departments!profiles_department_id_fkey(name)'
            )
            .eq('is_active', true)
            .order('full_name')
        : Promise.resolve({ data: [] }),
      supabase
        .from('asset_risk_scores')
        .select('risk_percent, risk_level, top_reasons')
        .eq('asset_id', params.id)
        .maybeSingle(),
    ]);

  if (!assetRes.data) {
    notFound();
  }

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

  const initialRisk: AssetRiskDetail | null = riskRes.data
    ? {
        risk_percent: Number(riskRes.data.risk_percent ?? 0),
        risk_level: (riskRes.data.risk_level ?? 'low') as RiskLevel,
        top_reasons: riskRes.data.top_reasons ?? [],
      }
    : null;

  return (
    <AssetDetailClient
      initialAsset={assetRes.data as unknown as AssetWithValueRow}
      initialAllocations={
        (allocRes.data ?? []) as unknown as AllocationDetailRow[]
      }
      initialTickets={
        (ticketsRes.data ?? []) as unknown as MaintenanceTicketDetailRow[]
      }
      initialAuditLogs={(auditRes.data ?? []) as unknown as AssetAuditLogRow[]}
      initialRisk={initialRisk}
      employees={employees}
      userRole={userRole}
      userDepartmentId={userDepartmentId}
    />
  );
}
