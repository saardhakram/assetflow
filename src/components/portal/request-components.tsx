'use client';

import { useState } from 'react';
import { Loader2, XCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn, formatRelativeTime } from '@/lib/utils';
import {
  PRIORITY_STYLES,
  REQUEST_STATUS_STYLES,
  REQUEST_TYPE_LABELS,
  type RequestStatus,
  type RequestType,
  type TicketPriority,
} from '@/lib/workflows-data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

export interface PortalRequestItem {
  id: string;
  request_number: string;
  request_type: RequestType;
  title: string;
  justification: string;
  priority: TicketPriority;
  status: RequestStatus;
  needed_by: string | null;
  review_notes: string | null;
  created_at: string;
  category_name: string | null;
}

export interface RequestAssetOption {
  id: string;
  asset_tag: string;
  name: string;
}

export interface RequestCategoryOption {
  id: string;
  name: string;
}

interface RequestListProps {
  requests: PortalRequestItem[];
  cancelLoadingId: string | null;
  onCancelRequest: (reqId: string) => void;
  emptyMessage?: string;
}

export function RequestList({
  requests,
  cancelLoadingId,
  onCancelRequest,
  emptyMessage = "You haven't submitted any equipment requests yet.",
}: RequestListProps) {
  if (requests.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-[#5F6F68]">{emptyMessage}</p>
    );
  }

  return (
    <div className="space-y-2.5">
      {requests.map((req) => {
        const st =
          REQUEST_STATUS_STYLES[req.status] ?? REQUEST_STATUS_STYLES.pending;
        const prio =
          PRIORITY_STYLES[req.priority] ?? PRIORITY_STYLES.medium;

        return (
          <div
            key={req.id}
            className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/70 p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[11px] font-semibold text-[#5F6F68]">
                    {req.request_number}
                  </span>
                  <span className="rounded-full border border-[#E5ECE8] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1C2B26]">
                    {REQUEST_TYPE_LABELS[req.request_type] ?? req.request_type}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                      prio.className
                    )}
                  >
                    {prio.label}
                  </span>
                  {req.category_name && (
                    <span className="text-[11px] text-[#5F6F68]">
                      · {req.category_name}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-semibold text-[#1C2B26]">
                  {req.title}
                </p>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                  st.className
                )}
              >
                {st.label}
              </span>
            </div>

            <p className="mt-1.5 line-clamp-2 text-xs text-[#5F6F68]">
              {req.justification}
            </p>

            {req.review_notes && (
              <p className="mt-2 rounded-lg border border-[#E5ECE8] bg-white px-2.5 py-1.5 text-xs text-[#1C2B26]">
                <span className="font-semibold">Manager note:</span>{' '}
                {req.review_notes}
              </p>
            )}

            <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#5F6F68]">
              <div className="flex items-center gap-3">
                <span>Submitted {formatRelativeTime(req.created_at)}</span>
                {req.needed_by && (
                  <span>
                    Needed by{' '}
                    {new Date(req.needed_by).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                )}
              </div>
              {req.status === 'pending' && (
                <button
                  type="button"
                  disabled={cancelLoadingId === req.id}
                  onClick={() => onCancelRequest(req.id)}
                  className="inline-flex items-center gap-1 font-semibold text-[#B23A0E] hover:underline disabled:opacity-50"
                >
                  <XCircle className="h-3 w-3" />
                  Cancel
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface NewRequestFormProps {
  userId: string;
  departmentId: string | null;
  categories: RequestCategoryOption[];
  assets: RequestAssetOption[];
  onCreated: (created: PortalRequestItem) => void;
  onCancel?: () => void;
  submitLabel?: string;
}

export function NewRequestForm({
  userId,
  departmentId,
  categories,
  assets,
  onCreated,
  onCancel,
  submitLabel = 'Submit Request',
}: NewRequestFormProps) {
  const [reqType, setReqType] = useState<RequestType>('new_asset');
  const [reqCategoryId, setReqCategoryId] = useState(categories[0]?.id ?? '');
  const [reqAssetId, setReqAssetId] = useState('');
  const [reqTitle, setReqTitle] = useState('');
  const [reqJustification, setReqJustification] = useState('');
  const [reqPriority, setReqPriority] = useState<TicketPriority>('medium');
  const [reqNeededBy, setReqNeededBy] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqTitle.trim() || !reqJustification.trim()) {
      setError('Please provide a title and justification.');
      return;
    }

    setSubmitting(true);
    setError(null);

    const supabase = createClient();
    const { data, error: insertError } = await supabase
      .from('requests')
      .insert({
        requester_id: userId,
        department_id: departmentId,
        category_id: reqCategoryId || null,
        asset_id: reqAssetId || null,
        request_type: reqType,
        title: reqTitle.trim(),
        justification: reqJustification.trim(),
        priority: reqPriority,
        needed_by: reqNeededBy || null,
        status: 'pending',
      })
      .select(
        'id, request_number, request_type, title, justification, priority, status, needed_by, review_notes, created_at, categories(name)'
      )
      .single();

    setSubmitting(false);

    if (insertError || !data) {
      setError(insertError?.message ?? 'Failed to submit request.');
      return;
    }

    const catRel = Array.isArray(data.categories)
      ? data.categories[0]
      : data.categories;

    onCreated({
      id: data.id,
      request_number: data.request_number,
      request_type: data.request_type as RequestType,
      title: data.title,
      justification: data.justification,
      priority: data.priority as TicketPriority,
      status: data.status as RequestStatus,
      needed_by: data.needed_by,
      review_notes: data.review_notes,
      created_at: data.created_at,
      category_name: catRel?.name ?? null,
    });

    setReqTitle('');
    setReqJustification('');
    setReqNeededBy('');
    setReqAssetId('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-3 py-2 text-xs font-medium text-[#B23A0E]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="req-type">Request Type</Label>
          <Select
            id="req-type"
            value={reqType}
            onChange={(e) => setReqType(e.target.value as RequestType)}
          >
            <option value="new_asset">New Equipment</option>
            <option value="replacement">Replacement</option>
            <option value="upgrade">Upgrade</option>
            <option value="transfer">Transfer</option>
            <option value="return">Return</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="req-category">Category</Label>
          <Select
            id="req-category"
            value={reqCategoryId}
            onChange={(e) => setReqCategoryId(e.target.value)}
          >
            <option value="">Any category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {assets.length > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor="req-asset">Related Asset (optional)</Label>
          <Select
            id="req-asset"
            value={reqAssetId}
            onChange={(e) => setReqAssetId(e.target.value)}
          >
            <option value="">None (new equipment)</option>
            {assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.asset_tag} · {a.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="req-title">Equipment / Request Title</Label>
        <Input
          id="req-title"
          placeholder="e.g. 16-inch MacBook Pro M3 or 27-inch 4K Monitor"
          value={reqTitle}
          onChange={(e) => setReqTitle(e.target.value)}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="req-just">Business Justification</Label>
        <Textarea
          id="req-just"
          rows={3}
          placeholder="Explain why this equipment is needed..."
          value={reqJustification}
          onChange={(e) => setReqJustification(e.target.value)}
          required
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="req-prio">Priority</Label>
          <Select
            id="req-prio"
            value={reqPriority}
            onChange={(e) => setReqPriority(e.target.value as TicketPriority)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="req-date">Needed By (optional)</Label>
          <Input
            id="req-date"
            type="date"
            value={reqNeededBy}
            onChange={(e) => setReqNeededBy(e.target.value)}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              Submitting...
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </form>
  );
}
