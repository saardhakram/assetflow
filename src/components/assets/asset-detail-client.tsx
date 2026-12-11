'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Calendar,
  Camera,
  CheckCircle2,
  Cpu,
  IndianRupee,
  Laptop,
  Pencil,
  ShieldAlert,
  TrendingDown,
  UserCheck,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/auth';
import {
  buildAssetTimeline,
  formatDateIN,
  getConditionMeta,
  unwrapOne,
  type AllocationDetailRow,
  type AssetAuditLogRow,
  type AssetWithValueRow,
  type EmployeeOption,
  type MaintenanceTicketDetailRow,
} from '@/lib/assets-data';
import { cn, formatINR, getInitials } from '@/lib/utils';
import { resolveAssetImageUrl } from '@/lib/asset-images';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { StatusChip, type AssetChipStatus } from '@/components/ui/status-chip';
import { RiskBadge, type RiskLevel } from '@/components/ui/risk-badge';
import type { AssetRiskDetail } from '@/app/(app)/assets/[id]/page';
import {
  AssignAssetModal,
  CheckInAssetModal,
  TransferAssetModal,
  type ModalAssetSummary,
} from '@/components/assets/allocation-modals';
import { AssetQrCard } from '@/components/assets/asset-qr-card';
import { AssetHistoryTimeline } from '@/components/assets/asset-history-timeline';

interface AssetDetailClientProps {
  initialAsset: AssetWithValueRow;
  initialAllocations: AllocationDetailRow[];
  initialTickets: MaintenanceTicketDetailRow[];
  initialAuditLogs: AssetAuditLogRow[];
  initialRisk: AssetRiskDetail | null;
  employees: EmployeeOption[];
  userRole: UserRole;
  userDepartmentId: string | null;
}

export function AssetDetailClient({
  initialAsset,
  initialAllocations,
  initialTickets,
  initialAuditLogs,
  initialRisk,
  employees,
  userRole,
  userDepartmentId,
}: AssetDetailClientProps) {
  const router = useRouter();
  const canManageAssets = userRole === 'admin' || userRole === 'manager';

  const [asset, setAsset] = useState<AssetWithValueRow>(initialAsset);
  const [allocations, setAllocations] =
    useState<AllocationDetailRow[]>(initialAllocations);
  const [tickets, setTickets] =
    useState<MaintenanceTicketDetailRow[]>(initialTickets);
  const [auditLogs, setAuditLogs] =
    useState<AssetAuditLogRow[]>(initialAuditLogs);
  const [riskScore, setRiskScore] = useState<AssetRiskDetail | null>(initialRisk);

  const [assignOpen, setAssignOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshDetail = useCallback(async () => {
    const supabase = createClient();

    const [assetRes, allocRes, ticketsRes, auditRes, riskRes] = await Promise.all([
      supabase
        .from('assets_with_value')
        .select('*')
        .eq('id', initialAsset.id)
        .maybeSingle(),
      supabase
        .from('allocations')
        .select(
          'id, asset_id, employee_id, assigned_by, returned_to, assigned_at, acknowledged_at, expected_return_date, returned_at, condition_on_assign, condition_on_return, notes, return_notes, employee:profiles!allocations_employee_id_fkey(id, full_name, email, job_title, department_id, departments!profiles_department_id_fkey(name)), assigner:profiles!allocations_assigned_by_fkey(full_name), returner:profiles!allocations_returned_to_fkey(full_name)'
        )
        .eq('asset_id', initialAsset.id)
        .order('assigned_at', { ascending: false }),
      supabase
        .from('maintenance_tickets')
        .select(
          'id, ticket_number, asset_id, title, description, status, priority, issue_type, estimated_cost, actual_cost, vendor, resolution_notes, opened_at, started_at, resolved_at, closed_at, due_date, reporter:profiles!maintenance_tickets_reported_by_fkey(full_name), assignee:profiles!maintenance_tickets_assigned_to_fkey(full_name)'
        )
        .eq('asset_id', initialAsset.id)
        .order('opened_at', { ascending: false }),
      supabase
        .from('audit_log')
        .select(
          'id, table_name, record_id, action, actor_id, old_data, new_data, changed_fields, created_at, profiles!audit_log_actor_id_fkey(full_name, email)'
        )
        .eq('table_name', 'assets')
        .eq('record_id', initialAsset.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('asset_risk_scores')
        .select('risk_percent, risk_level, top_reasons')
        .eq('asset_id', initialAsset.id)
        .maybeSingle(),
    ]);

    if (assetRes.data) {
      setAsset(assetRes.data as unknown as AssetWithValueRow);
    }
    if (allocRes.data) {
      setAllocations(allocRes.data as unknown as AllocationDetailRow[]);
    }
    if (ticketsRes.data) {
      setTickets(ticketsRes.data as unknown as MaintenanceTicketDetailRow[]);
    }
    if (auditRes.data) {
      setAuditLogs(auditRes.data as unknown as AssetAuditLogRow[]);
    }
    if (riskRes.data) {
      setRiskScore({
        risk_percent: Number(riskRes.data.risk_percent ?? 0),
        risk_level: (riskRes.data.risk_level ?? 'low') as RiskLevel,
        top_reasons: riskRes.data.top_reasons ?? [],
      });
    } else {
      setRiskScore(null);
    }
  }, [initialAsset.id]);

  // Live Supabase Realtime subscription for this asset
  useEffect(() => {
    const supabase = createClient();

    const scheduleRefresh = () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = setTimeout(() => {
        refreshDetail();
        router.refresh();
      }, 180);
    };

    const channel = supabase
      .channel(`asset-detail-${initialAsset.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'assets',
          filter: `id=eq.${initialAsset.id}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'allocations',
          filter: `asset_id=eq.${initialAsset.id}`,
        },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'maintenance_tickets',
          filter: `asset_id=eq.${initialAsset.id}`,
        },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [initialAsset.id, refreshDetail, router]);

  const handleMutationSuccess = async () => {
    await refreshDetail();
    router.refresh();
  };

  const activeAllocation = useMemo(
    () => allocations.find((a) => !a.returned_at) ?? null,
    [allocations]
  );

  const activeEmployee = useMemo(
    () => (activeAllocation ? unwrapOne(activeAllocation.employee) : null),
    [activeAllocation]
  );

  const activeEmployeeDept = useMemo(
    () => (activeEmployee ? unwrapOne(activeEmployee.departments) : null),
    [activeEmployee]
  );

  const isOverdueReturn = useMemo(() => {
    if (!activeAllocation?.expected_return_date) return false;
    const todayIso = new Date().toISOString().slice(0, 10);
    return activeAllocation.expected_return_date < todayIso;
  }, [activeAllocation]);

  const timelineEvents = useMemo(
    () =>
      buildAssetTimeline({
        allocations,
        tickets,
        auditLogs,
      }),
    [allocations, tickets, auditLogs]
  );

  const totalActualRepairSpend = useMemo(
    () =>
      tickets.reduce((sum, t) => sum + Number(t.actual_cost ?? 0), 0),
    [tickets]
  );

  const repairCount = Number(asset.repair_count ?? 0);
  const considerReplacing = repairCount >= 3;
  const conditionMeta = getConditionMeta(asset.condition);
  const isAvailable = asset.status === 'available';
  const isAssigned = asset.status === 'assigned';
  const hasHolder = Boolean(asset.current_assignee_id);

  const specsEntries = useMemo(() => {
    if (!asset.specs || typeof asset.specs !== 'object') return [];
    return Object.entries(asset.specs).filter(
      ([, v]) => v !== null && v !== undefined && String(v).trim() !== ''
    );
  }, [asset.specs]);

  const modalAssetSummary: ModalAssetSummary = {
    id: asset.id,
    asset_tag: asset.asset_tag,
    name: asset.name,
    condition: asset.condition,
    department_id: asset.department_id,
    current_assignee_id: asset.current_assignee_id,
    assignee_name: asset.assignee_name,
  };

  const warrantyDays =
    asset.warranty_days_remaining !== null
      ? Number(asset.warranty_days_remaining)
      : null;
  const displayImageUrl = resolveAssetImageUrl(
    asset.image_url,
    asset.category_name
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-[18px] border border-[#E5ECE8] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4 min-w-0">
          {displayImageUrl ? (
            <img
              src={displayImageUrl}
              alt={asset.name}
              className="h-16 w-16 shrink-0 rounded-2xl border border-[#E5ECE8] object-cover bg-[#F6F9F7]"
            />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#E3F6EE] text-[#087F5B]">
              <Laptop className="h-7 w-7" />
            </span>
          )}

          <div className="min-w-0">
            <Link
              href={userRole === 'employee' ? '/portal' : '/assets'}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5F6F68] hover:text-[#087F5B]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>
                {userRole === 'employee' ? 'Back to My Portal' : 'Back to Assets'}
              </span>
            </Link>

            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-[#1C2B26] sm:text-2xl">
                {asset.name}
              </h1>
              <StatusChip
                status={(asset.status ?? 'available') as AssetChipStatus}
              />
              <span className="rounded-lg border border-[#E5ECE8] bg-[#F6F9F7] px-2 py-0.5 font-mono text-xs font-bold text-[#1C2B26]">
                {asset.asset_tag}
              </span>
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                  conditionMeta.badgeClass
                )}
              >
                {conditionMeta.label} condition
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E5ECE8] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#087F5B]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#34C79A]" />
                Live
              </span>
            </div>

            <p className="mt-1 text-xs text-[#5F6F68]">
              {[
                asset.category_name,
                asset.manufacturer,
                asset.model,
                asset.serial_number ? `S/N ${asset.serial_number}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>

        {/* Role-gated Actions */}
        {canManageAssets && (
          <div className="flex flex-wrap items-center gap-2">
            {isAvailable && (
              <Button type="button" onClick={() => setAssignOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Assign
              </Button>
            )}

            {hasHolder && (
              <Button
                type="button"
                variant="mint"
                onClick={() => setCheckInOpen(true)}
              >
                <CheckCircle2 className="h-4 w-4" />
                Check in
              </Button>
            )}

            {isAssigned && hasHolder && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setTransferOpen(true)}
              >
                <ArrowLeftRight className="h-4 w-4 text-[#8A5A00]" />
                Transfer
              </Button>
            )}

            <Button type="button" variant="outline" asChild>
              <Link href={`/assets/${asset.id}/edit`}>
                <Pencil className="h-4 w-4" />
                Edit
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* Consider Replacing Flag (when repair_count >= 3) */}
      {considerReplacing && (
        <div className="flex flex-col gap-3 rounded-[18px] border border-[#F2805A]/50 bg-[#FFE9DE]/85 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#B23A0E] border border-[#F2805A]/40">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-[#B23A0E]">
                  Consider replacing this asset
                </p>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#B23A0E]">
                  {repairCount} repairs logged
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#8A2C0A]">
                This asset has reached {repairCount} maintenance tickets (threshold:
                3+). Remaining book value is{' '}
                <strong>{formatINR(asset.current_value)}</strong> with{' '}
                <strong>{formatINR(totalActualRepairSpend)}</strong> spent on
                recorded repairs.
              </p>
            </div>
          </div>

          {canManageAssets && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              asChild
              className="shrink-0 border-[#F2805A]/50 bg-white text-[#B23A0E] hover:bg-[#FFF5F0]"
            >
              <Link href={`/assets/${asset.id}/edit`}>Review lifecycle status</Link>
            </Button>
          )}
        </div>
      )}

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Details Grid Card */}
          <Card>
            <CardHeader>
              <CardTitle>Asset Details</CardTitle>
              <CardDescription>
                Hardware identification, location, warranty coverage, and specifications
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <DetailField label="Asset Tag" value={asset.asset_tag} mono />
                <DetailField
                  label="Serial Number"
                  value={asset.serial_number ?? '—'}
                  mono={Boolean(asset.serial_number)}
                />
                <DetailField
                  label="Category"
                  value={asset.category_name ?? '—'}
                />
                <DetailField
                  label="Manufacturer"
                  value={asset.manufacturer ?? '—'}
                />
                <DetailField label="Model" value={asset.model ?? '—'} />
                <DetailField
                  label="Department"
                  value={asset.department_name ?? '—'}
                />
                <DetailField
                  label="Location"
                  value={asset.location_name ?? '—'}
                />
                <DetailField
                  label="Purchase Date"
                  value={formatDateIN(asset.purchase_date)}
                />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6F68]">
                    Warranty Expiry
                  </dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1C2B26]">
                    <span>{formatDateIN(asset.warranty_expiry)}</span>
                    {warrantyDays !== null && warrantyDays < 0 && (
                      <span className="rounded-full bg-[#EEF1F0] px-2 py-0.5 text-[10px] font-semibold text-[#4A5B54]">
                        Expired
                      </span>
                    )}
                    {warrantyDays !== null &&
                      warrantyDays >= 0 &&
                      warrantyDays <= 30 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1D6] px-2 py-0.5 text-[10px] font-semibold text-[#8A5A00]">
                          <ShieldAlert className="h-3 w-3" />
                          {warrantyDays === 0 ? 'Expires today' : `${warrantyDays}d left`}
                        </span>
                      )}
                  </dd>
                </div>
                <DetailField label="Vendor" value={asset.vendor ?? '—'} />
                <DetailField
                  label="Invoice Number"
                  value={asset.invoice_number ?? '—'}
                  mono={Boolean(asset.invoice_number)}
                />
                <DetailField
                  label="QR Code"
                  value={asset.qr_code ?? asset.asset_tag}
                  mono
                />
              </dl>

              {asset.description && (
                <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/70 px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6F68]">
                    Description
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#1C2B26]">
                    {asset.description}
                  </p>
                </div>
              )}

              {specsEntries.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#1C2B26]">
                    <Cpu className="h-3.5 w-3.5 text-[#087F5B]" />
                    <span>Technical Specifications</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {specsEntries.map(([key, val]) => (
                      <div
                        key={key}
                        className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3 py-2"
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5F6F68]">
                          {key}
                        </p>
                        <p className="mt-0.5 truncate text-xs font-semibold text-[#1C2B26]">
                          {String(val)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {asset.notes && (
                <div className="rounded-xl border border-[#E5ECE8] bg-[#FFF6DC]/45 px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A5A00]">
                    Notes
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#1C2B26]">
                    {asset.notes}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Cost & Depreciation Value Card (from assets_with_value) */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
                    <IndianRupee className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Cost &amp; Book Value</CardTitle>
                    <CardDescription>
                      Live straight-line depreciation from assets_with_value
                    </CardDescription>
                  </div>
                </div>
                {asset.is_fully_depreciated ? (
                  <span className="rounded-full bg-[#EEF1F0] px-2.5 py-0.5 text-xs font-semibold text-[#4A5B54]">
                    Fully depreciated
                  </span>
                ) : (
                  <span className="rounded-full bg-[#E3F6EE] px-2.5 py-0.5 text-xs font-semibold text-[#087F5B]">
                    {Number(asset.depreciation_percent ?? 0).toFixed(1)}% depreciated
                  </span>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <ValueStatTile
                  label="Purchase Cost"
                  value={formatINR(asset.purchase_cost)}
                  tint="bg-[#F6F9F7]"
                />
                <ValueStatTile
                  label="Current Book Value"
                  value={formatINR(asset.current_value)}
                  tint="bg-[#E3F6EE]/65"
                  valueClass="text-[#087F5B]"
                />
                <ValueStatTile
                  label="Accum. Depreciation"
                  value={formatINR(asset.accumulated_depreciation)}
                  tint="bg-[#FFF6DC]/65"
                />
                <ValueStatTile
                  label="Monthly Rate"
                  value={`${formatINR(asset.monthly_depreciation)}/mo`}
                  tint="bg-[#E0F1FF]/60"
                />
              </div>

              {/* Depreciation Progress Bar */}
              <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B26]">
                    <TrendingDown className="h-3.5 w-3.5 text-[#087F5B]" />
                    Depreciation Schedule ({asset.months_in_service} /{' '}
                    {asset.useful_life_months} months)
                  </span>
                  <span className="text-[#5F6F68]">
                    Salvage floor:{' '}
                    <strong className="text-[#1C2B26]">
                      {formatINR(asset.salvage_value)}
                    </strong>
                  </span>
                </div>

                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E5ECE8]">
                  <div
                    className="h-full rounded-full bg-[#34C79A] transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, Number(asset.depreciation_percent ?? 0))
                      )}%`,
                    }}
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5F6F68]">
                  <span>Useful life: {asset.useful_life_years} years</span>
                  <span className="inline-flex items-center gap-1">
                    <Wrench className="h-3 w-3 text-[#8A5A00]" />
                    {repairCount} repair{repairCount === 1 ? '' : 's'} · Total
                    repair spend {formatINR(totalActualRepairSpend)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Merged History Timeline */}
          <AssetHistoryTimeline events={timelineEvents} />
        </div>

        {/* Right Column */}
        <div className="space-y-6 lg:col-span-4">
          {/* Failure Risk Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF6DC] text-[#8A5A00]">
                    <Activity className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Failure risk</CardTitle>
                    <CardDescription>
                      ML prediction: chance of needing repair in the next 90 days
                    </CardDescription>
                  </div>
                </div>
                {riskScore && <RiskBadge level={riskScore.risk_level} />}
              </div>
            </CardHeader>
            <CardContent>
              {riskScore ? (
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-3xl font-bold tracking-tight text-[#1C2B26]">
                      {riskScore.risk_percent}%
                    </span>
                    <span className="text-xs font-medium text-[#5F6F68]">
                      90-day repair probability
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF1F0]">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        riskScore.risk_level === 'high'
                          ? 'bg-[#F2805A]'
                          : riskScore.risk_level === 'medium'
                            ? 'bg-[#F5C24B]'
                            : 'bg-[#34C79A]'
                      )}
                      style={{
                        width: `${Math.min(100, Math.max(0, riskScore.risk_percent))}%`,
                      }}
                    />
                  </div>

                  {riskScore.top_reasons.length > 0 ? (
                    <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6F68]">
                        Top risk drivers
                      </p>
                      <ul className="mt-1.5 space-y-1">
                        {riskScore.top_reasons.map((reason) => (
                          <li
                            key={reason}
                            className="flex items-start gap-2 text-xs text-[#1C2B26]"
                          >
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#5F6F68]" />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-xs text-[#5F6F68]">
                      No major failure-risk drivers flagged.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#5F6F68]">
                  Failure-risk prediction is only calculated for active assets.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Current Holder Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E0F1FF] text-[#1F5A94]">
                    <UserCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Current Holder</CardTitle>
                    <CardDescription>Active custody &amp; return status</CardDescription>
                  </div>
                </div>
                {isOverdueReturn && <StatusChip status="overdue" />}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {activeAllocation || asset.assignee_name ? (
                <>
                  <div className="flex items-center gap-3 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] p-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E3F6EE] text-sm font-bold text-[#087F5B]">
                      {getInitials(
                        activeEmployee?.full_name ?? asset.assignee_name
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#1C2B26]">
                        {activeEmployee?.full_name ?? asset.assignee_name}
                      </p>
                      <p className="truncate text-xs text-[#5F6F68]">
                        {activeEmployee?.job_title ??
                          activeEmployeeDept?.name ??
                          asset.department_name ??
                          'Employee'}
                      </p>
                      {(activeEmployee?.email || asset.assignee_email) && (
                        <p className="truncate text-[11px] text-[#5F6F68]">
                          {activeEmployee?.email ?? asset.assignee_email}
                        </p>
                      )}
                    </div>
                  </div>

                  {activeAllocation && (
                    <div className="space-y-2 rounded-xl border border-[#E5ECE8] bg-white p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#5F6F68]">Assigned date</span>
                        <span className="font-semibold text-[#1C2B26]">
                          {formatDateIN(activeAllocation.assigned_at)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#5F6F68]">Expected return</span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 font-semibold',
                            isOverdueReturn
                              ? 'text-[#B23A0E]'
                              : 'text-[#1C2B26]'
                          )}
                        >
                          <Calendar className="h-3 w-3" />
                          {activeAllocation.expected_return_date
                            ? formatDateIN(activeAllocation.expected_return_date)
                            : 'Indefinite'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#5F6F68]">Handover status</span>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                            activeAllocation.acknowledged_at
                              ? 'bg-[#E3F6EE] text-[#087F5B]'
                              : 'bg-[#FFF1D6] text-[#8A5A00]'
                          )}
                        >
                          {activeAllocation.acknowledged_at
                            ? 'Acknowledged'
                            : 'Pending ack.'}
                        </span>
                      </div>
                      {activeAllocation.notes && (
                        <p className="border-t border-[#E5ECE8] pt-2 text-[11px] text-[#5F6F68]">
                          {activeAllocation.notes}
                        </p>
                      )}
                    </div>
                  )}

                  {canManageAssets && hasHolder && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <Button
                        type="button"
                        variant="mint"
                        onClick={() => setCheckInOpen(true)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Check in
                      </Button>
                      {isAssigned && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setTransferOpen(true)}
                        >
                          <ArrowLeftRight className="h-4 w-4" />
                          Transfer
                        </Button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] p-4 text-center">
                  <p className="text-xs font-semibold text-[#1C2B26]">
                    No active holder
                  </p>
                  <p className="mt-1 text-[11px] text-[#5F6F68]">
                    {isAvailable
                      ? 'This asset is currently in stock and ready to be assigned.'
                      : `Asset status is currently "${asset.status.replace('_', ' ')}".`}
                  </p>
                  {canManageAssets && isAvailable && (
                    <Button
                      type="button"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => setAssignOpen(true)}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Assign asset
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* QR Code Card */}
          <AssetQrCard
            assetId={asset.id}
            assetTag={asset.asset_tag}
            assetName={asset.name}
            categoryName={asset.category_name}
            serialNumber={asset.serial_number}
          />

          {/* Photo Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F6F9F7] text-[#5F6F68]">
                    <Camera className="h-4 w-4" />
                  </span>
                  <CardTitle>Asset Photo</CardTitle>
                </div>
                {canManageAssets && (
                  <Link
                    href={`/assets/${asset.id}/edit`}
                    className="text-xs font-semibold text-[#087F5B] hover:underline"
                  >
                    {asset.image_url ? 'Change' : 'Upload'}
                  </Link>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {displayImageUrl ? (
                <div className="space-y-2">
                  <a
                    href={displayImageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-[14px] border border-[#E5ECE8]"
                  >
                    <img
                      src={displayImageUrl}
                      alt={asset.name}
                      className="aspect-[4/3] w-full object-cover transition-transform hover:scale-[1.02]"
                    />
                  </a>
                  {!asset.image_url && (
                    <p className="text-[11px] font-medium text-[#5F6F68]">
                      Category photo · Upload a custom photo anytime
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-[14px] border border-dashed border-[#D5E0DA] bg-[#F6F9F7] px-4 text-center">
                  <Camera className="h-6 w-6 text-[#5F6F68]" />
                  <p className="mt-2 text-xs font-medium text-[#5F6F68]">
                    No photograph attached yet
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Allocation Modals */}
      {canManageAssets && (
        <>
          <AssignAssetModal
            open={assignOpen}
            onOpenChange={setAssignOpen}
            asset={modalAssetSummary}
            employees={employees}
            userRole={userRole}
            userDepartmentId={userDepartmentId}
            onSuccess={handleMutationSuccess}
          />
          <CheckInAssetModal
            open={checkInOpen}
            onOpenChange={setCheckInOpen}
            asset={modalAssetSummary}
            onSuccess={handleMutationSuccess}
          />
          <TransferAssetModal
            open={transferOpen}
            onOpenChange={setTransferOpen}
            asset={modalAssetSummary}
            employees={employees}
            userRole={userRole}
            userDepartmentId={userDepartmentId}
            onSuccess={handleMutationSuccess}
          />
        </>
      )}
    </div>
  );
}

function DetailField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6F68]">
        {label}
      </dt>
      <dd
        className={cn(
          'mt-1 truncate text-sm font-semibold text-[#1C2B26]',
          mono && 'font-mono text-[13px]'
        )}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}

function ValueStatTile({
  label,
  value,
  tint,
  valueClass,
}: {
  label: string;
  value: string;
  tint: string;
  valueClass?: string;
}) {
  return (
    <div className={cn('rounded-xl border border-[#E5ECE8] p-3.5', tint)}>
      <p className="text-[11px] font-semibold text-[#5F6F68]">{label}</p>
      <p
        className={cn(
          'mt-1 text-base font-bold tracking-tight text-[#1C2B26]',
          valueClass
        )}
      >
        {value}
      </p>
    </div>
  );
}
