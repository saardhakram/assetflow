'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Plus,
  Search,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import type { RequestStatus } from '@/lib/workflows-data';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  NewRequestForm,
  RequestList,
  type PortalRequestItem,
  type RequestAssetOption,
  type RequestCategoryOption,
} from '@/components/portal/request-components';

interface RequestsClientProps {
  userId: string;
  departmentId: string | null;
  initialRequests: PortalRequestItem[];
  categories: RequestCategoryOption[];
  assets: RequestAssetOption[];
}

const STATUS_FILTERS: Array<{ key: 'all' | RequestStatus; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'fulfilled', label: 'Fulfilled' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'cancelled', label: 'Cancelled' },
];

export function RequestsClient({
  userId,
  departmentId,
  initialRequests,
  categories,
  assets,
}: RequestsClientProps) {
  const [requests, setRequests] =
    useState<PortalRequestItem[]>(initialRequests);
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [cancelLoadingId, setCancelLoadingId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter !== 'all' && req.status !== statusFilter) return false;
      if (!q) return true;
      return (
        req.request_number.toLowerCase().includes(q) ||
        req.title.toLowerCase().includes(q) ||
        req.justification.toLowerCase().includes(q) ||
        (req.category_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, searchQuery]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      all: requests.length,
      pending: 0,
      approved: 0,
      fulfilled: 0,
      rejected: 0,
      cancelled: 0,
    };
    for (const r of requests) {
      map[r.status] = (map[r.status] ?? 0) + 1;
    }
    return map;
  }, [requests]);

  const handleCancelRequest = async (reqId: string) => {
    setCancelLoadingId(reqId);
    setBannerError(null);
    setBannerSuccess(null);

    const supabase = createClient();
    const { error } = await supabase
      .from('requests')
      .update({ status: 'cancelled' })
      .eq('id', reqId);

    setCancelLoadingId(null);

    if (error) {
      setBannerError(error.message);
      return;
    }

    setRequests((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status: 'cancelled' } : r))
    );
    setBannerSuccess('Request cancelled.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">
          My Requests
        </h1>
        <p className="mt-0.5 text-sm text-[#5F6F68]">
          Submit equipment requests and track approval status
        </p>
      </div>

      {bannerError && (
        <div className="flex items-center gap-2 rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-4 py-3 text-sm font-medium text-[#B23A0E]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{bannerError}</span>
        </div>
      )}

      {bannerSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-[#34C79A]/40 bg-[#E3F6EE] px-4 py-3 text-sm font-medium text-[#087F5B]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{bannerSuccess}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Requests List */}
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ClipboardList className="h-4 w-4 text-[#087F5B]" />
                    Submitted Requests ({filteredRequests.length})
                  </CardTitle>
                  <CardDescription>
                    Track pending approvals, manager notes, and fulfillment
                  </CardDescription>
                </div>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6F68]" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by request #, title, or category..."
                  className="pl-9"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {STATUS_FILTERS.map((f) => {
                  const active = statusFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setStatusFilter(f.key)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'border-[#087F5B] bg-[#E3F6EE] text-[#087F5B]'
                          : 'border-[#E5ECE8] bg-white text-[#5F6F68] hover:bg-[#F6F9F7]'
                      )}
                    >
                      {f.label} ({counts[f.key] ?? 0})
                    </button>
                  );
                })}
              </div>
            </CardHeader>
            <CardContent>
              <RequestList
                requests={filteredRequests}
                cancelLoadingId={cancelLoadingId}
                onCancelRequest={(reqId) => void handleCancelRequest(reqId)}
                emptyMessage={
                  requests.length === 0
                    ? "You haven't submitted any equipment requests yet."
                    : 'No requests match the current filter.'
                }
              />
            </CardContent>
          </Card>
        </div>

        {/* New Request Form */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4 text-[#087F5B]" />
                New Request
              </CardTitle>
              <CardDescription>
                Request new hardware, a replacement, or an upgrade
              </CardDescription>
            </CardHeader>
            <CardContent>
              <NewRequestForm
                userId={userId}
                departmentId={departmentId}
                categories={categories}
                assets={assets}
                onCreated={(created) => {
                  setRequests((prev) => [created, ...prev]);
                  setBannerError(null);
                  setBannerSuccess(
                    `Equipment request ${created.request_number} submitted.`
                  );
                }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
