'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  PackageCheck,
  Radio,
  Search,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { RelativeTime } from '@/components/ui/relative-time';
import {
  PRIORITY_STYLES,
  REQUEST_STATUS_STYLES,
  REQUEST_TYPE_LABELS,
  type RequestStatus,
  type RequestType,
  type TicketPriority,
} from '@/lib/workflows-data';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export interface ApprovalRequestItem {
  id: string;
  request_number: string;
  requester_id: string;
  requester_name: string;
  requester_email: string;
  department_name: string | null;
  category_name: string | null;
  asset_tag: string | null;
  asset_name: string | null;
  request_type: RequestType;
  title: string;
  justification: string;
  priority: TicketPriority;
  status: RequestStatus;
  needed_by: string | null;
  reviewed_by: string | null;
  reviewer_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
}

interface ApprovalsClientProps {
  userId: string;
  initialRequests: ApprovalRequestItem[];
}

export function ApprovalsClient({
  userId,
  initialRequests,
}: ApprovalsClientProps) {
  const [requests, setRequests] =
    useState<ApprovalRequestItem[]>(initialRequests);
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>(
    'pending'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<ApprovalRequestItem | null>(
    null
  );
  const [reviewDecision, setReviewDecision] = useState<'approved' | 'rejected'>(
    'approved'
  );
  const [reviewNotes, setReviewNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fulfillingId, setFulfillingId] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('requests')
      .select(
        `
        id,
        request_number,
        requester_id,
        request_type,
        title,
        justification,
        priority,
        status,
        needed_by,
        reviewed_by,
        reviewed_at,
        review_notes,
        created_at,
        requester:profiles!requests_requester_id_fkey(full_name, email),
        reviewer:profiles!requests_reviewed_by_fkey(full_name),
        departments(name),
        categories(name),
        assets(asset_tag, name)
      `
      )
      .order('created_at', { ascending: false });

    if (error || !data) return;

    const mapped: ApprovalRequestItem[] = data.map((r) => {
      const reqRel = Array.isArray(r.requester)
        ? r.requester[0]
        : r.requester;
      const revRel = Array.isArray(r.reviewer) ? r.reviewer[0] : r.reviewer;
      const deptRel = Array.isArray(r.departments)
        ? r.departments[0]
        : r.departments;
      const catRel = Array.isArray(r.categories)
        ? r.categories[0]
        : r.categories;
      const assetRel = Array.isArray(r.assets) ? r.assets[0] : r.assets;

      return {
        id: r.id,
        request_number: r.request_number,
        requester_id: r.requester_id,
        requester_name: reqRel?.full_name ?? 'Employee',
        requester_email: reqRel?.email ?? '',
        department_name: deptRel?.name ?? null,
        category_name: catRel?.name ?? null,
        asset_tag: assetRel?.asset_tag ?? null,
        asset_name: assetRel?.name ?? null,
        request_type: r.request_type as RequestType,
        title: r.title,
        justification: r.justification,
        priority: r.priority as TicketPriority,
        status: r.status as RequestStatus,
        needed_by: r.needed_by,
        reviewed_by: r.reviewed_by,
        reviewer_name: revRel?.full_name ?? null,
        reviewed_at: r.reviewed_at,
        review_notes: r.review_notes,
        created_at: r.created_at,
      };
    });

    setRequests(mapped);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('approvals-requests-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'requests' },
        () => {
          void fetchRequests();
        }
      )
      .subscribe((status) => {
        setRealtimeLive(status === 'SUBSCRIBED');
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchRequests]);

  const counts = useMemo(() => {
    const map = { pending: 0, approved: 0, rejected: 0, fulfilled: 0 };
    for (const r of requests) {
      if (r.status in map) {
        map[r.status as keyof typeof map] += 1;
      }
    }
    return map;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.request_number.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.requester_name.toLowerCase().includes(q) ||
        (r.department_name ?? '').toLowerCase().includes(q) ||
        (r.category_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, searchQuery]);

  const openReviewModal = (
    item: ApprovalRequestItem,
    decision: 'approved' | 'rejected'
  ) => {
    setReviewTarget(item);
    setReviewDecision(decision);
    setReviewNotes('');
    setActionError(null);
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;

    setSubmitting(true);
    setActionError(null);

    const supabase = createClient();
    const { error } = await supabase
      .from('requests')
      .update({
        status: reviewDecision,
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
        review_notes: reviewNotes.trim() || null,
      })
      .eq('id', reviewTarget.id);

    setSubmitting(false);

    if (error) {
      setActionError(error.message);
      return;
    }

    setReviewTarget(null);
    await fetchRequests();
  };

  const handleMarkFulfilled = async (item: ApprovalRequestItem) => {
    setFulfillingId(item.id);
    setActionError(null);

    const supabase = createClient();
    const { error } = await supabase
      .from('requests')
      .update({
        status: 'fulfilled',
        fulfilled_at: new Date().toISOString(),
      })
      .eq('id', item.id);

    setFulfillingId(null);

    if (error) {
      setActionError(error.message);
      return;
    }

    await fetchRequests();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">
              Request Approvals
            </h1>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                realtimeLive
                  ? 'bg-[#E3F6EE] text-[#087F5B]'
                  : 'bg-[#EEF1F0] text-[#5F6F68]'
              )}
            >
              <Radio className="h-3 w-3" />
              {realtimeLive ? 'Live' : 'Connecting'}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-[#5F6F68]">
            Review and approve or reject equipment requests from your team
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">Pending</p>
              <p className="mt-1 text-xl font-bold text-[#1C2B26]">
                {counts.pending}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF6DC] text-[#8A5A00]">
              <Clock className="h-4 w-4" />
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">Approved</p>
              <p className="mt-1 text-xl font-bold text-[#1C2B26]">
                {counts.approved}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">Fulfilled</p>
              <p className="mt-1 text-xl font-bold text-[#1C2B26]">
                {counts.fulfilled}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F1FF] text-[#1F5A94]">
              <PackageCheck className="h-4 w-4" />
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-[#5F6F68]">Rejected</p>
              <p className="mt-1 text-xl font-bold text-[#1C2B26]">
                {counts.rejected}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE9DE] text-[#B23A0E]">
              <XCircle className="h-4 w-4" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E5ECE8] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'pending', label: `Pending (${counts.pending})` },
              { id: 'approved', label: `Approved (${counts.approved})` },
              { id: 'fulfilled', label: `Fulfilled (${counts.fulfilled})` },
              { id: 'rejected', label: `Rejected (${counts.rejected})` },
              { id: 'all', label: `All (${requests.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                statusFilter === tab.id
                  ? 'bg-[#087F5B] text-white'
                  : 'border border-[#E5ECE8] bg-[#F6F9F7] text-[#5F6F68] hover:text-[#1C2B26]'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6F68]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search requester, title, #..."
            className="pl-9"
          />
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-4 py-2.5 text-xs font-medium text-[#B23A0E]">
          {actionError}
        </div>
      )}

      {/* Request Cards */}
      {filteredRequests.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-[#5F6F68]">
            No requests match the current filter.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredRequests.map((item) => {
            const st =
              REQUEST_STATUS_STYLES[item.status] ??
              REQUEST_STATUS_STYLES.pending;
            const prio =
              PRIORITY_STYLES[item.priority] ?? PRIORITY_STYLES.medium;

            return (
              <Card key={item.id}>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-[#F6F9F7] px-2 py-0.5 font-mono text-xs font-semibold text-[#1C2B26] border border-[#E5ECE8]">
                          {item.request_number}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                            st.className
                          )}
                        >
                          {st.label}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                            prio.className
                          )}
                        >
                          {prio.label}
                        </span>
                        <span className="rounded-full border border-[#E5ECE8] bg-white px-2.5 py-0.5 text-xs font-medium text-[#5F6F68]">
                          {REQUEST_TYPE_LABELS[item.request_type] ??
                            item.request_type}
                        </span>
                        {item.category_name && (
                          <span className="rounded-full bg-[#E3F6EE] px-2.5 py-0.5 text-xs font-medium text-[#087F5B]">
                            {item.category_name}
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-[#1C2B26]">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-sm text-[#5F6F68]">
                          {item.justification}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5F6F68]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#1C2B26]">
                          <User className="h-3.5 w-3.5 text-[#087F5B]" />
                          {item.requester_name}
                          {item.department_name
                            ? ` (${item.department_name})`
                            : ''}
                        </span>
                        {item.needed_by && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            Needed by {item.needed_by}
                          </span>
                        )}
                        {item.asset_tag && (
                          <span>
                            Asset: {item.asset_tag} · {item.asset_name}
                          </span>
                        )}
                        <RelativeTime date={item.created_at} prefix="Submitted " />
                      </div>

                      {item.review_notes && (
                        <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3 py-2 text-xs text-[#1C2B26]">
                          <span className="font-semibold">
                            Review note
                            {item.reviewer_name ? ` (${item.reviewer_name})` : ''}
                            :
                          </span>{' '}
                          {item.review_notes}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      {item.status === 'pending' && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            className="flex-1 border-[#FFE9DE] text-[#B23A0E] hover:bg-[#FFE9DE] sm:flex-none"
                            onClick={() => openReviewModal(item, 'rejected')}
                          >
                            <X className="mr-1.5 h-4 w-4" />
                            Reject
                          </Button>
                          <Button
                            type="button"
                            className="flex-1 sm:flex-none"
                            onClick={() => openReviewModal(item, 'approved')}
                          >
                            <Check className="mr-1.5 h-4 w-4" />
                            Approve
                          </Button>
                        </>
                      )}

                      {item.status === 'approved' && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={fulfillingId === item.id}
                          onClick={() => void handleMarkFulfilled(item)}
                        >
                          {fulfillingId === item.id ? (
                            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                          ) : (
                            <PackageCheck className="mr-1.5 h-4 w-4 text-[#087F5B]" />
                          )}
                          Mark Fulfilled
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Review Decision Dialog */}
      <Dialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) setReviewTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewDecision === 'approved'
                ? 'Approve Request'
                : 'Reject Request'}
            </DialogTitle>
            <DialogDescription>
              {reviewTarget?.request_number} · {reviewTarget?.title} (requested
              by {reviewTarget?.requester_name})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmReview} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="review-notes">
                {reviewDecision === 'approved'
                  ? 'Approval Note (optional)'
                  : 'Rejection Reason (recommended)'}
              </Label>
              <Textarea
                id="review-notes"
                rows={3}
                placeholder={
                  reviewDecision === 'approved'
                    ? 'e.g. Approved for Q4 procurement...'
                    : 'e.g. Please use existing department spare stock...'
                }
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className={
                  reviewDecision === 'rejected'
                    ? 'bg-[#B23A0E] text-white hover:bg-[#932F0B]'
                    : ''
                }
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : reviewDecision === 'approved' ? (
                  'Confirm Approval'
                ) : (
                  'Confirm Rejection'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
