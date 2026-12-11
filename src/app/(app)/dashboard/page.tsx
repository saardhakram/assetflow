import { createClient } from '@/lib/supabase/server';
import {
  buildDashboardData,
  type AssetRow,
  type AuditLogRow,
  type CategoryRow,
  type OverdueAllocationRow,
  type TicketRow,
} from '@/lib/dashboard-data';
import { AskAiBar } from '@/components/dashboard/ask-ai-bar';
import { StatCards } from '@/components/dashboard/stat-cards';
import { StatusDonutChart } from '@/components/dashboard/status-donut-chart';
import { CategoryBarChart } from '@/components/dashboard/category-bar-chart';
import { NeedsAttentionCard } from '@/components/dashboard/needs-attention-card';
import { RepairSpendChart } from '@/components/dashboard/repair-spend-chart';
import { RecentActivityCard } from '@/components/dashboard/recent-activity-card';
import {
  AtRiskAssetsCard,
  type AtRiskAssetItem,
} from '@/components/dashboard/at-risk-assets-card';
import { getCachedTopFlaggedTip } from '@/lib/ai-tip-cache';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = createClient();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [
    assetsRes,
    categoriesRes,
    overdueRes,
    ticketsRes,
    auditRes,
    riskRes,
  ] = await Promise.all([
    supabase
      .from('assets_with_value')
      .select(
        'id, asset_tag, name, status, category_id, category_name, department_name, assignee_name, purchase_cost, current_value, warranty_expiry, warranty_days_remaining, repair_count'
      ),
    supabase.from('categories').select('id, name, code').order('name'),
    supabase
      .from('allocations')
      .select(
        'id, expected_return_date, assigned_at, assets(id, asset_tag, name), profiles!allocations_employee_id_fkey(full_name)'
      )
      .is('returned_at', null)
      .lt('expected_return_date', todayIso),
    supabase
      .from('maintenance_tickets')
      .select(
        'id, ticket_number, asset_id, title, status, priority, estimated_cost, actual_cost, opened_at'
      ),
    supabase
      .from('audit_log')
      .select(
        'id, table_name, record_id, action, actor_id, old_data, new_data, changed_fields, created_at, profiles!audit_log_actor_id_fkey(full_name, email)'
      )
      .order('created_at', { ascending: false })
      .limit(120),
    supabase
      .from('asset_risk_scores')
      .select('asset_id, asset_tag, name, risk_percent, risk_level, top_reasons')
      .order('risk_percent', { ascending: false })
      .limit(5),
  ]);

  const dashboard = buildDashboardData({
    assets: (assetsRes.data ?? []) as AssetRow[],
    categories: (categoriesRes.data ?? []) as CategoryRow[],
    overdueAllocations: (overdueRes.data ?? []) as OverdueAllocationRow[],
    tickets: (ticketsRes.data ?? []) as TicketRow[],
    auditLogs: (auditRes.data ?? []) as AuditLogRow[],
  });

  const holderByAssetId = new Map<string, string | null>();
  for (const a of (assetsRes.data ?? []) as AssetRow[]) {
    if (a.id) {
      holderByAssetId.set(a.id, a.assignee_name ?? null);
    }
  }

  const atRiskAssets: AtRiskAssetItem[] = (riskRes.data ?? [])
    .filter((r) => Boolean(r.asset_id))
    .map((r) => ({
      assetId: r.asset_id as string,
      assetTag: r.asset_tag ?? '—',
      name: r.name ?? 'Unnamed asset',
      holderName: holderByAssetId.get(r.asset_id as string) ?? null,
      riskPercent: Number(r.risk_percent ?? 0),
      riskLevel: r.risk_level ?? 'low',
      firstReason: r.top_reasons?.[0] ?? null,
    }));

  let topAssetTip: { assetTag: string; tip: string } | null = null;
  const topOverdue = dashboard.overdueReturns[0];
  const topHighRepair = dashboard.highRepairAssets[0];
  const topWarranty = dashboard.expiringWarranties[0];

  const topCandidate = topOverdue
    ? {
        assetId: topOverdue.assetId,
        assetTag: topOverdue.assetTag,
        assetName: topOverdue.assetName,
        reason: `Overdue return by ${topOverdue.daysOverdue} days`,
      }
    : topHighRepair
      ? {
          assetId: topHighRepair.id,
          assetTag: topHighRepair.assetTag,
          assetName: topHighRepair.name,
          reason: `${topHighRepair.repairCount} repairs logged`,
        }
      : topWarranty
        ? {
            assetId: topWarranty.id,
            assetTag: topWarranty.assetTag,
            assetName: topWarranty.name,
            reason: `Warranty expires in ${topWarranty.daysRemaining} days`,
          }
        : null;

  if (topCandidate) {
    const tip = await getCachedTopFlaggedTip(topCandidate);
    if (tip) {
      topAssetTip = { assetTag: topCandidate.assetTag, tip };
    }
  }

  const todayDisplay = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

  return (
    <div className="space-y-3.5">
      {/* Page Header */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#1C2B26]">
            Dashboard
          </h1>
          <p className="text-xs text-[#5F6F68]">
            Live overview of IT inventory, utilization, and maintenance health
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-full border border-[#E5ECE8] bg-white px-3 py-1 text-xs font-medium text-[#5F6F68]">
          <span className="h-2 w-2 rounded-full bg-[#34C79A]" />
          <span>Synced {todayDisplay}</span>
        </div>
      </div>

      {/* Ask AI Bar */}
      <AskAiBar />

      {/* 5 Stat Cards */}
      <StatCards stats={dashboard.stats} />

      {/* Charts Row: Status Donut + Category Bars + Repair Spend */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-4">
          <StatusDonutChart
            segments={dashboard.statusSegments}
            totalAssets={dashboard.stats.totalAssets}
          />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <CategoryBarChart categories={dashboard.categoryCounts} />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <RepairSpendChart
            data={dashboard.monthlyRepairSpend}
            actualTotal={dashboard.repairSpendTotals.actualTotal}
            estimatedOpenTotal={dashboard.repairSpendTotals.estimatedOpenTotal}
          />
        </div>
      </div>

      {/* Needs Attention + Recent Activity */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-6">
          <NeedsAttentionCard
            overdueReturns={dashboard.overdueReturns}
            expiringWarranties={dashboard.expiringWarranties}
            highRepairAssets={dashboard.highRepairAssets}
            topAssetTip={topAssetTip}
          />
        </div>
        <div className="min-w-0 lg:col-span-6">
          <RecentActivityCard items={dashboard.recentActivity} />
        </div>
      </div>

      {/* At-risk Assets */}
      <AtRiskAssetsCard items={atRiskAssets} />
    </div>
  );
}
