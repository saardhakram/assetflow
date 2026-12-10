'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Search,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/auth';
import { unwrapOne, type EmployeeOption } from '@/lib/assets-data';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  CheckInAssetModal,
  TransferAssetModal,
  type ModalAssetSummary,
} from '@/components/assets/allocation-modals';

export interface AllocationRow {
  id: string;
  asset_id: string;
  asset_tag: string;
  asset_name: string;
  asset_condition: string;
  asset_department_id: string | null;
  current_assignee_id: string | null;
  employee_id: string;
  employee_name: string;
  employee_email: string;
  employee_department_id: string | null;
  department_name: string | null;
  assigned_at: string;
  expected_return_date: string | null;
  returned_at: string | null;
  acknowledged_at: string | null;
}

type AllocationTab = 'active' | 'overdue' | 'pending_ack' | 'returned';

const TABS: Array<{ key: AllocationTab; label: string }> = [
  { key: 'active', label: 'Active' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'pending_ack', label: 'Pending acknowledgement' },
  { key: 'returned', label: 'Returned' },
];

interface AllocationsClientProps {
  initialAllocations: AllocationRow[];
  employees: EmployeeOption[];
  userRole: UserRole;
  userDepartmentId: string | null;
  departmentName: string | null;
}

function formatDate(dateInput: string): string {
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
    ? `${dateInput}T00:00:00+05:30`
    : dateInput;
  return new Date(normalized).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function isAllocationOverdue(row: AllocationRow, todayIso: string): boolean {
  if (row.returned_at || !row.expected_return_date) return false;
  return row.expected_return_date.slice(0, 10) < todayIso;
}

export function AllocationsClient({
  initialAllocations,
  employees,
  userRole,
  userDepartmentId,
  departmentName,
}: AllocationsClientProps) {
  const router = useRouter();
  const [allocations, setAllocations] =
    useState<AllocationRow[]>(initialAllocations);
  const [activeTab, setActiveTab] = useState<AllocationTab>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [checkInTarget, setCheckInTarget] = useState<ModalAssetSummary | null>(
    null
  );
  const [transferTarget, setTransferTarget] =
    useState<ModalAssetSummary | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const refreshAllocations = useCallback(async () => {
    const supabase = createClient();
    const [{ data }, { data: depts }] = await Promise.all([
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
      supabase.from('departments').select('id, name'),
    ]);

    if (!data) return;

    const deptNameById = new Map<string, string>();
    for (const d of depts ?? []) {
      deptNameById.set(d.id, d.name);
    }

    const mapped: AllocationRow[] = data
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

    setAllocations(mapped);
    router.refresh();
  }, [router, userRole, userDepartmentId]);

  const tabCounts = useMemo(() => {
    let active = 0;
    let overdue = 0;
    let pending_ack = 0;
    let returned = 0;

    for (const row of allocations) {
      if (row.returned_at) {
        returned += 1;
      } else {
        active += 1;
        if (isAllocationOverdue(row, todayIso)) overdue += 1;
        if (!row.acknowledged_at) pending_ack += 1;
      }
    }

    return { active, overdue, pending_ack, returned };
  }, [allocations, todayIso]);

  const filteredAllocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allocations.filter((row) => {
      if (activeTab === 'active' && row.returned_at !== null) return false;
      if (activeTab === 'overdue' && !isAllocationOverdue(row, todayIso)) {
        return false;
      }
      if (
        activeTab === 'pending_ack' &&
        (row.returned_at !== null || row.acknowledged_at !== null)
      ) {
        return false;
      }
      if (activeTab === 'returned' && row.returned_at === null) return false;

      if (!q) return true;
      return (
        row.asset_tag.toLowerCase().includes(q) ||
        row.asset_name.toLowerCase().includes(q) ||
        row.employee_name.toLowerCase().includes(q) ||
        row.employee_email.toLowerCase().includes(q) ||
        (row.department_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [allocations, activeTab, searchQuery, todayIso]);

  const toModalSummary = (row: AllocationRow): ModalAssetSummary => ({
    id: row.asset_id,
    asset_tag: row.asset_tag,
    name: row.asset_name,
    condition: row.asset_condition,
    department_id: row.asset_department_id,
    current_assignee_id: row.current_assignee_id ?? row.employee_id,
    assignee_name: row.employee_name,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">
            Allocations
          </h1>
          <p className="mt-0.5 text-sm text-[#5F6F68]">
            {userRole === 'manager' && departmentName
              ? `Hardware custody and returns for ${departmentName}`
              : 'Assign, track, transfer, and check in company hardware'}
          </p>
        </div>
      </div>

      {bannerSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-[#34C79A]/40 bg-[#E3F6EE] px-4 py-3 text-sm font-medium text-[#087F5B]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{bannerSuccess}</span>
        </div>
      )}

      <Card className="overflow-hidden">
        {/* Tabs & Search Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#E5ECE8] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                    isActive
                      ? 'border-[#087F5B] bg-[#E3F6EE] text-[#087F5B]'
                      : 'border-[#E5ECE8] bg-white text-[#5F6F68] hover:bg-[#F6F9F7]'
                  )}
                >
                  {tab.label} ({tabCounts[tab.key]})
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6F68]" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search asset, employee, department..."
              className="pl-9"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5ECE8] bg-[#F6F9F7] text-[11px] font-semibold uppercase tracking-wider text-[#5F6F68]">
                <th className="px-4 py-3">Asset</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Assigned Date</th>
                <th className="px-4 py-3">Expected Return</th>
                <th className="px-4 py-3">Returned Date</th>
                <th className="px-4 py-3">Acknowledged</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5ECE8]">
              {filteredAllocations.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-[#5F6F68]"
                  >
                    No allocations found in this view.
                  </td>
                </tr>
              ) : (
                filteredAllocations.map((row) => {
                  const overdue = isAllocationOverdue(row, todayIso);
                  return (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[#F6F9F7]/60"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/assets/${row.asset_id}`}
                          className="group block"
                        >
                          <span className="font-mono text-xs font-semibold text-[#087F5B] group-hover:underline">
                            {row.asset_tag}
                          </span>
                          <p className="font-medium text-[#1C2B26]">
                            {row.asset_name}
                          </p>
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#1C2B26]">
                          {row.employee_name}
                        </p>
                        <p className="text-xs text-[#5F6F68]">
                          {row.department_name
                            ? `${row.department_name} · `
                            : ''}
                          {row.employee_email}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#1C2B26]">
                        {formatDate(row.assigned_at)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {row.expected_return_date ? (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 font-medium',
                              overdue ? 'text-[#B23A0E]' : 'text-[#1C2B26]'
                            )}
                          >
                            {overdue && (
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            )}
                            {formatDate(row.expected_return_date)}
                          </span>
                        ) : (
                          <span className="text-[#5F6F68]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#1C2B26]">
                        {row.returned_at ? (
                          formatDate(row.returned_at)
                        ) : (
                          <span className="text-[#5F6F68]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {row.acknowledged_at ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F6EE] px-2.5 py-0.5 text-xs font-semibold text-[#087F5B]">
                            <CheckCircle2 className="h-3 w-3" />
                            Yes
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6DC] px-2.5 py-0.5 text-xs font-semibold text-[#8A5A00]">
                            <Clock className="h-3 w-3" />
                            No
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.returned_at ? (
                          <span className="text-xs text-[#5F6F68]">Closed</span>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setCheckInTarget(toModalSummary(row))
                              }
                            >
                              Check in
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setTransferTarget(toModalSummary(row))
                              }
                            >
                              <ArrowLeftRight className="mr-1 h-3.5 w-3.5" />
                              Transfer
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <CheckInAssetModal
        open={checkInTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCheckInTarget(null);
        }}
        asset={checkInTarget}
        onSuccess={() => {
          const tag = checkInTarget?.asset_tag ?? 'Asset';
          setBannerSuccess(`${tag} checked in successfully.`);
          void refreshAllocations();
        }}
      />

      <TransferAssetModal
        open={transferTarget !== null}
        onOpenChange={(open) => {
          if (!open) setTransferTarget(null);
        }}
        asset={transferTarget}
        employees={employees}
        userRole={userRole}
        userDepartmentId={userDepartmentId}
        onSuccess={() => {
          const tag = transferTarget?.asset_tag ?? 'Asset';
          setBannerSuccess(`${tag} transferred successfully.`);
          void refreshAllocations();
        }}
      />
    </div>
  );
}
