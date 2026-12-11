import { cn } from '@/lib/utils';

export type RiskLevel = 'low' | 'medium' | 'high';

export function normalizeRiskLevel(level: string | null | undefined): RiskLevel {
  if (level === 'high' || level === 'medium' || level === 'low') {
    return level;
  }
  return 'low';
}

const RISK_STYLE_MAP: Record<
  RiskLevel,
  { label: string; className: string; dotClass: string }
> = {
  low: {
    label: 'Low',
    className: 'bg-[#E3F6EE] text-[#087F5B]',
    dotClass: 'bg-[#087F5B]',
  },
  medium: {
    label: 'Medium',
    className: 'bg-[#FFF6DC] text-[#8A5A00]',
    dotClass: 'bg-[#8A5A00]',
  },
  high: {
    label: 'High',
    className: 'bg-[#FFE9DE] text-[#B23A0E]',
    dotClass: 'bg-[#F2805A]',
  },
};

export interface AssetRiskSummary {
  asset_id: string;
  asset_tag: string;
  name: string;
  category_code: string;
  department_id: string | null;
  current_assignee_id: string | null;
  risk_percent: number;
  risk_level: RiskLevel;
  top_reasons: string[];
}

interface RiskBadgeProps {
  level: string | null | undefined;
  percent?: number | null;
  showPercent?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function RiskBadge({
  level,
  percent,
  showPercent = false,
  size = 'md',
  className,
}: RiskBadgeProps) {
  const normalized = normalizeRiskLevel(level);
  const config = RISK_STYLE_MAP[normalized];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs',
        config.className,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', config.dotClass)} />
      {showPercent && percent !== null && percent !== undefined
        ? `${percent}% ${config.label}`
        : `${config.label} risk`}
    </span>
  );
}
