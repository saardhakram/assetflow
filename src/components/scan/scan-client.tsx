'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  History,
  Loader2,
  MapPin,
  QrCode,
  RotateCcw,
  Search,
  Square,
  User,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/auth';
import type { EmployeeOption } from '@/lib/assets-data';
import { cn } from '@/lib/utils';
import { resolveAssetImageUrl } from '@/lib/asset-images';
import { RelativeTime } from '@/components/ui/relative-time';
import {
  PROBLEM_TYPE_CHIPS,
  uploadTicketPhoto,
  type TicketPriority,
} from '@/lib/workflows-data';
import {
  CheckInAssetModal,
  TransferAssetModal,
  type ModalAssetSummary,
} from '@/components/assets/allocation-modals';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { StatusChip, type AssetChipStatus } from '@/components/ui/status-chip';
import { Textarea } from '@/components/ui/textarea';

interface ScannedHistoryItem {
  id: string;
  kind: 'allocation' | 'ticket';
  title: string;
  subtitle: string;
  timestamp: string;
  status: string;
}

interface ScannedAsset {
  id: string;
  asset_tag: string;
  name: string;
  serial_number: string | null;
  manufacturer: string | null;
  model: string | null;
  status: string;
  condition: string;
  department_id: string | null;
  current_assignee_id: string | null;
  image_url: string | null;
  warranty_expiry: string | null;
  qr_code: string | null;
  category_name: string | null;
  department_name: string | null;
  location_name: string | null;
  assignee_name: string | null;
  history: ScannedHistoryItem[];
}

interface ScanClientProps {
  userId: string;
  userRole: UserRole;
  userDepartmentId: string | null;
  employees: EmployeeOption[];
  initialTag?: string;
}

export function ScanClient({
  userId,
  userRole,
  userDepartmentId,
  employees,
  initialTag = '',
}: ScanClientProps) {
  const [manualTag, setManualTag] = useState(initialTag);
  const [scannerActive, setScannerActive] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [cameraBlockedReason, setCameraBlockedReason] = useState<string | null>(
    null
  );
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [asset, setAsset] = useState<ScannedAsset | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // Return / Transfer Modals
  const [returnOpen, setReturnOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  // Report a problem state
  const [problemType, setProblemType] = useState<string>(PROBLEM_TYPE_CHIPS[0]);
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [createdTicketNumber, setCreatedTicketNumber] = useState<string | null>(
    null
  );

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const readerElementId = 'assetflow-qr-reader';

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setScannerActive(false);
  }, []);

  const lookupTag = useCallback(async (tag: string) => {
    const cleaned = tag.trim();
    if (!cleaned) return;

    setLookupLoading(true);
    setLookupError(null);
    setCreatedTicketNumber(null);

    const supabase = createClient();
    const { data, error } = await supabase.rpc('lookup_asset_by_tag', {
      p_tag: cleaned,
    });

    setLookupLoading(false);

    if (error) {
      setLookupError(error.message);
      setAsset(null);
      return;
    }

    if (!data) {
      setLookupError(`No asset found matching "${cleaned}".`);
      setAsset(null);
      return;
    }

    setAsset(data as unknown as ScannedAsset);
    setShowHistory(false);
  }, []);

  useEffect(() => {
    if (initialTag.trim()) {
      void lookupTag(initialTag);
    }
  }, [initialTag, lookupTag]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isLocalhost =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      if (!window.isSecureContext && !isLocalhost) {
        setCameraBlockedReason(
          'Live camera scanning requires HTTPS (or localhost). Enter the asset tag manually above, or scan the QR label with your phone’s native camera app.'
        );
      } else if (!navigator.mediaDevices?.getUserMedia) {
        setCameraBlockedReason(
          'Camera access is unavailable in this browser. Enter the asset tag manually above to look up the asset.'
        );
      }
    }
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setScannerError(null);
    setLookupError(null);

    if (
      typeof window !== 'undefined' &&
      !window.isSecureContext &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      setScannerError(
        'Camera access is blocked over HTTP. Use HTTPS or enter the asset tag manually above.'
      );
      return;
    }

    try {
      await stopCamera();
      const html5Qr = new Html5Qrcode(readerElementId);
      scannerRef.current = html5Qr;
      setScannerActive(true);

      await html5Qr.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1.0,
        },
        (decodedText) => {
          setManualTag(decodedText);
          void stopCamera();
          void lookupTag(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch (err) {
      setScannerActive(false);
      const rawMessage = err instanceof Error ? err.message : '';
      const isDenied =
        /permission|denied|notallowed|notfound|secure/i.test(rawMessage);
      setScannerError(
        isDenied
          ? 'Camera permission was blocked or requires HTTPS. Please enter the asset tag manually above.'
          : rawMessage ||
              'Unable to access camera. Please enter the asset tag manually above.'
      );
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupTag(manualTag);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !asset) return;
    setUploadingPhoto(true);
    setTicketError(null);
    try {
      const url = await uploadTicketPhoto(file, `scan-${asset.asset_tag}`);
      setPhotoUrl(url);
    } catch (err) {
      setTicketError(
        err instanceof Error ? err.message : 'Failed to upload photo'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleReportProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset) return;
    if (!description.trim()) {
      setTicketError('Please describe the problem.');
      return;
    }

    setSubmittingTicket(true);
    setTicketError(null);
    setCreatedTicketNumber(null);

    const supabase = createClient();
    const { data, error } = await supabase
      .from('maintenance_tickets')
      .insert({
        asset_id: asset.id,
        reported_by: userId,
        title: `${problemType} — ${asset.asset_tag}`,
        description: description.trim(),
        issue_type: problemType,
        priority,
        photo_url: photoUrl,
      })
      .select('ticket_number')
      .single();

    setSubmittingTicket(false);

    if (error) {
      setTicketError(error.message);
      return;
    }

    setCreatedTicketNumber(data?.ticket_number ?? 'Created');
    setDescription('');
    setPhotoUrl(null);
    void lookupTag(asset.asset_tag);
  };

  const canManageCustody = userRole === 'admin' || userRole === 'manager';

  const modalAsset: ModalAssetSummary | null = asset
    ? {
        id: asset.id,
        asset_tag: asset.asset_tag,
        name: asset.name,
        condition: asset.condition,
        department_id: asset.department_id,
        current_assignee_id: asset.current_assignee_id,
        assignee_name: asset.assignee_name,
      }
    : null;

  return (
    <div className="mx-auto max-w-lg space-y-5 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#1C2B26] sm:text-2xl">
            QR Asset Scanner
          </h1>
          <p className="mt-0.5 text-xs text-[#5F6F68] sm:text-sm">
            Scan an asset tag to view custody, history, or report a problem
          </p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
          <QrCode className="h-5 w-5" />
        </span>
      </div>

      {/* Camera Scanner + Manual Lookup */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Scan Tag or Enter ID</CardTitle>
          <CardDescription>
            Point your camera at the AssetFlow QR label or type an asset tag
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Manual Tag Entry (Always visible fallback) */}
          <form onSubmit={handleManualSubmit} className="space-y-1.5">
            <Label htmlFor="manual-tag-input">Asset Tag or QR Value</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6F68]" />
                <Input
                  id="manual-tag-input"
                  value={manualTag}
                  onChange={(e) => setManualTag(e.target.value)}
                  placeholder="e.g. AST-0001"
                  className="pl-9"
                />
              </div>
              <Button type="submit" disabled={lookupLoading || !manualTag.trim()}>
                {lookupLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  'Lookup'
                )}
              </Button>
            </div>
          </form>

          {lookupError && (
            <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-3 py-2 text-xs font-medium text-[#B23A0E]">
              {lookupError}
            </div>
          )}

          {cameraBlockedReason && !scannerError && (
            <div className="rounded-xl border border-[#FFF6DC] bg-[#FFF6DC]/80 px-3.5 py-2.5 text-xs font-medium text-[#8A5A00]">
              {cameraBlockedReason}
            </div>
          )}

          {scannerError && (
            <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-3.5 py-2.5 text-xs font-medium text-[#B23A0E]">
              {scannerError}
            </div>
          )}

          {/* Viewfinder */}
          <div className="overflow-hidden rounded-2xl border border-[#E5ECE8] bg-[#1C2B26]/5">
            <div
              id={readerElementId}
              className={cn(
                'w-full',
                scannerActive ? 'min-h-[260px]' : 'hidden'
              )}
            />
            {!scannerActive && (
              <div className="flex flex-col items-center justify-center gap-3 px-4 py-6 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E3F6EE] text-[#087F5B]">
                  <Camera className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#1C2B26]">
                    {cameraBlockedReason ? 'Camera unavailable on HTTP' : 'Camera ready'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5F6F68]">
                    {cameraBlockedReason
                      ? 'Use the manual tag lookup above'
                      : 'Tap below to start QR scanning'}
                  </p>
                </div>
                <Button
                  type="button"
                  variant={cameraBlockedReason ? 'outline' : 'default'}
                  onClick={() => void startCamera()}
                >
                  <QrCode className="mr-1.5 h-4 w-4" />
                  Start Camera Scan
                </Button>
              </div>
            )}
          </div>

          {scannerActive && (
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => void stopCamera()}
            >
              <Square className="mr-1.5 h-4 w-4" />
              Stop Camera
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Mobile Asset Card */}
      {asset && (
        <>
          <Card className="border-[#34C79A]/60">
            <CardHeader className="pb-3">
              {(() => {
                const scanImg = resolveAssetImageUrl(
                  asset.image_url,
                  asset.category_name
                );
                return scanImg ? (
                  <div className="mb-3 h-36 w-full overflow-hidden rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]">
                    <img
                      src={scanImg}
                      alt={asset.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null;
              })()}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono text-xs font-bold text-[#087F5B]">
                    {asset.asset_tag}
                  </span>
                  <CardTitle className="mt-0.5 text-lg leading-snug">
                    {asset.name}
                  </CardTitle>
                  <CardDescription>
                    {[asset.category_name, asset.manufacturer, asset.model]
                      .filter(Boolean)
                      .join(' · ')}
                  </CardDescription>
                </div>
                <StatusChip
                  status={(asset.status || 'available') as AssetChipStatus}
                />
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#F6F9F7] p-3 text-xs">
                <div>
                  <span className="text-[#5F6F68]">Assigned To</span>
                  <p className="mt-0.5 flex items-center gap-1 font-semibold text-[#1C2B26]">
                    <User className="h-3 w-3 shrink-0 text-[#087F5B]" />
                    <span className="truncate">
                      {asset.assignee_name ?? 'In Stock'}
                    </span>
                  </p>
                </div>
                <div>
                  <span className="text-[#5F6F68]">Location</span>
                  <p className="mt-0.5 flex items-center gap-1 font-semibold text-[#1C2B26]">
                    <MapPin className="h-3 w-3 shrink-0 text-[#087F5B]" />
                    <span className="truncate">
                      {asset.location_name ?? asset.department_name ?? 'HQ'}
                    </span>
                  </p>
                </div>
                <div>
                  <span className="text-[#5F6F68]">Condition</span>
                  <p className="mt-0.5 font-semibold capitalize text-[#1C2B26]">
                    {asset.condition}
                  </p>
                </div>
                <div>
                  <span className="text-[#5F6F68]">Serial Number</span>
                  <p className="mt-0.5 truncate font-mono font-semibold text-[#1C2B26]">
                    {asset.serial_number ?? '—'}
                  </p>
                </div>
              </div>

              {/* Action Buttons: Return / Transfer / History */}
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 px-2 text-xs"
                  disabled={!canManageCustody || asset.status !== 'assigned'}
                  onClick={() => setReturnOpen(true)}
                  title={
                    !canManageCustody
                      ? 'Only managers/admins can check in assets'
                      : asset.status !== 'assigned'
                        ? 'Asset must be assigned to return'
                        : 'Return asset'
                  }
                >
                  <RotateCcw className="mr-1 h-3.5 w-3.5" />
                  Return
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 px-2 text-xs"
                  disabled={!canManageCustody || asset.status !== 'assigned'}
                  onClick={() => setTransferOpen(true)}
                  title={
                    !canManageCustody
                      ? 'Only managers/admins can transfer assets'
                      : asset.status !== 'assigned'
                        ? 'Asset must be assigned to transfer'
                        : 'Transfer asset'
                  }
                >
                  <ArrowLeftRight className="mr-1 h-3.5 w-3.5" />
                  Transfer
                </Button>
                <Button
                  type="button"
                  variant={showHistory ? 'default' : 'outline'}
                  className="h-11 px-2 text-xs"
                  onClick={() => setShowHistory((v) => !v)}
                >
                  <History className="mr-1 h-3.5 w-3.5" />
                  History
                </Button>
              </div>

              {!canManageCustody && (
                <p className="text-[11px] text-[#5F6F68]">
                  Return &amp; Transfer actions are enabled for managers and
                  admins. Use the form below to report an issue.
                </p>
              )}

              {/* History Panel */}
              {showHistory && (
                <div className="space-y-2 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/70 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#1C2B26]">
                      Recent Custody &amp; Service History
                    </p>
                    <Link
                      href={`/assets/${asset.id}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#087F5B] hover:underline"
                    >
                      Full record
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  {asset.history.length === 0 ? (
                    <p className="text-xs text-[#5F6F68]">
                      No history recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {asset.history.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-2 rounded-lg bg-white px-2.5 py-2 text-xs border border-[#E5ECE8]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#1C2B26]">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-[#5F6F68]">
                              {item.subtitle}
                            </p>
                          </div>
                          <span className="shrink-0 text-[10px] text-[#5F6F68]">
                            <RelativeTime date={item.timestamp} />
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Report a Problem Form */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-[#B23A0E]" />
                Report a Problem
              </CardTitle>
              <CardDescription>
                Creates a maintenance ticket for {asset.asset_tag}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleReportProblem} className="space-y-4">
                {ticketError && (
                  <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/70 px-3 py-2 text-xs font-medium text-[#B23A0E]">
                    {ticketError}
                  </div>
                )}

                {createdTicketNumber && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E3F6EE] bg-[#E3F6EE] px-3.5 py-2.5 text-xs font-semibold text-[#087F5B]">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      Ticket {createdTicketNumber} created!
                    </span>
                    <Link href="/maintenance" className="underline">
                      View board
                    </Link>
                  </div>
                )}

                {/* Problem Type Chips */}
                <div className="space-y-2">
                  <Label>Problem Type</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {PROBLEM_TYPE_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setProblemType(chip)}
                        className={cn(
                          'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                          problemType === chip
                            ? 'bg-[#087F5B] text-white'
                            : 'border border-[#E5ECE8] bg-[#F6F9F7] text-[#5F6F68] hover:text-[#1C2B26]'
                        )}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="scan-priority">Urgency</Label>
                  <Select
                    id="scan-priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as TicketPriority)
                    }
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="scan-description">Description</Label>
                  <Textarea
                    id="scan-description"
                    rows={3}
                    placeholder="What went wrong? Include symptoms or error codes..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                  />
                </div>

                {/* Photo Upload */}
                <div className="space-y-2">
                  <Label>Photo (optional)</Label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3.5 text-xs font-semibold text-[#1C2B26] hover:bg-[#E3F6EE] hover:text-[#087F5B]">
                      {uploadingPhoto ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Camera className="h-4 w-4" />
                      )}
                      {photoUrl ? 'Replace photo' : 'Take / Upload photo'}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={handlePhotoUpload}
                        disabled={uploadingPhoto}
                      />
                    </label>
                    {photoUrl && (
                      <span className="text-xs font-semibold text-[#087F5B]">
                        Photo attached
                      </span>
                    )}
                  </div>
                  {photoUrl && (
                    <div className="overflow-hidden rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoUrl}
                        alt="Problem attachment"
                        className="max-h-44 w-full object-contain"
                      />
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={submittingTicket || uploadingPhoto}
                >
                  {submittingTicket ? (
                    <>
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      Submitting Ticket...
                    </>
                  ) : (
                    <>
                      <Wrench className="mr-1.5 h-4 w-4" />
                      Submit Problem Report
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </>
      )}

      {/* Custody Modals for Managers/Admins */}
      <CheckInAssetModal
        open={returnOpen}
        onOpenChange={setReturnOpen}
        asset={modalAsset}
        onSuccess={() => {
          if (asset) void lookupTag(asset.asset_tag);
        }}
      />
      <TransferAssetModal
        open={transferOpen}
        onOpenChange={setTransferOpen}
        asset={modalAsset}
        employees={employees}
        userRole={userRole}
        userDepartmentId={userDepartmentId}
        onSuccess={() => {
          if (asset) void lookupTag(asset.asset_tag);
        }}
      />
    </div>
  );
}
