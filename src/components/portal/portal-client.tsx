'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Laptop,
  Loader2,
  Plus,
  QrCode,
  Wrench,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn, formatRelativeTime } from '@/lib/utils';
import {
  PRIORITY_STYLES,
  PROBLEM_TYPE_CHIPS,
  REQUEST_STATUS_STYLES,
  REQUEST_TYPE_LABELS,
  uploadTicketPhoto,
  type RequestStatus,
  type RequestType,
  type TicketPriority,
  type TicketStatus,
} from '@/lib/workflows-data';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { Select } from '@/components/ui/select';
import { StatusChip, type AssetChipStatus } from '@/components/ui/status-chip';
import { Textarea } from '@/components/ui/textarea';

export interface PortalAssetCard {
  id: string;
  asset_tag: string;
  name: string;
  category_name: string | null;
  serial_number: string | null;
  status: string;
  condition: string;
  warranty_expiry: string | null;
  allocation_id: string | null;
  assigned_at: string | null;
  acknowledged_at: string | null;
}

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

export interface PortalTicketItem {
  id: string;
  ticket_number: string;
  asset_id: string;
  asset_tag: string;
  asset_name: string;
  title: string;
  issue_type: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  resolution_notes: string | null;
  opened_at: string;
}

interface CategoryOption {
  id: string;
  name: string;
}

interface PortalClientProps {
  userId: string;
  departmentId: string | null;
  initialAssets: PortalAssetCard[];
  initialRequests: PortalRequestItem[];
  initialTickets: PortalTicketItem[];
  categories: CategoryOption[];
  initialSearch?: string;
}

export function PortalClient({
  userId,
  departmentId,
  initialAssets,
  initialRequests,
  initialTickets,
  categories,
  initialSearch = '',
}: PortalClientProps) {
  const [assets, setAssets] = useState<PortalAssetCard[]>(initialAssets);
  const [requests, setRequests] = useState<PortalRequestItem[]>(initialRequests);
  const [tickets, setTickets] = useState<PortalTicketItem[]>(initialTickets);
  const [ackLoadingId, setAckLoadingId] = useState<string | null>(null);
  const [cancelLoadingId, setCancelLoadingId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Request Equipment Modal
  const [reqOpen, setReqOpen] = useState(false);
  const [reqType, setReqType] = useState<RequestType>('new_asset');
  const [reqCategoryId, setReqCategoryId] = useState(categories[0]?.id ?? '');
  const [reqAssetId, setReqAssetId] = useState('');
  const [reqTitle, setReqTitle] = useState('');
  const [reqJustification, setReqJustification] = useState('');
  const [reqPriority, setReqPriority] = useState<TicketPriority>('medium');
  const [reqNeededBy, setReqNeededBy] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);

  // Report Issue Modal
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueAssetId, setIssueAssetId] = useState(initialAssets[0]?.id ?? '');
  const [issueType, setIssueType] = useState<string>(PROBLEM_TYPE_CHIPS[0]);
  const [issuePriority, setIssuePriority] = useState<TicketPriority>('medium');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [issuePhotoUrl, setIssuePhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingIssue, setSubmittingIssue] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);

  const filteredAssets = useMemo(() => {
    const q = initialSearch.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter(
      (a) =>
        a.asset_tag.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        (a.category_name ?? '').toLowerCase().includes(q)
    );
  }, [assets, initialSearch]);

  const unacknowledgedCount = useMemo(
    () => assets.filter((a) => a.allocation_id && !a.acknowledged_at).length,
    [assets]
  );

  const handleAcknowledge = async (asset: PortalAssetCard) => {
    if (!asset.allocation_id) return;
    setAckLoadingId(asset.allocation_id);
    setBannerError(null);
    setBannerSuccess(null);

    const nowIso = new Date().toISOString();
    const supabase = createClient();
    const { error } = await supabase
      .from('allocations')
      .update({ acknowledged_at: nowIso })
      .eq('id', asset.allocation_id);

    setAckLoadingId(null);

    if (error) {
      setBannerError(error.message);
      return;
    }

    setAssets((prev) =>
      prev.map((a) =>
        a.allocation_id === asset.allocation_id
          ? { ...a, acknowledged_at: nowIso }
          : a
      )
    );
    setBannerSuccess(`Receipt acknowledged for ${asset.asset_tag} (${asset.name}).`);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqTitle.trim() || !reqJustification.trim()) {
      setReqError('Please provide a title and justification.');
      return;
    }

    setSubmittingReq(true);
    setReqError(null);

    const supabase = createClient();
    const { data, error } = await supabase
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

    setSubmittingReq(false);

    if (error || !data) {
      setReqError(error?.message ?? 'Failed to submit request.');
      return;
    }

    const catRel = Array.isArray(data.categories)
      ? data.categories[0]
      : data.categories;

    setRequests((prev) => [
      {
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
      },
      ...prev,
    ]);

    setReqOpen(false);
    setReqTitle('');
    setReqJustification('');
    setReqNeededBy('');
    setBannerSuccess(`Equipment request ${data.request_number} submitted.`);
  };

  const handleCancelRequest = async (reqId: string) => {
    setCancelLoadingId(reqId);
    setBannerError(null);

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
  };

  const handleIssuePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setIssueError(null);
    try {
      const url = await uploadTicketPhoto(file, `portal-${userId}`);
      setIssuePhotoUrl(url);
    } catch (err) {
      setIssueError(
        err instanceof Error ? err.message : 'Failed to upload photo'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueAssetId || !issueDesc.trim()) {
      setIssueError('Please select an asset and describe the issue.');
      return;
    }

    setSubmittingIssue(true);
    setIssueError(null);

    const title = issueTitle.trim() || `${issueType} reported`;
    const supabase = createClient();
    const { data, error } = await supabase
      .from('maintenance_tickets')
      .insert({
        asset_id: issueAssetId,
        reported_by: userId,
        title,
        description: issueDesc.trim(),
        issue_type: issueType,
        priority: issuePriority,
        photo_url: issuePhotoUrl,
      })
      .select(
        'id, ticket_number, asset_id, title, issue_type, status, priority, resolution_notes, opened_at'
      )
      .single();

    setSubmittingIssue(false);

    if (error || !data) {
      setIssueError(error?.message ?? 'Failed to submit issue.');
      return;
    }

    const assetMeta = assets.find((a) => a.id === issueAssetId);
    setTickets((prev) => [
      {
        id: data.id,
        ticket_number: data.ticket_number,
        asset_id: data.asset_id,
        asset_tag: assetMeta?.asset_tag ?? 'AST',
        asset_name: assetMeta?.name ?? 'Asset',
        title: data.title,
        issue_type: data.issue_type,
        status: data.status as TicketStatus,
        priority: data.priority as TicketPriority,
        resolution_notes: data.resolution_notes,
        opened_at: data.opened_at,
      },
      ...prev,
    ]);

    setIssueOpen(false);
    setIssueTitle('');
    setIssueDesc('');
    setIssuePhotoUrl(null);
    setBannerSuccess(`Maintenance ticket ${data.ticket_number} created.`);
  };

  const openReportForAsset = (assetId: string) => {
    setIssueAssetId(assetId);
    setIssueError(null);
    setIssueOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">
            My Asset Portal
          </h1>
          <p className="mt-0.5 text-sm text-[#5F6F68]">
            Acknowledge assigned hardware, request equipment, or report an issue
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/scan"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E5ECE8] bg-white px-3.5 text-sm font-semibold text-[#1C2B26] hover:bg-[#F6F9F7]"
          >
            <QrCode className="h-4 w-4 text-[#087F5B]" />
            Scan QR
          </Link>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setIssueError(null);
              setIssueOpen(true);
            }}
          >
            <AlertTriangle className="mr-1.5 h-4 w-4 text-[#B23A0E]" />
            Report Issue
          </Button>
          <Button
            type="button"
            onClick={() => {
              setReqError(null);
              setReqOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Request Equipment
          </Button>
        </div>
      </div>

      {/* Feedback Banners */}
      {bannerError && (
        <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-4 py-3 text-sm font-medium text-[#B23A0E]">
          {bannerError}
        </div>
      )}
      {bannerSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-[#E3F6EE] bg-[#E3F6EE] px-4 py-3 text-sm font-semibold text-[#087F5B]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {bannerSuccess}
        </div>
      )}

      {/* Pending Acknowledgement Callout */}
      {unacknowledgedCount > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-[#FFF6DC] bg-[#FFF6DC]/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-sm font-medium text-[#8A5A00]">
            <Laptop className="h-4 w-4 shrink-0" />
            <span>
              You have <strong>{unacknowledgedCount}</strong> assigned{' '}
              {unacknowledgedCount === 1 ? 'asset' : 'assets'} waiting for receipt
              acknowledgement.
            </span>
          </div>
        </div>
      )}

      {/* My Assets Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1C2B26]">
            My Assigned Assets ({filteredAssets.length})
          </h2>
        </div>

        {filteredAssets.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-[#5F6F68]">
              No hardware is currently assigned to your account.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredAssets.map((asset) => {
              const needsAck = Boolean(asset.allocation_id && !asset.acknowledged_at);
              const isAcking = ackLoadingId === asset.allocation_id;

              return (
                <Card
                  key={asset.id}
                  className={cn(
                    'flex flex-col justify-between transition-colors',
                    needsAck && 'border-[#34C79A] ring-1 ring-[#34C79A]/30'
                  )}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-semibold text-[#087F5B]">
                          {asset.asset_tag}
                        </span>
                        <CardTitle className="mt-0.5 truncate text-base">
                          {asset.name}
                        </CardTitle>
                        <CardDescription className="truncate">
                          {asset.category_name ?? 'Hardware'}
                          {asset.serial_number ? ` · SN ${asset.serial_number}` : ''}
                        </CardDescription>
                      </div>
                      <StatusChip
                        status={(asset.status || 'assigned') as AssetChipStatus}
                      />
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F6F9F7] px-3 py-2 text-xs text-[#5F6F68]">
                      <span>Condition: {asset.condition}</span>
                      <span>
                        {asset.warranty_expiry
                          ? `Warranty: ${asset.warranty_expiry}`
                          : 'No warranty date'}
                      </span>
                    </div>

                    {asset.acknowledged_at ? (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#087F5B]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        Receipt acknowledged{' '}
                        {new Date(asset.acknowledged_at).toLocaleDateString('en-IN')}
                      </div>
                    ) : asset.allocation_id ? (
                      <Button
                        type="button"
                        size="sm"
                        className="w-full"
                        disabled={isAcking}
                        onClick={() => void handleAcknowledge(asset)}
                      >
                        {isAcking ? (
                          <>
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            Acknowledging...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                            Acknowledge Receipt
                          </>
                        )}
                      </Button>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 border-t border-[#E5ECE8] pt-2.5">
                      <Link
                        href={`/assets/${asset.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline"
                      >
                        View details
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => openReportForAsset(asset.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#B23A0E] hover:bg-[#FFE9DE]"
                      >
                        <Wrench className="h-3 w-3" />
                        Report issue
                      </button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Requests & Tickets Lists */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* My Equipment Requests */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardList className="h-4 w-4 text-[#087F5B]" />
                My Requests ({requests.length})
              </CardTitle>
              <CardDescription>
                New equipment, upgrades, and replacements
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setReqOpen(true)}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              New
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {requests.length === 0 ? (
              <p className="py-4 text-center text-sm text-[#5F6F68]">
                You haven&apos;t submitted any equipment requests yet.
              </p>
            ) : (
              requests.map((req) => {
                const st =
                  REQUEST_STATUS_STYLES[req.status] ??
                  REQUEST_STATUS_STYLES.pending;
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
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1C2B26] border border-[#E5ECE8]">
                            {REQUEST_TYPE_LABELS[req.request_type] ?? req.request_type}
                          </span>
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
                      <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-xs text-[#1C2B26] border border-[#E5ECE8]">
                        <span className="font-semibold">Manager note:</span>{' '}
                        {req.review_notes}
                      </p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#5F6F68]">
                      <span>Submitted {formatRelativeTime(req.created_at)}</span>
                      {req.status === 'pending' && (
                        <button
                          type="button"
                          disabled={cancelLoadingId === req.id}
                          onClick={() => void handleCancelRequest(req.id)}
                          className="inline-flex items-center gap-1 font-semibold text-[#B23A0E] hover:underline disabled:opacity-50"
                        >
                          <XCircle className="h-3 w-3" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* My Maintenance Tickets */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wrench className="h-4 w-4 text-[#8A5A00]" />
                My Reported Tickets ({tickets.length})
              </CardTitle>
              <CardDescription>
                Issues you&apos;ve reported or affecting your hardware
              </CardDescription>
            </div>
            <Link
              href="/maintenance"
              className="text-xs font-semibold text-[#087F5B] hover:underline"
            >
              View board
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {tickets.length === 0 ? (
              <p className="py-4 text-center text-sm text-[#5F6F68]">
                No maintenance tickets reported.
              </p>
            ) : (
              tickets.map((t) => {
                const prio =
                  PRIORITY_STYLES[t.priority] ?? PRIORITY_STYLES.medium;
                const isResolved =
                  t.status === 'resolved' || t.status === 'closed';
                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/70 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-[#5F6F68]">
                            {t.ticket_number}
                          </span>
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                              prio.className
                            )}
                          >
                            {prio.label}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-[#1C2B26]">
                          {t.title}
                        </p>
                        <p className="text-xs text-[#5F6F68]">
                          {t.asset_tag} · {t.asset_name}
                        </p>
                      </div>
                      <StatusChip
                        status={isResolved ? 'available' : 'under_maintenance'}
                        label={t.status.replace('_', ' ')}
                      />
                    </div>

                    {t.resolution_notes && (
                      <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-xs text-[#1C2B26] border border-[#E5ECE8]">
                        <span className="font-semibold">Technician note:</span>{' '}
                        {t.resolution_notes}
                      </p>
                    )}

                    <div className="mt-2 text-[11px] text-[#5F6F68]">
                      Opened {formatRelativeTime(t.opened_at)}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Request Equipment Modal */}
      <Dialog open={reqOpen} onOpenChange={setReqOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Equipment</DialogTitle>
            <DialogDescription>
              Submit a request for new hardware, an upgrade, or a replacement.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitRequest} className="space-y-4">
            {reqError && (
              <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-3 py-2 text-xs font-medium text-[#B23A0E]">
                {reqError}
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
                  onChange={(e) =>
                    setReqPriority(e.target.value as TicketPriority)
                  }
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

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReqOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submittingReq}>
                {submittingReq ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  'Submit Request'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Report Issue Modal */}
      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Hardware Issue</DialogTitle>
            <DialogDescription>
              Create a maintenance ticket for your assigned asset.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitIssue} className="space-y-4">
            {issueError && (
              <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-3 py-2 text-xs font-medium text-[#B23A0E]">
                {issueError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="issue-asset">Asset</Label>
              <Select
                id="issue-asset"
                value={issueAssetId}
                onChange={(e) => setIssueAssetId(e.target.value)}
                required
              >
                <option value="">Select an asset...</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.asset_tag} · {a.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Problem Type</Label>
              <div className="flex flex-wrap gap-1.5">
                {PROBLEM_TYPE_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setIssueType(chip)}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                      issueType === chip
                        ? 'bg-[#087F5B] text-white'
                        : 'border border-[#E5ECE8] bg-[#F6F9F7] text-[#5F6F68] hover:text-[#1C2B26]'
                    )}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="issue-title">Short Summary</Label>
                <Input
                  id="issue-title"
                  placeholder="e.g. Flickering display"
                  value={issueTitle}
                  onChange={(e) => setIssueTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="issue-prio">Urgency</Label>
                <Select
                  id="issue-prio"
                  value={issuePriority}
                  onChange={(e) =>
                    setIssuePriority(e.target.value as TicketPriority)
                  }
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="issue-desc">Description</Label>
              <Textarea
                id="issue-desc"
                rows={3}
                placeholder="Describe the issue in detail..."
                value={issueDesc}
                onChange={(e) => setIssueDesc(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Photo (optional)</Label>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3 py-2 text-xs font-semibold text-[#1C2B26] hover:bg-[#E3F6EE] hover:text-[#087F5B]">
                  {uploadingPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  {issuePhotoUrl ? 'Change photo' : 'Upload photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleIssuePhotoUpload}
                    disabled={uploadingPhoto}
                  />
                </label>
                {issuePhotoUrl && (
                  <span className="text-xs font-medium text-[#087F5B]">
                    Photo ready
                  </span>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIssueOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submittingIssue || uploadingPhoto || assets.length === 0}
              >
                {submittingIssue ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  'Submit Issue'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
