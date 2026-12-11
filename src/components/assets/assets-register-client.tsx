'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Armchair,
  ArrowLeftRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileSpreadsheet,
  Headphones,
  Laptop,
  Monitor,
  MoreHorizontal,
  Network,
  Package,
  Pencil,
  Plus,
  QrCode,
  Search,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/auth';
import {
  type AssetStatus,
  type AssetWithValueRow,
  type CategoryOption,
  type DepartmentOption,
  type EmployeeOption,
  type LocationOption,
} from '@/lib/assets-data';
import { cn, formatINR, getInitials } from '@/lib/utils';
import { resolveAssetImageUrl } from '@/lib/asset-images';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { StatusChip, type AssetChipStatus } from '@/components/ui/status-chip';
import {
  AssignAssetModal,
  CheckInAssetModal,
  TransferAssetModal,
  type ModalAssetSummary,
} from '@/components/assets/allocation-modals';
import { ImportCsvModal } from '@/components/assets/import-csv-modal';
import { PrintQrLabelsModal } from '@/components/assets/print-qr-labels-modal';

interface AssetsRegisterClientProps {
  initialAssets: AssetWithValueRow[];
  categories: CategoryOption[];
  locations: LocationOption[];
  departments: DepartmentOption[];
  employees: EmployeeOption[];
  userId: string;
  userRole: UserRole;
  userDepartmentId: string | null;
  initialSearch?: string;
}

type StatusFilter = 'all' | AssetStatus;

const STATUS_CHIPS: Array<{
  key: StatusFilter;
  label: string;
  activeClass: string;
}> = [
  {
    key: 'all',
    label: 'All',
    activeClass: 'border-[#087F5B] bg-[#E3F6EE] text-[#087F5B]',
  },
  {
    key: 'available',
    label: 'In stock',
    activeClass: 'border-[#34C79A] bg-[#E3F6EE] text-[#087F5B]',
  },
  {
    key: 'assigned',
    label: 'Assigned',
    activeClass: 'border-[#5AA9F5] bg-[#E0F1FF] text-[#1F5A94]',
  },
  {
    key: 'under_maintenance',
    label: 'Under maintenance',
    activeClass: 'border-[#F5C24B] bg-[#FFF1D6] text-[#8A5A00]',
  },
  {
    key: 'retired',
    label: 'Retired',
    activeClass: 'border-[#C9D2CE] bg-[#EEF1F0] text-[#4A5B54]',
  },
  {
    key: 'lost',
    label: 'Lost',
    activeClass: 'border-[#F2805A] bg-[#FFE9DE] text-[#B23A0E]',
  },
  {
    key: 'disposed',
    label: 'Disposed',
    activeClass: 'border-[#C9D2CE] bg-[#EEF1F0] text-[#4A5B54]',
  },
];

function CategoryAvatarIcon({
  categoryName,
  imageUrl,
  assetName,
}: {
  categoryName: string | null;
  imageUrl: string | null;
  assetName: string;
}) {
  const resolvedUrl = resolveAssetImageUrl(imageUrl, categoryName);
  if (resolvedUrl) {
    return (
      <img
        src={resolvedUrl}
        alt={assetName}
        className="h-10 w-10 shrink-0 rounded-xl border border-[#E5ECE8] object-cover bg-[#F6F9F7]"
      />
    );
  }

  const lower = (categoryName ?? '').toLowerCase();
  let Icon = Package;
  let tint = 'bg-[#E3F6EE] text-[#087F5B]';
  if (lower.includes('laptop')) {
    Icon = Laptop;
    tint = 'bg-[#E3F6EE] text-[#087F5B]';
  } else if (lower.includes('monitor')) {
    Icon = Monitor;
    tint = 'bg-[#E0F1FF] text-[#1F5A94]';
  } else if (lower.includes('mobile')) {
    Icon = Smartphone;
    tint = 'bg-[#FFF6DC] text-[#8A5A00]';
  } else if (lower.includes('network')) {
    Icon = Network;
    tint = 'bg-[#E0F1FF] text-[#1F5A94]';
  } else if (lower.includes('furniture')) {
    Icon = Armchair;
    tint = 'bg-[#EEF1F0] text-[#4A5B54]';
  } else if (lower.includes('audio')) {
    Icon = Headphones;
    tint = 'bg-[#FFE9DE] text-[#B23A0E]';
  }

  return (
    <span
      className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
        tint
      )}
    >
      <Icon className="h-[18px] w-[18px]" />
    </span>
  );
}

export function AssetsRegisterClient({
  initialAssets,
  categories,
  locations,
  departments,
  employees,
  userId,
  userRole,
  userDepartmentId,
  initialSearch = '',
}: AssetsRegisterClientProps) {
  const canManageAssets = userRole === 'admin' || userRole === 'manager';

  const [assets, setAssets] = useState<AssetWithValueRow[]>(initialAssets);
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modals
  const [assignTarget, setAssignTarget] = useState<ModalAssetSummary | null>(null);
  const [checkInTarget, setCheckInTarget] = useState<ModalAssetSummary | null>(null);
  const [transferTarget, setTransferTarget] = useState<ModalAssetSummary | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [qrModalAssets, setQrModalAssets] = useState<AssetWithValueRow[] | null>(null);

  const refetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSearch(initialSearch);
    setPage(1);
  }, [initialSearch]);

  const refreshAssets = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('assets_with_value')
      .select('*')
      .order('asset_tag', { ascending: true });

    if (!error && data) {
      setAssets(data as unknown as AssetWithValueRow[]);
    }
  }, []);

  // Live Supabase Realtime subscription on assets, allocations, and maintenance_tickets
  useEffect(() => {
    const supabase = createClient();

    const scheduleRefresh = () => {
      if (refetchTimerRef.current) {
        clearTimeout(refetchTimerRef.current);
      }
      refetchTimerRef.current = setTimeout(() => {
        refreshAssets();
      }, 200);
    };

    const channel = supabase
      .channel('assets-register-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'assets' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'allocations' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'maintenance_tickets' },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (refetchTimerRef.current) {
        clearTimeout(refetchTimerRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [refreshAssets]);

  // Pre-status filtered list (so status chip counts reflect search + category + location)
  const baseFilteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((asset) => {
      if (categoryFilter !== 'all' && asset.category_id !== categoryFilter) {
        return false;
      }
      if (locationFilter !== 'all' && asset.location_id !== locationFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        asset.asset_tag,
        asset.name,
        asset.serial_number,
        asset.manufacturer,
        asset.model,
        asset.category_name,
        asset.department_name,
        asset.location_name,
        asset.assignee_name,
        asset.vendor,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [assets, search, categoryFilter, locationFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: baseFilteredAssets.length,
      available: 0,
      assigned: 0,
      under_maintenance: 0,
      retired: 0,
      lost: 0,
      disposed: 0,
    };
    for (const asset of baseFilteredAssets) {
      if (asset.status && asset.status in counts) {
        counts[asset.status] += 1;
      }
    }
    return counts;
  }, [baseFilteredAssets]);

  const filteredAssets = useMemo(() => {
    if (statusFilter === 'all') return baseFilteredAssets;
    return baseFilteredAssets.filter((a) => a.status === statusFilter);
  }, [baseFilteredAssets, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAssets.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const paginatedAssets = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAssets.slice(start, start + pageSize);
  }, [filteredAssets, safePage, pageSize]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    locationFilter !== 'all';

  const handleClearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setLocationFilter('all');
    setPage(1);
  };

  const pageAssetIds = paginatedAssets.map((a) => a.id);
  const allOnPageSelected =
    pageAssetIds.length > 0 && pageAssetIds.every((id) => selectedIds.has(id));

  const toggleSelectAllPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        pageAssetIds.forEach((id) => next.delete(id));
      } else {
        pageAssetIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const toggleRowSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectedAssets = useMemo(
    () => assets.filter((a) => selectedIds.has(a.id)),
    [assets, selectedIds]
  );

  const handleOpenBatchQr = () => {
    if (selectedAssets.length > 0) {
      setQrModalAssets(selectedAssets);
    } else {
      setQrModalAssets(filteredAssets.slice(0, 60));
    }
  };

  const toModalSummary = (asset: AssetWithValueRow): ModalAssetSummary => ({
    id: asset.id,
    asset_tag: asset.asset_tag,
    name: asset.name,
    condition: asset.condition,
    department_id: asset.department_id,
    current_assignee_id: asset.current_assignee_id,
    assignee_name: asset.assignee_name,
  });

  const startIndex = filteredAssets.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredAssets.length);

  // Page numbers window
  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, safePage - Math.floor(maxVisible / 2));
    const end = Math.min(totalPages, start + maxVisible - 1);
    start = Math.max(1, end - maxVisible + 1);
    for (let p = start; p <= end; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [safePage, totalPages]);

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">
              Assets
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5ECE8] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#087F5B]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#34C79A]" />
              Live
            </span>
          </div>
          <p className="mt-0.5 text-sm text-[#5F6F68]">
            Manage hardware inventory, live allocations, QR labels, and book values
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={handleOpenBatchQr}
            disabled={filteredAssets.length === 0 && selectedAssets.length === 0}
          >
            <QrCode className="h-4 w-4 text-[#087F5B]" />
            <span>
              Print QR labels
              {selectedAssets.length > 0 ? ` (${selectedAssets.length})` : ''}
            </span>
          </Button>

          {canManageAssets && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(true)}
            >
              <FileSpreadsheet className="h-4 w-4 text-[#087F5B]" />
              <span>Import CSV</span>
            </Button>
          )}

          {canManageAssets && (
            <Button asChild>
              <Link href="/assets/new">
                <Plus className="h-4 w-4" />
                <span>Add asset</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Filter & Register Card */}
      <Card className="overflow-hidden">
        {/* Status Filter Chips */}
        <div className="border-b border-[#E5ECE8] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_CHIPS.map((chip) => {
              const count = statusCounts[chip.key];
              const isActive = statusFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(chip.key);
                    setPage(1);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                    isActive
                      ? chip.activeClass
                      : 'border-[#E5ECE8] bg-[#F6F9F7] text-[#5F6F68] hover:bg-white hover:text-[#1C2B26]'
                  )}
                >
                  <span>{chip.label}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.2 text-[11px] font-bold',
                      isActive ? 'bg-white/80 text-current' : 'bg-white text-[#1C2B26]'
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search + Category + Location Filters */}
        <div className="flex flex-col gap-3 border-b border-[#E5ECE8] bg-[#F6F9F7]/50 px-5 py-3.5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6F68]" />
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by tag, name, serial number, model, or assignee..."
              className="pl-10"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:items-center">
            <div className="lg:w-52">
              <Select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="lg:w-56">
              <Select
                aria-label="Filter by location"
                value={locationFilter}
                onChange={(e) => {
                  setLocationFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All locations</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </Select>
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                className="h-10 px-3 text-xs"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Selection Bar */}
        {selectedAssets.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5ECE8] bg-[#E3F6EE]/50 px-5 py-2.5 text-xs">
            <span className="font-semibold text-[#087F5B]">
              {selectedAssets.length} asset
              {selectedAssets.length === 1 ? '' : 's'} selected
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="mint"
                onClick={() => setQrModalAssets(selectedAssets)}
              >
                <QrCode className="h-3.5 w-3.5" />
                Print selected QR labels
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setSelectedIds(new Set())}
              >
                Clear selection
              </Button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5ECE8] bg-[#F6F9F7]/80 text-[11px] font-semibold uppercase tracking-wider text-[#5F6F68]">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleSelectAllPage}
                    aria-label="Select all assets on current page"
                    className="h-4 w-4 rounded border-[#C9D2CE] accent-[#087F5B]"
                  />
                </th>
                <th className="px-4 py-3">Asset</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assigned to</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3 text-right">Book value</th>
                <th className="w-16 px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5ECE8] bg-white">
              {paginatedAssets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F6F9F7] text-[#5F6F68]">
                        <Laptop className="h-5 w-5" />
                      </span>
                      <p className="mt-3 text-sm font-semibold text-[#1C2B26]">
                        No assets match your filters
                      </p>
                      <p className="mt-1 text-xs text-[#5F6F68]">
                        Try clearing your search or switching status chips.
                      </p>
                      {hasActiveFilters && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleClearFilters}
                          className="mt-3"
                        >
                          Clear all filters
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedAssets.map((asset) => {
                  const isSelected = selectedIds.has(asset.id);
                  const isAssigned = asset.status === 'assigned';
                  const isAvailable = asset.status === 'available';
                  const hasHolder = Boolean(asset.current_assignee_id);
                  const highRepairs = Number(asset.repair_count ?? 0) >= 3;

                  return (
                    <tr
                      key={asset.id}
                      className={cn(
                        'transition-colors hover:bg-[#F6F9F7]/75',
                        isSelected && 'bg-[#E3F6EE]/25'
                      )}
                    >
                      <td className="px-4 py-3.5 align-middle">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRowSelection(asset.id)}
                          aria-label={`Select ${asset.asset_tag}`}
                          className="h-4 w-4 rounded border-[#C9D2CE] accent-[#087F5B]"
                        />
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <div className="flex items-center gap-3 min-w-[230px]">
                          <CategoryAvatarIcon
                            categoryName={asset.category_name}
                            imageUrl={asset.image_url}
                            assetName={asset.name}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/assets/${asset.id}`}
                                className="truncate text-sm font-semibold text-[#1C2B26] hover:text-[#087F5B] hover:underline"
                              >
                                {asset.name}
                              </Link>
                              {highRepairs && (
                                <span
                                  title={`${asset.repair_count} repairs — consider replacing`}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#FFE9DE] px-2 py-0.5 text-[10px] font-semibold text-[#B23A0E]"
                                >
                                  <AlertCircle className="h-2.5 w-2.5" />
                                  {asset.repair_count} repairs
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5F6F68]">
                              <span className="rounded bg-[#F6F9F7] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#1C2B26]">
                                {asset.asset_tag}
                              </span>
                              {asset.serial_number && (
                                <span className="truncate text-[11px]">
                                  · {asset.serial_number}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <span className="text-xs font-medium text-[#1C2B26]">
                          {asset.category_name ?? '—'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <StatusChip
                          status={(asset.status ?? 'available') as AssetChipStatus}
                        />
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        {asset.assignee_name ? (
                          <div className="flex items-center gap-2 min-w-[160px]">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E3F6EE] text-[10px] font-bold text-[#087F5B]">
                              {getInitials(asset.assignee_name)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[#1C2B26]">
                                {asset.assignee_name}
                              </p>
                              {asset.department_name && (
                                <p className="truncate text-[11px] text-[#5F6F68]">
                                  {asset.department_name}
                                </p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-[#5F6F68]">Unassigned</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <div className="min-w-[140px]">
                          <p className="truncate text-xs font-medium text-[#1C2B26]">
                            {asset.location_name ?? '—'}
                          </p>
                          {!asset.assignee_name && asset.department_name && (
                            <p className="truncate text-[11px] text-[#5F6F68]">
                              {asset.department_name}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-middle whitespace-nowrap">
                        <p className="text-xs font-bold text-[#1C2B26]">
                          {formatINR(asset.current_value)}
                        </p>
                        <p className="text-[11px] text-[#5F6F68]">
                          Cost {formatINR(asset.purchase_cost)}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-right align-middle">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Actions for ${asset.asset_tag}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#5F6F68] transition-colors hover:border-[#E5ECE8] hover:bg-[#F6F9F7] hover:text-[#1C2B26]"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem asChild>
                              <Link href={`/assets/${asset.id}`}>
                                <Eye className="h-4 w-4 text-[#5F6F68]" />
                                <span>View details</span>
                              </Link>
                            </DropdownMenuItem>

                            {canManageAssets && (
                              <DropdownMenuItem asChild>
                                <Link href={`/assets/${asset.id}/edit`}>
                                  <Pencil className="h-4 w-4 text-[#5F6F68]" />
                                  <span>Edit asset</span>
                                </Link>
                              </DropdownMenuItem>
                            )}

                            <DropdownMenuItem
                              onClick={() => setQrModalAssets([asset])}
                            >
                              <QrCode className="h-4 w-4 text-[#5F6F68]" />
                              <span>Print QR label</span>
                            </DropdownMenuItem>

                            {canManageAssets && (isAvailable || isAssigned || hasHolder) && (
                              <>
                                <DropdownMenuSeparator />
                                {isAvailable && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setAssignTarget(toModalSummary(asset))
                                    }
                                    className="text-[#087F5B] focus:text-[#087F5B]"
                                  >
                                    <UserPlus className="h-4 w-4" />
                                    <span>Assign asset</span>
                                  </DropdownMenuItem>
                                )}
                                {hasHolder && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setCheckInTarget(toModalSummary(asset))
                                    }
                                  >
                                    <CheckCircle2 className="h-4 w-4 text-[#1F5A94]" />
                                    <span>Check in</span>
                                  </DropdownMenuItem>
                                )}
                                {isAssigned && hasHolder && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setTransferTarget(toModalSummary(asset))
                                    }
                                  >
                                    <ArrowLeftRight className="h-4 w-4 text-[#8A5A00]" />
                                    <span>Transfer</span>
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col gap-3 border-t border-[#E5ECE8] bg-white px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-xs text-[#5F6F68]">
            <span>
              Showing <strong className="text-[#1C2B26]">{startIndex}</strong>–
              <strong className="text-[#1C2B26]">{endIndex}</strong> of{' '}
              <strong className="text-[#1C2B26]">{filteredAssets.length}</strong>{' '}
              asset{filteredAssets.length === 1 ? '' : 's'}
            </span>
            <div className="flex items-center gap-1.5">
              <span>Rows</span>
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-[#E5ECE8] bg-[#F6F9F7] px-2 text-xs font-semibold text-[#1C2B26] focus:outline-none focus:ring-2 focus:ring-[#34C79A]"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </Button>

            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPage(num)}
                className={cn(
                  'inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-semibold transition-colors',
                  num === safePage
                    ? 'bg-[#087F5B] text-white'
                    : 'border border-[#E5ECE8] bg-white text-[#5F6F68] hover:bg-[#F6F9F7] hover:text-[#1C2B26]'
                )}
              >
                {num}
              </button>
            ))}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Modals */}
      <AssignAssetModal
        open={Boolean(assignTarget)}
        onOpenChange={(open) => {
          if (!open) setAssignTarget(null);
        }}
        asset={assignTarget}
        employees={employees}
        userRole={userRole}
        userDepartmentId={userDepartmentId}
        onSuccess={refreshAssets}
      />

      <CheckInAssetModal
        open={Boolean(checkInTarget)}
        onOpenChange={(open) => {
          if (!open) setCheckInTarget(null);
        }}
        asset={checkInTarget}
        onSuccess={refreshAssets}
      />

      <TransferAssetModal
        open={Boolean(transferTarget)}
        onOpenChange={(open) => {
          if (!open) setTransferTarget(null);
        }}
        asset={transferTarget}
        employees={employees}
        userRole={userRole}
        userDepartmentId={userDepartmentId}
        onSuccess={refreshAssets}
      />

      <ImportCsvModal
        open={importOpen}
        onOpenChange={setImportOpen}
        categories={categories}
        locations={locations}
        departments={departments}
        userId={userId}
        userRole={userRole}
        userDepartmentId={userDepartmentId}
        onImported={refreshAssets}
      />

      <PrintQrLabelsModal
        open={Boolean(qrModalAssets)}
        onOpenChange={(open) => {
          if (!open) setQrModalAssets(null);
        }}
        assets={qrModalAssets ?? []}
      />
    </div>
  );
}
