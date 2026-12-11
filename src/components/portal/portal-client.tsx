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
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn, formatDate } from '@/lib/utils';
import { resolveAssetImageUrl } from '@/lib/asset-images';
import { RelativeTime } from '@/components/ui/relative-time';
import {
  PRIORITY_STYLES,
  PROBLEM_TYPE_CHIPS,
  uploadTicketPhoto,
  type TicketPriority,
  type TicketStatus,
} from '@/lib/workflows-data';
import {
  NewRequestForm,
  RequestList,
  type PortalRequestItem,
} from '@/components/portal/request-components';

export type { PortalRequestItem };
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
import { RiskBadge } from '@/components/ui/risk-badge';
import { Textarea } from '@/components/ui/textarea';

export interface PortalAssetCard {
  id: string;
  asset_tag: string;
  name: string;
  category_name: string | null;
  image_url: string | null;
  serial_number: string | null;
  status: string;
  condition: string;
  warranty_expiry: string | null;
  allocation_id: string | null;
  assigned_at: string | null;
  acknowledged_at: string | null;
  risk_percent: number | null;
  risk_level: string | null;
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
              const cardImageUrl = resolveAssetImageUrl(
                asset.image_url,
                asset.category_name
              );

              return (
                <Card
                  key={asset.id}
                  className={cn(
                    'flex flex-col justify-between overflow-hidden transition-colors',
                    needsAck && 'border-[#34C79A] ring-1 ring-[#34C79A]/30'
                  )}
                >
                  {cardImageUrl && (
                    <div className="h-32 w-full overflow-hidden border-b border-[#E5ECE8] bg-[#F6F9F7]">
                      <img
                        src={cardImageUrl}
                        alt={asset.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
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
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <StatusChip
                          status={(asset.status || 'assigned') as AssetChipStatus}
                        />
                        {asset.risk_percent !== null && (
                          <RiskBadge
                            level={asset.risk_level}
                            percent={asset.risk_percent}
                            showPercent
                            size="sm"
                          />
                        )}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F6F9F7] px-3 py-2 text-xs text-[#5F6F68]">
                      <span>Condition: {asset.condition}</span>
                      <span>
                        {asset.warranty_expiry
                          ? `Warranty: ${formatDate(asset.warranty_expiry)}`
                          : 'No warranty date'}
                      </span>
                    </div>

                    {asset.acknowledged_at ? (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#087F5B]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        Receipt acknowledged {formatDate(asset.acknowledged_at)}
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
          <CardContent>
            <RequestList
              requests={requests}
              cancelLoadingId={cancelLoadingId}
              onCancelRequest={(reqId) => void handleCancelRequest(reqId)}
            />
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
                      <RelativeTime date={t.opened_at} prefix="Opened " />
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

          <NewRequestForm
            userId={userId}
            departmentId={departmentId}
            categories={categories}
            assets={assets}
            onCreated={(created) => {
              setRequests((prev) => [created, ...prev]);
              setReqOpen(false);
              setBannerSuccess(
                `Equipment request ${created.request_number} submitted.`
              );
            }}
            onCancel={() => setReqOpen(false)}
          />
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
