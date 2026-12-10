import type { AssetChipStatus } from '@/components/ui/status-chip';

export interface AssetRow {
  id: string | null;
  asset_tag: string | null;
  name: string | null;
  status:
    | 'available'
    | 'assigned'
    | 'under_maintenance'
    | 'retired'
    | 'lost'
    | 'disposed'
    | null;
  category_id: string | null;
  category_name: string | null;
  department_name: string | null;
  assignee_name: string | null;
  purchase_cost: number | null;
  current_value: number | null;
  warranty_expiry: string | null;
  warranty_days_remaining: number | null;
  repair_count: number | null;
}

export interface CategoryRow {
  id: string;
  name: string;
  code: string;
}

export interface OverdueAllocationRow {
  id: string;
  expected_return_date: string | null;
  assigned_at: string;
  assets: { id: string; asset_tag: string; name: string } | { id: string; asset_tag: string; name: string }[] | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
}

export interface TicketRow {
  id: string;
  ticket_number: string;
  asset_id: string;
  title: string;
  status: 'open' | 'in_progress' | 'waiting_parts' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  estimated_cost: number | null;
  actual_cost: number | null;
  opened_at: string;
}

export interface AuditLogRow {
  id: string;
  table_name: string;
  record_id: string;
  action: string;
  actor_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_fields: string[] | null;
  created_at: string;
  profiles: { full_name: string; email: string } | { full_name: string; email: string }[] | null;
}

export interface StatusSegment {
  key: string;
  name: string;
  value: number;
  color: string;
}

export interface CategoryCountItem {
  name: string;
  code: string;
  count: number;
  color: string;
}

export interface OverdueReturnItem {
  id: string;
  assetId: string;
  assetTag: string;
  assetName: string;
  employeeName: string;
  expectedReturnDate: string;
  daysOverdue: number;
}

export interface ExpiringWarrantyItem {
  id: string;
  assetTag: string;
  name: string;
  categoryName: string;
  assigneeName: string | null;
  warrantyExpiry: string;
  daysRemaining: number;
}

export interface HighRepairItem {
  id: string;
  assetTag: string;
  name: string;
  categoryName: string;
  assigneeName: string | null;
  repairCount: number;
  currentValue: number;
  status: AssetChipStatus;
}

export interface MonthlyRepairSpend {
  monthKey: string;
  label: string;
  actualSpend: number;
  estimatedOpenSpend: number;
  ticketCount: number;
}

export interface ActivityFeedItem {
  id: string;
  tableName: string;
  action: string;
  title: string;
  subtitle: string;
  actorName: string;
  statusChip?: AssetChipStatus;
  createdAt: string;
}

export interface DashboardViewModel {
  stats: {
    totalAssets: number;
    inStockCount: number;
    assignedCount: number;
    underMaintenanceCount: number;
    openTicketsCount: number;
    needsAttentionCount: number;
    overdueCount: number;
    expiringWarrantyCount: number;
    highRepairCount: number;
    totalCurrentValue: number;
    totalPurchaseCost: number;
  };
  statusSegments: StatusSegment[];
  categoryCounts: CategoryCountItem[];
  overdueReturns: OverdueReturnItem[];
  expiringWarranties: ExpiringWarrantyItem[];
  highRepairAssets: HighRepairItem[];
  monthlyRepairSpend: MonthlyRepairSpend[];
  repairSpendTotals: {
    actualTotal: number;
    estimatedOpenTotal: number;
  };
  recentActivity: ActivityFeedItem[];
}

const CHART_COLORS = ['#5AA9F5', '#34C79A', '#F2805A', '#F5C24B', '#C9D2CE'] as const;

function unwrapRelation<T>(rel: T | T[] | null | undefined): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? rel[0] ?? null : rel;
}

export function buildDashboardData(input: {
  assets: AssetRow[];
  categories: CategoryRow[];
  overdueAllocations: OverdueAllocationRow[];
  tickets: TicketRow[];
  auditLogs: AuditLogRow[];
}): DashboardViewModel {
  const { assets, categories, overdueAllocations, tickets, auditLogs } = input;

  const totalAssets = assets.length;
  const inStockCount = assets.filter((a) => a.status === 'available').length;
  const assignedCount = assets.filter((a) => a.status === 'assigned').length;
  const underMaintenanceCount = assets.filter(
    (a) => a.status === 'under_maintenance'
  ).length;
  const lostCount = assets.filter((a) => a.status === 'lost').length;
  const retiredOrDisposedCount = assets.filter(
    (a) => a.status === 'retired' || a.status === 'disposed'
  ).length;

  const openTicketsCount = tickets.filter((t) =>
    ['open', 'in_progress', 'waiting_parts'].includes(t.status)
  ).length;

  const totalCurrentValue = assets.reduce(
    (sum, a) => sum + Number(a.current_value ?? 0),
    0
  );
  const totalPurchaseCost = assets.reduce(
    (sum, a) => sum + Number(a.purchase_cost ?? 0),
    0
  );

  const statusSegments: StatusSegment[] = [
    { key: 'assigned', name: 'Assigned', value: assignedCount, color: CHART_COLORS[0] },
    { key: 'available', name: 'In stock', value: inStockCount, color: CHART_COLORS[1] },
    {
      key: 'under_maintenance',
      name: 'Under maintenance',
      value: underMaintenanceCount,
      color: CHART_COLORS[2],
    },
    { key: 'lost', name: 'Lost', value: lostCount, color: CHART_COLORS[3] },
    {
      key: 'retired_disposed',
      name: 'Retired & Disposed',
      value: retiredOrDisposedCount,
      color: CHART_COLORS[4],
    },
  ].filter((seg) => seg.value > 0);

  // Category distribution across all categories
  const countByCategoryId = new Map<string, number>();
  for (const asset of assets) {
    if (asset.category_id) {
      countByCategoryId.set(
        asset.category_id,
        (countByCategoryId.get(asset.category_id) ?? 0) + 1
      );
    }
  }

  const barPalette = ['#34C79A', '#5AA9F5', '#F2805A', '#F5C24B', '#C9D2CE', '#5AA9F5'];
  const categoryCounts: CategoryCountItem[] = categories
    .map((cat) => ({
      name: cat.name,
      code: cat.code,
      count: countByCategoryId.get(cat.id) ?? 0,
      color: '#34C79A',
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .map((item, idx) => ({
      ...item,
      color: barPalette[idx % barPalette.length],
    }));

  // Needs Attention 1: Overdue returns
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const overdueReturns: OverdueReturnItem[] = overdueAllocations
    .map((al) => {
      const assetRel = unwrapRelation(al.assets);
      const empRel = unwrapRelation(al.profiles);
      const expectedStr = al.expected_return_date ?? '';
      const expectedDate = expectedStr ? new Date(`${expectedStr}T00:00:00`) : today;
      const daysOverdue = Math.max(
        1,
        Math.round((today.getTime() - expectedDate.getTime()) / (1000 * 60 * 60 * 24))
      );
      return {
        id: al.id,
        assetId: assetRel?.id ?? '',
        assetTag: assetRel?.asset_tag ?? 'AST',
        assetName: assetRel?.name ?? 'Asset',
        employeeName: empRel?.full_name ?? 'Employee',
        expectedReturnDate: expectedStr,
        daysOverdue,
      };
    })
    .sort((a, b) => b.daysOverdue - a.daysOverdue);

  // Needs Attention 2: Warranties expiring in 30 days
  const expiringWarranties: ExpiringWarrantyItem[] = assets
    .filter(
      (a) =>
        a.warranty_days_remaining !== null &&
        Number(a.warranty_days_remaining) >= 0 &&
        Number(a.warranty_days_remaining) <= 30 &&
        a.warranty_expiry !== null
    )
    .map((a) => ({
      id: a.id ?? '',
      assetTag: a.asset_tag ?? '',
      name: a.name ?? '',
      categoryName: a.category_name ?? 'Asset',
      assigneeName: a.assignee_name ?? null,
      warrantyExpiry: a.warranty_expiry ?? '',
      daysRemaining: Number(a.warranty_days_remaining ?? 0),
    }))
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  // Needs Attention 3: Assets with 3+ repairs
  const highRepairAssets: HighRepairItem[] = assets
    .filter((a) => Number(a.repair_count ?? 0) >= 3)
    .map((a) => ({
      id: a.id ?? '',
      assetTag: a.asset_tag ?? '',
      name: a.name ?? '',
      categoryName: a.category_name ?? 'Asset',
      assigneeName: a.assignee_name ?? null,
      repairCount: Number(a.repair_count ?? 0),
      currentValue: Number(a.current_value ?? 0),
      status: (a.status ?? 'available') as AssetChipStatus,
    }))
    .sort((a, b) => b.repairCount - a.repairCount || a.assetTag.localeCompare(b.assetTag));

  const needsAttentionCount =
    overdueReturns.length + expiringWarranties.length + highRepairAssets.length;

  // Repair Spend by Month (last 12 calendar months)
  const monthBuckets = new Map<string, MonthlyRepairSpend>();
  const now = new Date();
  for (let offset = 11; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    monthBuckets.set(monthKey, {
      monthKey,
      label,
      actualSpend: 0,
      estimatedOpenSpend: 0,
      ticketCount: 0,
    });
  }

  let actualTotal = 0;
  let estimatedOpenTotal = 0;

  for (const ticket of tickets) {
    const opened = new Date(ticket.opened_at);
    const key = `${opened.getFullYear()}-${String(opened.getMonth() + 1).padStart(2, '0')}`;
    const bucket = monthBuckets.get(key);
    const actual = Number(ticket.actual_cost ?? 0);
    const estimated = Number(ticket.estimated_cost ?? 0);
    const isOpen = ['open', 'in_progress', 'waiting_parts'].includes(ticket.status);

    actualTotal += actual;
    if (ticket.actual_cost === null && isOpen) {
      estimatedOpenTotal += estimated;
    }

    if (bucket) {
      bucket.ticketCount += 1;
      bucket.actualSpend += actual;
      if (ticket.actual_cost === null && isOpen) {
        bucket.estimatedOpenSpend += estimated;
      }
    }
  }

  const monthlyRepairSpend = Array.from(monthBuckets.values());

  // Recent Activity from audit_log
  // Sort by created_at DESC; for identical seeded timestamps, prioritize tickets & updates
  // across tables so the initial feed shows diverse real operational events.
  const tablePriority = (row: AuditLogRow): number => {
    if (row.table_name === 'maintenance_tickets') return 0;
    if (row.table_name === 'allocations') return 1;
    if (row.table_name === 'assets' && row.action === 'UPDATE') return 2;
    return 3;
  };

  const sortedAudit = [...auditLogs].sort((a, b) => {
    const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (diff !== 0) return diff;
    return tablePriority(a) - tablePriority(b);
  });

  // Pick a balanced top 8 when timestamps tie, or strictly chronological when live
  const selectedLogs: AuditLogRow[] = [];
  const seenTables = new Map<string, number>();
  for (const row of sortedAudit) {
    if (selectedLogs.length >= 8) break;
    const isSeedTie =
      sortedAudit.length > 8 && row.created_at === sortedAudit[0].created_at;
    if (isSeedTie) {
      const count = seenTables.get(row.table_name) ?? 0;
      if (count >= 3 && sortedAudit.length > 12) continue;
      seenTables.set(row.table_name, count + 1);
    }
    selectedLogs.push(row);
  }

  const recentActivity: ActivityFeedItem[] = selectedLogs.map((row) => {
    const actor = unwrapRelation(row.profiles);
    const actorName = actor?.full_name ?? 'System Seed';
    const data = row.new_data ?? row.old_data ?? {};

    let title = `${row.table_name} ${row.action.toLowerCase()}`;
    let subtitle = row.changed_fields?.length
      ? `Updated ${row.changed_fields.join(', ')}`
      : `${row.action} recorded`;
    let statusChip: AssetChipStatus | undefined;

    if (row.table_name === 'maintenance_tickets') {
      const ticketNo = String(data.ticket_number ?? 'Ticket');
      const ticketTitle = String(data.title ?? 'Maintenance event');
      const ticketStatus = String(data.status ?? '');
      title = `${ticketNo} · ${ticketTitle}`;
      subtitle = `Priority ${String(data.priority ?? 'medium')} · ${ticketStatus.replace('_', ' ')}`;
      if (['open', 'in_progress', 'waiting_parts'].includes(ticketStatus)) {
        statusChip = 'under_maintenance';
      }
    } else if (row.table_name === 'allocations') {
      const returnedAt = data.returned_at;
      const notes = String(data.notes ?? '');
      title = returnedAt ? 'Asset returned to inventory' : 'Asset allocated to employee';
      subtitle = notes || (row.changed_fields?.length ? `Changed ${row.changed_fields.join(', ')}` : 'Allocation updated');
      statusChip = returnedAt ? 'available' : 'assigned';
    } else if (row.table_name === 'assets') {
      const tag = String(data.asset_tag ?? 'Asset');
      const name = String(data.name ?? '');
      const assetStatus = data.status as AssetChipStatus | undefined;
      title = `${tag}${name ? ` · ${name}` : ''}`;
      if (row.action === 'INSERT') {
        subtitle = 'Added to asset register';
      } else if (row.changed_fields?.length) {
        subtitle = `Updated ${row.changed_fields.join(', ')}`;
      }
      if (
        assetStatus &&
        ['available', 'assigned', 'under_maintenance', 'retired', 'lost', 'disposed'].includes(
          assetStatus
        )
      ) {
        statusChip = assetStatus;
      }
    }

    return {
      id: row.id,
      tableName: row.table_name,
      action: row.action,
      title,
      subtitle,
      actorName,
      statusChip,
      createdAt: row.created_at,
    };
  });

  return {
    stats: {
      totalAssets,
      inStockCount,
      assignedCount,
      underMaintenanceCount,
      openTicketsCount,
      needsAttentionCount,
      overdueCount: overdueReturns.length,
      expiringWarrantyCount: expiringWarranties.length,
      highRepairCount: highRepairAssets.length,
      totalCurrentValue,
      totalPurchaseCost,
    },
    statusSegments,
    categoryCounts,
    overdueReturns,
    expiringWarranties,
    highRepairAssets,
    monthlyRepairSpend,
    repairSpendTotals: {
      actualTotal,
      estimatedOpenTotal,
    },
    recentActivity,
  };
}
