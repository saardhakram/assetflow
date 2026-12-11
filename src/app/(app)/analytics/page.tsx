import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getRoleHomePath, type UserRole } from '@/lib/auth';
import {
  buildAnalyticsData,
  type AnalyticsAssetRow,
  type AnalyticsCategoryRow,
  type AnalyticsDepartmentRow,
  type AnalyticsRiskRow,
  type AnalyticsTicketRow,
} from '@/lib/analytics-data';
import { AnalyticsClient } from '@/components/analytics/analytics-client';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select(
      'id, role, department_id, departments!profiles_department_id_fkey(name)'
    )
    .eq('id', user.id)
    .single();

  const role = (profile?.role ?? 'employee') as UserRole;
  if (role !== 'admin' && role !== 'manager') {
    redirect(getRoleHomePath(role));
  }

  const isManager = role === 'manager';
  const managerDeptId = profile?.department_id ?? null;

  const deptRel = profile?.departments as
    | { name: string }
    | { name: string }[]
    | null
    | undefined;
  const managerDeptName = Array.isArray(deptRel)
    ? deptRel[0]?.name ?? null
    : deptRel?.name ?? null;

  const scopeLabel = isManager
    ? managerDeptName
      ? `Department: ${managerDeptName}`
      : 'Department: Unassigned'
    : 'All Departments';

  let assets: AnalyticsAssetRow[] = [];
  let departments: AnalyticsDepartmentRow[] = [];
  let categories: AnalyticsCategoryRow[] = [];
  let tickets: AnalyticsTicketRow[] = [];
  let riskScores: AnalyticsRiskRow[] = [];

  if (!isManager || managerDeptId) {
    let assetsQuery = supabase
      .from('assets_with_value')
      .select(
        'id, asset_tag, name, status, category_id, category_name, department_id, department_name, assignee_name, purchase_cost, current_value, accumulated_depreciation, depreciation_percent, repair_count'
      );

    let departmentsQuery = supabase
      .from('departments')
      .select('id, name, code, budget')
      .order('name');

    let riskQuery = supabase
      .from('asset_risk_scores')
      .select('asset_id, category_code, risk_percent, risk_level');

    if (isManager && managerDeptId) {
      assetsQuery = assetsQuery.eq('department_id', managerDeptId);
      departmentsQuery = departmentsQuery.eq('id', managerDeptId);
      riskQuery = riskQuery.eq('department_id', managerDeptId);
    }

    const [assetsRes, categoriesRes, departmentsRes, ticketsRes, riskRes] =
      await Promise.all([
        assetsQuery,
        supabase
          .from('categories')
          .select('id, name, code, useful_life_years')
          .order('name'),
        departmentsQuery,
        supabase
          .from('maintenance_tickets')
          .select(
            'id, asset_id, status, estimated_cost, actual_cost, opened_at'
          ),
        riskQuery,
      ]);

    assets = (assetsRes.data ?? []) as AnalyticsAssetRow[];
    categories = (categoriesRes.data ?? []) as AnalyticsCategoryRow[];
    departments = (departmentsRes.data ?? []) as AnalyticsDepartmentRow[];
    tickets = (ticketsRes.data ?? []) as AnalyticsTicketRow[];
    riskScores = (riskRes.data ?? []) as AnalyticsRiskRow[];
  } else {
    // Manager with no department assigned: load categories only, keep assets/tickets empty
    const { data: catData } = await supabase
      .from('categories')
      .select('id, name, code, useful_life_years')
      .order('name');
    categories = (catData ?? []) as AnalyticsCategoryRow[];
  }

  const analyticsData = buildAnalyticsData({
    assets,
    categories,
    departments,
    tickets,
    riskScores,
    scopeLabel,
    isManagerScoped: isManager,
  });

  return <AnalyticsClient data={analyticsData} />;
}
