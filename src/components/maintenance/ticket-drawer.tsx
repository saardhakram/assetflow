'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  IndianRupee,
  Loader2,
  Save,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/types/database';
import type { UserRole } from '@/lib/auth';
import { formatDate, formatINR } from '@/lib/utils';
import { RelativeTime } from '@/components/ui/relative-time';
import {
  PRIORITY_STYLES,
  uploadTicketPhoto,
  type TicketPriority,
  type TicketStatus,
} from '@/lib/workflows-data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

export interface MaintenanceTicketItem {
  id: string;
  ticket_number: string;
  asset_id: string;
  asset_tag: string;
  asset_name: string;
  reported_by: string;
  reporter_name: string;
  assigned_to: string | null;
  assignee_name: string | null;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  issue_type: string | null;
  estimated_cost: number | null;
  actual_cost: number | null;
  vendor: string | null;
  resolution_notes: string | null;
  photo_url: string | null;
  opened_at: string;
  started_at: string | null;
  resolved_at: string | null;
  due_date: string | null;
}

export interface TechnicianOption {
  id: string;
  full_name: string;
  role: string;
}

interface TicketDrawerProps {
  ticket: MaintenanceTicketItem | null;
  open: boolean;
  onClose: () => void;
  technicians: TechnicianOption[];
  userRole: UserRole;
  userId: string;
  onUpdated: () => void;
}

export function TicketDrawer({
  ticket,
  open,
  onClose,
  technicians,
  userRole,
  userId,
  onUpdated,
}: TicketDrawerProps) {
  const [status, setStatus] = useState<TicketStatus>('open');
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [assignedTo, setAssignedTo] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [actualCost, setActualCost] = useState('');
  const [vendor, setVendor] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const canEdit =
    userRole === 'admin' ||
    userRole === 'manager' ||
    (userRole === 'technician' && ticket?.assigned_to === userId);

  const canClaimTicket =
    (userRole === 'technician' || userRole === 'admin' || userRole === 'manager') &&
    Boolean(ticket && !ticket.assigned_to && ticket.status === 'open');

  const canReassign = userRole === 'admin' || userRole === 'manager';

  const handleAssignToMe = async () => {
    if (!ticket || !canClaimTicket) return;
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from('maintenance_tickets')
      .update({ assigned_to: userId })
      .eq('id', ticket.id);
    setSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setAssignedTo(userId);
    setSavedNotice(true);
    onUpdated();
  };

  useEffect(() => {
    if (ticket) {
      setStatus(ticket.status);
      setPriority(ticket.priority);
      setAssignedTo(ticket.assigned_to ?? '');
      setResolutionNotes(ticket.resolution_notes ?? '');
      setEstimatedCost(
        ticket.estimated_cost !== null && ticket.estimated_cost !== undefined
          ? String(ticket.estimated_cost)
          : ''
      );
      setActualCost(
        ticket.actual_cost !== null && ticket.actual_cost !== undefined
          ? String(ticket.actual_cost)
          : ''
      );
      setVendor(ticket.vendor ?? '');
      setPhotoUrl(ticket.photo_url ?? null);
      setError(null);
      setSavedNotice(false);
    }
  }, [ticket]);

  if (!open || !ticket) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const publicUrl = await uploadTicketPhoto(file, `ticket-${ticket.id}`);
      setPhotoUrl(publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    setSaving(true);
    setError(null);
    setSavedNotice(false);

    const parsedEstimated =
      estimatedCost.trim() === '' ? null : Number(estimatedCost);
    const parsedActual = actualCost.trim() === '' ? null : Number(actualCost);

    if (
      (parsedEstimated !== null && (!Number.isFinite(parsedEstimated) || parsedEstimated < 0)) ||
      (parsedActual !== null && (!Number.isFinite(parsedActual) || parsedActual < 0))
    ) {
      setError('Costs must be valid non-negative numbers.');
      setSaving(false);
      return;
    }

    const supabase = createClient();
    const payload: Database['public']['Tables']['maintenance_tickets']['Update'] = {
      status,
      priority,
      resolution_notes: resolutionNotes.trim() || null,
      estimated_cost: parsedEstimated,
      actual_cost: parsedActual,
      vendor: vendor.trim() || null,
      photo_url: photoUrl,
    };

    if (canReassign) {
      payload.assigned_to = assignedTo || null;
    }

    const { error: updateError } = await supabase
      .from('maintenance_tickets')
      .update(payload)
      .eq('id', ticket.id);

    setSaving(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setSavedNotice(true);
    onUpdated();
  };

  const priorityConfig = PRIORITY_STYLES[ticket.priority] ?? PRIORITY_STYLES.medium;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#1C2B26]/35 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#E5ECE8] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5ECE8] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#F6F9F7] px-2 py-0.5 font-mono text-xs font-semibold text-[#1C2B26] border border-[#E5ECE8]">
                {ticket.ticket_number}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${priorityConfig.className}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${priorityConfig.dot}`} />
                {priorityConfig.label}
              </span>
              {ticket.issue_type && (
                <span className="rounded-full bg-[#E3F6EE] px-2.5 py-0.5 text-xs font-medium text-[#087F5B]">
                  {ticket.issue_type}
                </span>
              )}
            </div>
            <h2 className="mt-2 text-lg font-bold text-[#1C2B26] leading-snug">
              {ticket.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5F6F68]">
              <Link
                href={`/assets/${ticket.asset_id}`}
                className="inline-flex items-center gap-1 font-medium text-[#087F5B] hover:underline"
              >
                {ticket.asset_tag} · {ticket.asset_name}
                <ExternalLink className="h-3 w-3" />
              </Link>
              <RelativeTime date={ticket.opened_at} prefix="Reported " />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5F6F68] hover:bg-[#F6F9F7] hover:text-[#1C2B26]"
            aria-label="Close ticket drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {canClaimTicket && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#5AA9F5]/40 bg-[#E0F1FF]/60 px-3.5 py-2.5">
              <p className="text-xs font-medium text-[#1F5A94]">
                This open ticket is currently unassigned.
              </p>
              <Button
                type="button"
                size="sm"
                disabled={saving}
                onClick={() => void handleAssignToMe()}
                className="shrink-0"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Assign to me
              </Button>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#FFE9DE] bg-[#FFE9DE]/60 px-3.5 py-2.5 text-xs font-medium text-[#B23A0E]">
              {error}
            </div>
          )}

          {savedNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-[#E3F6EE] bg-[#E3F6EE] px-3.5 py-2.5 text-xs font-semibold text-[#087F5B]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Ticket updated successfully
            </div>
          )}

          {/* Description */}
          <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] p-3.5">
            <div className="flex items-center justify-between text-xs text-[#5F6F68]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B26]">
                <User className="h-3.5 w-3.5 text-[#087F5B]" />
                {ticket.reporter_name}
              </span>
              <span>Opened {formatDate(ticket.opened_at)}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-[#1C2B26]">
              {ticket.description}
            </p>
          </div>

          {/* Workflow Controls */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="drawer-status">Status</Label>
              <Select
                id="drawer-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TicketStatus)}
                disabled={!canEdit}
              >
                <option value="open">Open / Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="waiting_parts">Waiting for Parts</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drawer-priority">Priority</Label>
              <Select
                id="drawer-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                disabled={!canEdit}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="drawer-assignee">Assigned Technician</Label>
            <Select
              id="drawer-assignee"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              disabled={!canReassign}
            >
              <option value="">Unassigned (Open queue)</option>
              {technicians.map((tech) => (
                <option key={tech.id} value={tech.id}>
                  {tech.full_name} ({tech.role})
                </option>
              ))}
            </Select>
          </div>

          {/* Cost & Vendor */}
          <div className="space-y-3 rounded-xl border border-[#E5ECE8] p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5F6F68]">
              <IndianRupee className="h-3.5 w-3.5 text-[#087F5B]" />
              Repair Cost &amp; Vendor
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="drawer-est-cost">Estimated Cost (₹)</Label>
                <Input
                  id="drawer-est-cost"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 4500"
                  value={estimatedCost}
                  onChange={(e) => setEstimatedCost(e.target.value)}
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="drawer-act-cost">Actual Cost (₹)</Label>
                <Input
                  id="drawer-act-cost"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 4200"
                  value={actualCost}
                  onChange={(e) => setActualCost(e.target.value)}
                  disabled={!canEdit}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="drawer-vendor">Service Vendor</Label>
              <Input
                id="drawer-vendor"
                placeholder="e.g. AppleCare India / Dell ProSupport"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                disabled={!canEdit}
              />
            </div>
            {(ticket.estimated_cost !== null || ticket.actual_cost !== null) && (
              <p className="text-xs text-[#5F6F68]">
                Recorded: Est. {formatINR(ticket.estimated_cost ?? 0)} · Actual{' '}
                {formatINR(ticket.actual_cost ?? 0)}
              </p>
            )}
          </div>

          {/* Resolution Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="drawer-notes">Technician Notes &amp; Resolution</Label>
            <Textarea
              id="drawer-notes"
              rows={4}
              placeholder="Document diagnostics, parts replaced, or resolution summary..."
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              disabled={!canEdit}
            />
          </div>

          {/* Photo Attachment */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Ticket Photo</Label>
              {canEdit && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5ECE8] bg-[#F6F9F7] px-2.5 py-1 text-xs font-semibold text-[#1C2B26] hover:bg-[#E3F6EE] hover:text-[#087F5B]">
                  {uploadingPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  {photoUrl ? 'Replace photo' : 'Upload photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoUpload}
                    disabled={uploadingPhoto}
                  />
                </label>
              )}
            </div>

            {photoUrl ? (
              <div className="overflow-hidden rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoUrl}
                  alt={`Attachment for ${ticket.ticket_number}`}
                  className="max-h-56 w-full object-contain"
                />
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-[#E5ECE8] bg-[#F6F9F7]/60 px-3.5 py-4 text-xs text-[#5F6F68]">
                <Wrench className="h-4 w-4 shrink-0 text-[#5F6F68]" />
                No photo attached to this ticket yet.
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 border-t border-[#E5ECE8] pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            {canEdit && (
              <Button type="submit" disabled={saving || uploadingPhoto}>
                {saving ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-1.5 h-4 w-4" />
                    Save Ticket
                  </>
                )}
              </Button>
            )}
          </div>
        </form>
      </aside>
    </div>
  );
}
