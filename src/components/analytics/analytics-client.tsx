'use client';

import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  Download,
  IndianRupee,
  Laptop,
  PieChart as PieChartIcon,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { StatusChip } from '@/components/ui/status-chip';
import { RiskBadge } from '@/components/ui/risk-badge';
import { formatINR, formatINRCompact } from '@/lib/utils';
import type { AnalyticsViewModel } from '@/lib/analytics-data';

interface AnalyticsClientProps {
  data: AnalyticsViewModel;
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AnalyticsClient({ data }: AnalyticsClientProps) {
  const {
    scopeLabel,
    isManagerScoped,
    summary,
    categoryDepreciation,
    categoryRisk,
    monthlyRepairSpend,
    departmentSpend,
    topRepairedAssets,
    utilizationSegments,
    csvRows,
  } = data;

  const handleExportCsv = () => {
    const headers = [
      'Asset Tag',
      'Asset Name',
      'Category',
      'Department',
      'Status',
      'Assignee',
      'Purchase Cost (INR)',
      'Current Book Value (INR)',
      'Accumulated Depreciation (INR)',
      'Repair Count',
      'Total Repair Spend (INR)',
      'Consider Replacing',
    ];

    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...csvRows.map((row) =>
        [
          row.assetTag,
          row.name,
          row.category,
          row.department,
          row.status,
          row.assignee,
          row.purchaseCost.toFixed(2),
          row.currentValue.toFixed(2),
          row.accumulatedDepreciation.toFixed(2),
          row.repairCount,
          row.repairSpend.toFixed(2),
          row.considerReplacing ? 'Yes' : 'No',
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    const csvContent = lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `assetflow-analytics-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeUtilizationPool = summary.assignedCount + summary.inStockCount;
  const assignedShare =
    activeUtilizationPool > 0
      ? Math.round((summary.assignedCount / activeUtilizationPool) * 100)
      : 0;
  const inStockShare =
    activeUtilizationPool > 0 ? 100 - assignedShare : 0;

  const maxCategoryRisk = categoryRisk.reduce(
    (max, item) => Math.max(max, item.avgRiskPercent),
    0
  );
  const riskAxisMax = Math.min(
    100,
    Math.max(20, Math.ceil((maxCategoryRisk + 5) / 5) * 5)
  );

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-[#1C2B26]">
              Analytics
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isManagerScoped
                  ? 'bg-[#E0F1FF] text-[#1F5A94]'
                  : 'bg-[#E3F6EE] text-[#087F5B]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              {scopeLabel}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#5F6F68]">
            Depreciated asset valuation, 12-month repair spend, department budgets, and replacement signals
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          disabled={csvRows.length === 0}
          className="self-start sm:self-auto"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">
                Book Value (After Depreciation)
              </p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-[#1C2B26]">
                {formatINRCompact(summary.totalCurrentValue)}
              </p>
              <p className="mt-1 text-[11px] text-[#5F6F68]">
                {formatINRCompact(summary.totalPurchaseCost)} purchase ·{' '}
                <span className="font-semibold text-[#1C2B26]">
                  {summary.depreciationRatePercent}%
                </span>{' '}
                depreciated
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <IndianRupee className="h-4 w-4" />
            </span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">
                Repair Spend (Last 12 Months)
              </p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-[#1C2B26]">
                {formatINRCompact(summary.repairSpend12Months)}
              </p>
              <p className="mt-1 text-[11px] text-[#5F6F68]">
                +{formatINRCompact(summary.openEstimatedRepairSpend12Months)} open estimates
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF6DC] text-[#8A5A00]">
              <Wrench className="h-4 w-4" />
            </span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">
                Utilization (Assigned vs. In Stock)
              </p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-[#1C2B26]">
                {summary.utilizationRatePercent}%
              </p>
              <p className="mt-1 text-[11px] text-[#5F6F68]">
                {summary.assignedCount} assigned · {summary.inStockCount} in stock
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F1FF] text-[#1F5A94]">
              <Laptop className="h-4 w-4" />
            </span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">
                Consider Replacing
              </p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-[#1C2B26]">
                {summary.considerReplacingCount}
              </p>
              <p className="mt-1 text-[11px] text-[#5F6F68]">
                Assets with 3+ repairs or high repair-to-value ratio
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE9DE] text-[#B23A0E]">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
        </Card>
      </div>

      {/* Row 1: Depreciated Value by Category + Repair Spend by Month (12m) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Asset Value After Depreciation by Category */}
        <Card className="flex flex-col">
          <CardHeader className="p-5 pb-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[#087F5B]" />
                  Asset Value After Depreciation by Category
                </CardTitle>
                <CardDescription>
                  Current book value vs. accumulated depreciation across categories
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B26]">
                  <span className="h-2 w-2 rounded-full bg-[#34C79A]" />
                  Current value
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#5F6F68]">
                  <span className="h-2 w-2 rounded-full bg-[#C9D2CE]" />
                  Depreciated
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-5 pt-2">
            {categoryDepreciation.length === 0 ? (
              <div className="flex h-[240px] items-center justify-center text-xs text-[#5F6F68]">
                No asset valuation data in this scope.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-[230px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryDepreciation}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                      barCategoryGap={8}
                    >
                      <CartesianGrid
                        stroke="#E5ECE8"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        tickFormatter={(val: number) =>
                          val === 0 ? '₹0' : formatINRCompact(val)
                        }
                        tick={{ fill: '#5F6F68', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tick={{ fill: '#1C2B26', fontSize: 11, fontWeight: 500 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: '#F6F9F7' }}
                        formatter={(value, name) => [
                          formatINR(Number(value ?? 0)),
                          name === 'currentValue'
                            ? 'Current book value'
                            : 'Accumulated depreciation',
                        ]}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E5ECE8',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#1C2B26',
                          boxShadow: 'none',
                        }}
                      />
                      <Bar
                        dataKey="currentValue"
                        stackId="val"
                        fill="#34C79A"
                        radius={[0, 0, 0, 0]}
                        barSize={18}
                      />
                      <Bar
                        dataKey="accumulatedDepreciation"
                        stackId="val"
                        fill="#C9D2CE"
                        radius={[0, 6, 6, 0]}
                        barSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-[#E5ECE8] pt-3 sm:grid-cols-3">
                  {categoryDepreciation.slice(0, 6).map((cat) => (
                    <div
                      key={cat.categoryId}
                      className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3 py-2"
                    >
                      <p className="truncate text-[11px] font-medium text-[#5F6F68]">
                        {cat.name} ({cat.assetCount})
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[#1C2B26]">
                        {formatINRCompact(cat.currentValue)}
                      </p>
                      <p className="text-[10px] text-[#5F6F68]">
                        -{cat.depreciationPercent}% from {formatINRCompact(cat.purchaseCost)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Repair Spend by Month (Last 12 Months) */}
        <Card className="flex flex-col">
          <CardHeader className="p-5 pb-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-[#8A5A00]" />
                  Repair Spend by Month (Last 12 Months)
                </CardTitle>
                <CardDescription>
                  Actual repair costs vs. open ticket estimates by month
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B26]">
                  <span className="h-2 w-2 rounded-full bg-[#34C79A]" />
                  Actual {formatINRCompact(summary.repairSpend12Months)}
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#5F6F68]">
                  <span className="h-2 w-2 rounded-full bg-[#F5C24B]" />
                  Open est. {formatINRCompact(summary.openEstimatedRepairSpend12Months)}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-5 pt-2">
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyRepairSpend}
                  margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="#E5ECE8"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#5F6F68', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(val: number) =>
                      val === 0 ? '₹0' : formatINRCompact(val)
                    }
                    tick={{ fill: '#5F6F68', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                  />
                  <Tooltip
                    cursor={{ fill: '#F6F9F7' }}
                    formatter={(value, name) => [
                      formatINR(Number(value ?? 0)),
                      name === 'actualSpend' ? 'Actual spend' : 'Open estimate',
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E5ECE8',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#1C2B26',
                      boxShadow: 'none',
                    }}
                  />
                  <Bar
                    dataKey="actualSpend"
                    stackId="spend"
                    fill="#34C79A"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="estimatedOpenSpend"
                    stackId="spend"
                    fill="#F5C24B"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Spend by Department + Utilization (Assigned vs In Stock) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Spend by Department */}
        <Card className="flex flex-col lg:col-span-2">
          <CardHeader className="p-5 pb-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#1F5A94]" />
                  Spend by Department
                </CardTitle>
                <CardDescription>
                  Hardware acquisition cost and cumulative repair spend per department
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B26]">
                  <span className="h-2 w-2 rounded-full bg-[#5AA9F5]" />
                  Acquisition
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#5F6F68]">
                  <span className="h-2 w-2 rounded-full bg-[#F2805A]" />
                  Repairs
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-5 pt-2">
            {departmentSpend.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-xs text-[#5F6F68]">
                No department spend data available.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={departmentSpend}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="#E5ECE8"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: '#5F6F68', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(val: number) =>
                          val === 0 ? '₹0' : formatINRCompact(val)
                        }
                        tick={{ fill: '#5F6F68', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={56}
                      />
                      <Tooltip
                        cursor={{ fill: '#F6F9F7' }}
                        formatter={(value, name) => [
                          formatINR(Number(value ?? 0)),
                          name === 'acquisitionSpend'
                            ? 'Acquisition spend'
                            : 'Repair spend',
                        ]}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E5ECE8',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#1C2B26',
                          boxShadow: 'none',
                        }}
                      />
                      <Bar
                        dataKey="acquisitionSpend"
                        stackId="dept"
                        fill="#5AA9F5"
                        radius={[0, 0, 0, 0]}
                        maxBarSize={36}
                      />
                      <Bar
                        dataKey="repairSpend"
                        stackId="dept"
                        fill="#F2805A"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={36}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto border-t border-[#E5ECE8] pt-3">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5ECE8] text-[#5F6F68]">
                        <th className="pb-2 font-medium">Department</th>
                        <th className="pb-2 font-medium text-right">Assets</th>
                        <th className="pb-2 font-medium text-right">Acquisition</th>
                        <th className="pb-2 font-medium text-right">Repairs</th>
                        <th className="pb-2 font-medium text-right">Budget</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5ECE8]">
                      {departmentSpend.map((dept) => (
                        <tr key={dept.departmentId}>
                          <td className="py-2 font-medium text-[#1C2B26]">
                            {dept.name}
                          </td>
                          <td className="py-2 text-right text-[#5F6F68]">
                            {dept.assetCount}
                          </td>
                          <td className="py-2 text-right font-medium text-[#1C2B26]">
                            {formatINRCompact(dept.acquisitionSpend)}
                          </td>
                          <td className="py-2 text-right font-medium text-[#B23A0E]">
                            {formatINRCompact(dept.repairSpend)}
                          </td>
                          <td className="py-2 text-right text-[#5F6F68]">
                            {dept.budget > 0 ? formatINRCompact(dept.budget) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Utilization (Assigned vs In Stock) */}
        <Card className="flex flex-col">
          <CardHeader className="p-5 pb-2">
            <CardTitle className="flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-[#087F5B]" />
              Utilization (Assigned vs. In Stock)
            </CardTitle>
            <CardDescription>
              Share of active inventory currently deployed to employees
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between p-5 pt-2">
            {summary.totalAssets === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-xs text-[#5F6F68]">
                No assets in this scope.
              </div>
            ) : (
              <>
                <div className="relative h-[190px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={utilizationSegments}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {utilizationSegments.map((seg) => (
                          <Cell key={seg.key} fill={seg.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => [`${Number(value ?? 0)} assets`, name]}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E5ECE8',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#1C2B26',
                          boxShadow: 'none',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-[#1C2B26]">
                      {summary.utilizationRatePercent}%
                    </span>
                    <span className="text-[11px] font-medium text-[#5F6F68]">
                      Utilized
                    </span>
                  </div>
                </div>

                {/* Assigned vs In stock split bar */}
                <div className="space-y-3 border-t border-[#E5ECE8] pt-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#1F5A94]">
                        Assigned: {summary.assignedCount} ({assignedShare}%)
                      </span>
                      <span className="font-semibold text-[#087F5B]">
                        In stock: {summary.inStockCount} ({inStockShare}%)
                      </span>
                    </div>
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F0]">
                      <div
                        className="bg-[#5AA9F5] transition-all"
                        style={{ width: `${assignedShare}%` }}
                      />
                      <div
                        className="bg-[#34C79A] transition-all"
                        style={{ width: `${inStockShare}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {utilizationSegments.map((seg) => (
                      <div
                        key={seg.key}
                        className="flex items-center justify-between rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-2.5 py-1.5"
                      >
                        <span className="flex items-center gap-1.5 text-[#5F6F68]">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: seg.color }}
                          />
                          {seg.name}
                        </span>
                        <span className="font-semibold text-[#1C2B26]">
                          {seg.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2.5: Average Failure Risk by Category */}
      <Card>
        <CardHeader className="p-5 pb-3">
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#B23A0E]" />
            Average failure risk by category
          </CardTitle>
          <CardDescription>
            Mean 90-day ML failure probability (%) across active assets in each category
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5 pt-0">
          {categoryRisk.length === 0 ? (
            <div className="flex h-[220px] items-center justify-center rounded-xl border border-dashed border-[#E5ECE8] bg-[#F6F9F7] text-xs text-[#5F6F68]">
              No active assets scored for failure risk in this scope.
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryRisk}
                  margin={{ top: 24, right: 16, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5ECE8" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#5F6F68', fontSize: 12 }}
                    axisLine={{ stroke: '#E5ECE8' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, riskAxisMax]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#5F6F68', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value, _name, item) => [
                      `${Number(value ?? 0)}% (${item?.payload?.assetCount ?? 0} assets)`,
                      'Avg failure risk',
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E5ECE8',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#1C2B26',
                      boxShadow: 'none',
                    }}
                  />
                  <Bar dataKey="avgRiskPercent" radius={[8, 8, 0, 0]} maxBarSize={52}>
                    <LabelList
                      dataKey="avgRiskPercent"
                      position="top"
                      formatter={(v: unknown) => `${v ?? 0}%`}
                      style={{ fill: '#1C2B26', fontSize: 12, fontWeight: 600 }}
                    />
                    {categoryRisk.map((entry) => (
                      <Cell
                        key={entry.code}
                        fill={
                          entry.avgRiskPercent >= 55
                            ? '#F2805A'
                            : entry.avgRiskPercent >= 30
                              ? '#F5C24B'
                              : '#34C79A'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Row 3: Top 10 Most-Repaired Assets */}
      <Card>
        <CardHeader className="p-5 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#B23A0E]" />
                Top 10 Most-Repaired Assets
              </CardTitle>
              <CardDescription>
                Assets ranked by repair frequency and cumulative maintenance spend
              </CardDescription>
            </div>
            {summary.considerReplacingCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE9DE] px-2.5 py-1 text-xs font-semibold text-[#B23A0E]">
                <AlertTriangle className="h-3.5 w-3.5" />
                {summary.considerReplacingCount} flagged to consider replacing
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-5 pt-0">
          {topRepairedAssets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5ECE8] bg-[#F6F9F7] px-4 py-8 text-center text-xs text-[#5F6F68]">
              No repair history logged for assets in this scope yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5ECE8] text-xs text-[#5F6F68]">
                    <th className="pb-2.5 font-medium">Asset</th>
                    <th className="pb-2.5 font-medium">Category</th>
                    <th className="pb-2.5 font-medium">Department</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 font-medium">Risk</th>
                    <th className="pb-2.5 font-medium text-right">Repairs</th>
                    <th className="pb-2.5 font-medium text-right">Repair Spend</th>
                    <th className="pb-2.5 font-medium text-right">Book Value</th>
                    <th className="pb-2.5 font-medium text-right">Recommendation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5ECE8]">
                  {topRepairedAssets.map((asset) => (
                    <tr
                      key={asset.id}
                      className="transition-colors hover:bg-[#F6F9F7]/70"
                    >
                      <td className="py-3 pr-3">
                        <Link
                          href={`/assets/${asset.id}`}
                          className="group block"
                        >
                          <p className="font-semibold text-[#1C2B26] group-hover:text-[#087F5B]">
                            {asset.name}
                          </p>
                          <p className="text-xs text-[#5F6F68]">
                            {asset.assetTag}
                          </p>
                        </Link>
                      </td>
                      <td className="py-3 pr-3 text-xs text-[#5F6F68]">
                        {asset.categoryName}
                      </td>
                      <td className="py-3 pr-3 text-xs text-[#5F6F68]">
                        {asset.departmentName}
                      </td>
                      <td className="py-3 pr-3">
                        <StatusChip status={asset.status} />
                      </td>
                      <td className="py-3 pr-3">
                        {asset.riskPercent !== null ? (
                          <RiskBadge
                            level={asset.riskLevel}
                            percent={asset.riskPercent}
                            showPercent
                            size="sm"
                          />
                        ) : (
                          <span className="text-xs text-[#5F6F68]">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#1C2B26]">
                        {asset.repairCount}
                      </td>
                      <td className="py-3 pr-3 text-right font-medium text-[#1C2B26]">
                        {formatINR(asset.repairSpend)}
                      </td>
                      <td className="py-3 pr-3 text-right text-xs text-[#5F6F68]">
                        {formatINR(asset.currentValue)}
                      </td>
                      <td className="py-3 text-right">
                        {asset.considerReplacing ? (
                          <span
                            title={asset.replacementReason ?? undefined}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#FFE9DE] px-2.5 py-1 text-xs font-semibold text-[#B23A0E]"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            Consider replacing
                          </span>
                        ) : (
                          <span className="text-xs text-[#5F6F68]">Monitor</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
