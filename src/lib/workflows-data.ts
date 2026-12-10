import { createClient } from '@/lib/supabase/client';

export type TicketStatus =
  | 'open'
  | 'in_progress'
  | 'waiting_parts'
  | 'resolved'
  | 'closed';

export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';

export type RequestType =
  | 'new_asset'
  | 'replacement'
  | 'upgrade'
  | 'transfer'
  | 'return';

export type RequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'fulfilled'
  | 'cancelled';

export const PROBLEM_TYPE_CHIPS = [
  'Hardware fault',
  'Battery / Power',
  'Screen / Display',
  'Keyboard / Trackpad',
  'Network / Wi-Fi',
  'Software / OS',
  'Physical damage',
  'Other',
] as const;

export const PRIORITY_STYLES: Record<
  TicketPriority,
  { label: string; className: string; dot: string }
> = {
  low: {
    label: 'Low',
    className: 'bg-[#EEF1F0] text-[#4A5B54]',
    dot: 'bg-[#8A9B94]',
  },
  medium: {
    label: 'Medium',
    className: 'bg-[#E0F1FF] text-[#1F5A94]',
    dot: 'bg-[#5AA9F5]',
  },
  high: {
    label: 'High',
    className: 'bg-[#FFF6DC] text-[#8A5A00]',
    dot: 'bg-[#F5C24B]',
  },
  critical: {
    label: 'Critical',
    className: 'bg-[#FFE9DE] text-[#B23A0E]',
    dot: 'bg-[#F2805A]',
  },
};

export const REQUEST_STATUS_STYLES: Record<
  RequestStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pending',
    className: 'bg-[#FFF6DC] text-[#8A5A00]',
  },
  approved: {
    label: 'Approved',
    className: 'bg-[#E3F6EE] text-[#087F5B]',
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-[#FFE9DE] text-[#B23A0E]',
  },
  fulfilled: {
    label: 'Fulfilled',
    className: 'bg-[#E0F1FF] text-[#1F5A94]',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-[#EEF1F0] text-[#4A5B54]',
  },
};

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  new_asset: 'New Equipment',
  replacement: 'Replacement',
  upgrade: 'Upgrade',
  transfer: 'Transfer',
  return: 'Return',
};

export async function uploadTicketPhoto(
  file: File,
  folderPrefix = 'tickets'
): Promise<string> {
  const supabase = createClient();
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)
    ? ext
    : 'jpg';
  const filePath = `${folderPrefix}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${safeExt}`;

  const { error: uploadError } = await supabase.storage
    .from('ticket-photos')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage.from('ticket-photos').getPublicUrl(filePath);
  return data.publicUrl;
}
