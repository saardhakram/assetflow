import { cn } from '@/lib/utils';

export type AssetChipStatus =
  | 'available'
  | 'assigned'
  | 'under_maintenance'
  | 'retired'
  | 'disposed'
  | 'lost'
  | 'overdue';

const STATUS_STYLE_MAP: Record<
  AssetChipStatus,
  { label: string; className: string }
> = {
  available: {
    label: 'In stock',
    className: 'bg-[#E3F6EE] text-[#087F5B]',
  },
  assigned: {
    label: 'Assigned',
    className: 'bg-[#E0F1FF] text-[#1F5A94]',
  },
  under_maintenance: {
    label: 'Under maintenance',
    className: 'bg-[#FFF1D6] text-[#8A5A00]',
  },
  retired: {
    label: 'Retired',
    className: 'bg-[#EEF1F0] text-[#4A5B54]',
  },
  disposed: {
    label: 'Disposed',
    className: 'bg-[#EEF1F0] text-[#4A5B54]',
  },
  lost: {
    label: 'Lost',
    className: 'bg-[#FFE9DE] text-[#B23A0E]',
  },
  overdue: {
    label: 'Overdue',
    className: 'bg-[#FFE9DE] text-[#B23A0E]',
  },
};

interface StatusChipProps {
  status: AssetChipStatus;
  label?: string;
  className?: string;
}

export function StatusChip({ status, label, className }: StatusChipProps) {
  const config = STATUS_STYLE_MAP[status] ?? STATUS_STYLE_MAP.available;
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
        config.className,
        className
      )}
    >
      {label ?? config.label}
    </span>
  );
}
