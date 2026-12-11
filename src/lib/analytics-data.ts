import type { AssetChipStatus } from '@/components/ui/status-chip';

export interface AnalyticsAssetRow {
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
  department_id: string | null;
  department_name: string | null;
  assignee_name: string | null;
  purchase_cost: number | null;
  current_value: number | null;
  accumulated_depreciation: number | null;
  depreciation_percent: number | null;
  repair_count: number | null;
}

export interface AnalyticsCategoryRow {
  id: string;
  name: string;
  code: string;
  useful_life_years: number;
}

export interface AnalyticsDepartmentRow {
  id: string;
  name: string;
  code: string;
  budget: number;
}

export interface AnalyticsTicketRow {
  id: string;
  asset_id: string;
  status: 'open' | 'in_progress' | 'waiting_parts' | 'resolved' | 'closed';
  estimated_cost: number | null;
  actual_cost: number | null;
  opened_at: string;
}

export interface AnalyticsRiskRow {
  asset_id: string | null;
  category_code: string | null;
  risk_percent: number | null;
  risk_level: string | null;
}

export interface CategoryRiskItem {
  code: string;
  name: string;
  assetCount: number;
  avgRiskPercent: number;
}

export interface CategoryDepreciationItem {
  categoryId: string;
  name: string;
  code: string;
  assetCount: number;
  purchaseCost: number;
  currentValue: number;
  accumulatedDepreciation: number;
  depreciationPercent: number;
}

export interface MonthlyRepairSpendItem {
  monthKey: string;
  label: string;
  actualSpend: number;
  estimatedOpenSpend: number;
  totalSpend: number;
  ticketCount: number;
}

export interface DepartmentSpendItem {
  departmentId: string;
  name: string;
  code: string;
  budget: number;
  assetCount: number;
  acquisitionSpend: number;
  repairSpend: number;
  totalSpend: number;
  currentValue: number;
}

export interface TopRepairedAssetItem {
  id: string;
  assetTag: string;
  name: string;
  categoryName: string;
  departmentName: string;
  status: AssetChipStatus;
  repairCount: number;
  repairSpend: number;
  purchaseCost: number;
  currentValue: number;
  considerReplacing: boolean;
  replacementReason: string | null;
  riskPercent: number | null;
  riskLevel: string | null;
}

export interface UtilizationSegment {
  key: string;
  name: string;
  value: number;
  color: string;
}

export interface AnalyticsCsvRow {
  assetTag: string;
  name: string;
  category: string;
  department: string;
  status: string;
  assignee: string;
  purchaseCost: number;
  currentValue: number;
  accumulatedDepreciation: number;
  repairCount: number;
  repairSpend: number;
  considerReplacing: boolean;
}

export interface AnalyticsViewModel {
  scopeLabel: string;
  isManagerScoped: boolean;
  summary: {
    totalAssets: number;
    totalPurchaseCost: number;
    totalCurrentValue: number;
    totalAccumulatedDepreciation: number;
    depreciationRatePercent: number;
    repairSpend12Months: number;
    openEstimatedRepairSpend12Months: number;
    assignedCount: number;
    inStockCount: number;
    underMaintenanceCount: number;
    otherStatusCount: number;
    utilizationRatePercent: number;
    considerReplacingCount: number;
  };
  categoryDepreciation: CategoryDepreciationItem[];
  categoryRisk: CategoryRiskItem[];
  monthlyRepairSpend: MonthlyRepairSpendItem[];
  departmentSpend: DepartmentSpendItem[];
  topRepairedAssets: TopRepairedAssetItem[];
  utilizationSegments: UtilizationSegment[];
  csvRows: AnalyticsCsvRow[];
}

function getLast12MonthBuckets(now: Date): { key: string; label: string }[] {
  const buckets: { key: string; label: string }[] = [];
  for (let offset = 11; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', {
      month: 'short',
      year: '2-digit',
    });
    buckets.push({ key, label });
  }
  return buckets;
}

export function buildAnalyticsData(input: {
  assets: AnalyticsAssetRow[];
  categories: AnalyticsCategoryRow[];
  departments: AnalyticsDepartmentRow[];
  tickets: AnalyticsTicketRow[];
  riskScores?: AnalyticsRiskRow[];
  scopeLabel: string;
  isManagerScoped: boolean;
  now?: Date;
}): AnalyticsViewModel {
  const {
    assets,
    categories,
    departments,
    tickets,
    riskScores = [],
    scopeLabel,
    isManagerScoped,
    now = new Date(),
  } = input;

  // Map asset_id -> asset for ticket aggregation
  const assetById = new Map<string, AnalyticsAssetRow>();
  for (const a of assets) {
    if (a.id) {
      assetById.set(a.id, a);
    }
  }

  // Filter tickets to scoped assets only
  const scopedTickets = tickets.filter((t) => assetById.has(t.asset_id));

  // Aggregate repair spend per asset (all-time actual + open estimated fallback)
  const repairSpendByAsset = new Map<string, number>();
  const ticketCountByAsset = new Map<string, number>();

  for (const ticket of scopedTickets) {
    const prevCount = ticketCountByAsset.get(ticket.asset_id) ?? 0;
    ticketCountByAsset.set(ticket.asset_id, prevCount + 1);

    const cost =
      ticket.actual_cost != null
        ? Number(ticket.actual_cost)
        : Number(ticket.estimated_cost ?? 0);
    if (Number.isFinite(cost) && cost > 0) {
      repairSpendByAsset.set(
        ticket.asset_id,
        (repairSpendByAsset.get(ticket.asset_id) ?? 0) + cost
      );
    }
  }

  // 1. Summary totals & Utilization
  const totalAssets = assets.length;
  const assignedCount = assets.filter((a) => a.status === 'assigned').length;
  const inStockCount = assets.filter((a) => a.status === 'available').length;
  const underMaintenanceCount = assets.filter(
    (a) => a.status === 'under_maintenance'
  ).length;
  const otherStatusCount = Math.max(
    0,
    totalAssets - assignedCount - inStockCount - underMaintenanceCount
  );

  const activePool = assignedCount + inStockCount;
  const utilizationRatePercent =
    activePool > 0 ? Math.round((assignedCount / activePool) * 100) : 0;

  const totalPurchaseCost = assets.reduce(
    (sum, a) => sum + Number(a.purchase_cost ?? 0),
    0
  );
  const totalCurrentValue = assets.reduce(
    (sum, a) => sum + Number(a.current_value ?? 0),
    0
  );
  const totalAccumulatedDepreciation = assets.reduce(
    (sum, a) =>
      sum +
      Number(
        a.accumulated_depreciation ??
          Math.max(0, Number(a.purchase_cost ?? 0) - Number(a.current_value ?? 0))
      ),
    0
  );
  const depreciationRatePercent =
    totalPurchaseCost > 0
      ? Math.round((totalAccumulatedDepreciation / totalPurchaseCost) * 100)
      : 0;

  // 2. Asset value after depreciation by category
  const catMetaMap = new Map(categories.map((c) => [c.id, c]));
  const catAgg = new Map<string, CategoryDepreciationItem>();

  for (const c of categories) {
    catAgg.set(c.id, {
      categoryId: c.id,
      name: c.name,
      code: c.code,
      assetCount: 0,
      purchaseCost: 0,
      currentValue: 0,
      accumulatedDepreciation: 0,
      depreciationPercent: 0,
    });
  }

  for (const asset of assets) {
    const catId = asset.category_id ?? 'uncategorized';
    const meta = asset.category_id ? catMetaMap.get(asset.category_id) : undefined;
    const existing = catAgg.get(catId) ?? {
      categoryId: catId,
      name: asset.category_name ?? meta?.name ?? 'Uncategorized',
      code: meta?.code ?? 'OTHER',
      assetCount: 0,
      purchaseCost: 0,
      currentValue: 0,
      accumulatedDepreciation: 0,
      depreciationPercent: 0,
    };

    const purchase = Number(asset.purchase_cost ?? 0);
    const current = Number(asset.current_value ?? 0);
    const depr = Number(
      asset.accumulated_depreciation ?? Math.max(0, purchase - current)
    );

    existing.assetCount += 1;
    existing.purchaseCost += purchase;
    existing.currentValue += current;
    existing.accumulatedDepreciation += depr;
    catAgg.set(catId, existing);
  }

  const categoryDepreciation: CategoryDepreciationItem[] = Array.from(
    catAgg.values()
  )
    .filter((item) => item.assetCount > 0)
    .map((item) => ({
      ...item,
      depreciationPercent:
        item.purchaseCost > 0
          ? Math.round((item.accumulatedDepreciation / item.purchaseCost) * 100)
          : 0,
    }))
    .sort((a, b) => b.currentValue - a.currentValue);

  // 3. Repair spend by month (last 12 months)
  const monthBuckets = getLast12MonthBuckets(now);
  const monthMap = new Map<string, MonthlyRepairSpendItem>();
  for (const b of monthBuckets) {
    monthMap.set(b.key, {
      monthKey: b.key,
      label: b.label,
      actualSpend: 0,
      estimatedOpenSpend: 0,
      totalSpend: 0,
      ticketCount: 0,
    });
  }

  for (const ticket of scopedTickets) {
    const opened = new Date(ticket.opened_at);
    if (Number.isNaN(opened.getTime())) continue;
    const key = `${opened.getFullYear()}-${String(opened.getMonth() + 1).padStart(2, '0')}`;
    const bucket = monthMap.get(key);
    if (!bucket) continue;

    bucket.ticketCount += 1;
    if (ticket.actual_cost != null && Number(ticket.actual_cost) > 0) {
      bucket.actualSpend += Number(ticket.actual_cost);
    } else if (
      ['open', 'in_progress', 'waiting_parts'].includes(ticket.status) &&
      ticket.estimated_cost != null &&
      Number(ticket.estimated_cost) > 0
    ) {
      bucket.estimatedOpenSpend += Number(ticket.estimated_cost);
    }
    bucket.totalSpend = bucket.actualSpend + bucket.estimatedOpenSpend;
  }

  const monthlyRepairSpend = monthBuckets.map((b) => monthMap.get(b.key)!);
  const repairSpend12Months = monthlyRepairSpend.reduce(
    (sum, m) => sum + m.actualSpend,
    0
  );
  const openEstimatedRepairSpend12Months = monthlyRepairSpend.reduce(
    (sum, m) => sum + m.estimatedOpenSpend,
    0
  );

  // 4. Spend by department (acquisition + repair spend)
  const deptMetaMap = new Map(departments.map((d) => [d.id, d]));
  const deptAgg = new Map<string, DepartmentSpendItem>();

  for (const d of departments) {
    deptAgg.set(d.id, {
      departmentId: d.id,
      name: d.name,
      code: d.code,
      budget: Number(d.budget ?? 0),
      assetCount: 0,
      acquisitionSpend: 0,
      repairSpend: 0,
      totalSpend: 0,
      currentValue: 0,
    });
  }

  for (const asset of assets) {
    const deptId = asset.department_id ?? 'unassigned';
    const meta = asset.department_id ? deptMetaMap.get(asset.department_id) : undefined;
    const existing = deptAgg.get(deptId) ?? {
      departmentId: deptId,
      name: asset.department_name ?? meta?.name ?? 'Unassigned',
      code: meta?.code ?? 'NONE',
      budget: Number(meta?.budget ?? 0),
      assetCount: 0,
      acquisitionSpend: 0,
      repairSpend: 0,
      totalSpend: 0,
      currentValue: 0,
    };

    const purchase = Number(asset.purchase_cost ?? 0);
    const current = Number(asset.current_value ?? 0);
    const repair = asset.id ? (repairSpendByAsset.get(asset.id) ?? 0) : 0;

    existing.assetCount += 1;
    existing.acquisitionSpend += purchase;
    existing.repairSpend += repair;
    existing.totalSpend = existing.acquisitionSpend + existing.repairSpend;
    existing.currentValue += current;
    deptAgg.set(deptId, existing);
  }

  const departmentSpend = Array.from(deptAgg.values())
    .filter((d) => d.assetCount > 0 || d.totalSpend > 0)
    .sort((a, b) => b.totalSpend - a.totalSpend);

  const riskByAssetId = new Map<string, AnalyticsRiskRow>();
  for (const r of riskScores) {
    if (r.asset_id) {
      riskByAssetId.set(r.asset_id, r);
    }
  }

  // 5. Top 10 most-repaired assets with "Consider replacing" badge
  const evaluatedAssets: TopRepairedAssetItem[] = assets
    .filter((a): a is AnalyticsAssetRow & { id: string } => Boolean(a.id))
    .map((a) => {
      const repairCount = Math.max(
        Number(a.repair_count ?? 0),
        ticketCountByAsset.get(a.id) ?? 0
      );
      const repairSpend = repairSpendByAsset.get(a.id) ?? 0;
      const purchaseCost = Number(a.purchase_cost ?? 0);
      const currentValue = Number(a.current_value ?? 0);

      let considerReplacing = false;
      let replacementReason: string | null = null;

      if (repairCount >= 3) {
        considerReplacing = true;
        replacementReason = `${repairCount} repairs logged`;
      } else if (currentValue > 0 && repairSpend >= currentValue * 0.5) {
        considerReplacing = true;
        replacementReason = 'Repair cost ≥ 50% of book value';
      } else if (purchaseCost > 0 && repairSpend >= purchaseCost * 0.4) {
        considerReplacing = true;
        replacementReason = 'Repair cost ≥ 40% of purchase cost';
      }

      const risk = riskByAssetId.get(a.id);

      return {
        id: a.id,
        assetTag: a.asset_tag ?? '—',
        name: a.name ?? 'Unnamed asset',
        categoryName: a.category_name ?? 'Uncategorized',
        departmentName: a.department_name ?? 'Unassigned',
        status: (a.status ?? 'available') as AssetChipStatus,
        repairCount,
        repairSpend,
        purchaseCost,
        currentValue,
        considerReplacing,
        replacementReason,
        riskPercent:
          risk?.risk_percent !== null && risk?.risk_percent !== undefined
            ? Number(risk.risk_percent)
            : null,
        riskLevel: risk?.risk_level ?? null,
      };
    });

  const considerReplacingCount = evaluatedAssets.filter(
    (a) => a.considerReplacing
  ).length;

  const topRepairedAssets = evaluatedAssets
    .filter((a) => a.repairCount > 0 || a.repairSpend > 0)
    .sort((a, b) => {
      if (b.repairCount !== a.repairCount) return b.repairCount - a.repairCount;
      if (b.repairSpend !== a.repairSpend) return b.repairSpend - a.repairSpend;
      return a.currentValue - b.currentValue;
    })
    .slice(0, 10);

  // 6. Utilization segments (Assigned vs In stock, plus other statuses if present)
  const utilizationSegments: UtilizationSegment[] = [
    { key: 'assigned', name: 'Assigned', value: assignedCount, color: '#5AA9F5' },
    { key: 'available', name: 'In stock', value: inStockCount, color: '#34C79A' },
    ...(underMaintenanceCount > 0
      ? [
          {
            key: 'under_maintenance',
            name: 'Under maintenance',
            value: underMaintenanceCount,
            color: '#F5C24B',
          },
        ]
      : []),
    ...(otherStatusCount > 0
      ? [
          {
            key: 'other',
            name: 'Retired / Lost',
            value: otherStatusCount,
            color: '#C9D2CE',
          },
        ]
      : []),
  ];

  // 7. Average failure risk by category
  const categoryNameByCode = new Map<string, string>();
  for (const c of categories) {
    categoryNameByCode.set(c.code, c.name);
  }
  const riskAggByCat = new Map<string, { sum: number; count: number }>();
  for (const r of riskScores) {
    const code = r.category_code ?? 'OTHER';
    const current = riskAggByCat.get(code) ?? { sum: 0, count: 0 };
    current.sum += Number(r.risk_percent ?? 0);
    current.count += 1;
    riskAggByCat.set(code, current);
  }
  const categoryRisk: CategoryRiskItem[] = Array.from(riskAggByCat.entries())
    .map(([code, agg]) => ({
      code,
      name: categoryNameByCode.get(code) ?? code,
      assetCount: agg.count,
      avgRiskPercent: agg.count > 0 ? Math.round(agg.sum / agg.count) : 0,
    }))
    .sort((a, b) => b.avgRiskPercent - a.avgRiskPercent);

  // 8. CSV rows for export
  const evaluatedById = new Map(evaluatedAssets.map((e) => [e.id, e]));
  const csvRows: AnalyticsCsvRow[] = assets.map((a) => {
    const evaluated = a.id ? evaluatedById.get(a.id) : undefined;
    const purchase = Number(a.purchase_cost ?? 0);
    const current = Number(a.current_value ?? 0);
    const depr = Number(
      a.accumulated_depreciation ?? Math.max(0, purchase - current)
    );
    return {
      assetTag: a.asset_tag ?? '',
      name: a.name ?? '',
      category: a.category_name ?? 'Uncategorized',
      department: a.department_name ?? 'Unassigned',
      status: a.status ?? 'available',
      assignee: a.assignee_name ?? '',
      purchaseCost: purchase,
      currentValue: current,
      accumulatedDepreciation: depr,
      repairCount: evaluated?.repairCount ?? Number(a.repair_count ?? 0),
      repairSpend: evaluated?.repairSpend ?? 0,
      considerReplacing: evaluated?.considerReplacing ?? false,
    };
  });

  return {
    scopeLabel,
    isManagerScoped,
    summary: {
      totalAssets,
      totalPurchaseCost,
      totalCurrentValue,
      totalAccumulatedDepreciation,
      depreciationRatePercent,
      repairSpend12Months,
      openEstimatedRepairSpend12Months,
      assignedCount,
      inStockCount,
      underMaintenanceCount,
      otherStatusCount,
      utilizationRatePercent,
      considerReplacingCount,
    },
    categoryDepreciation,
    categoryRisk,
    monthlyRepairSpend,
    departmentSpend,
    topRepairedAssets,
    utilizationSegments,
    csvRows,
  };
}
