import {
  Boxes,
  UserCheck,
  Wrench,
  AlertTriangle,
  IndianRupee,
} from 'lucide-react';
import { formatINRCompact } from '@/lib/utils';
import type { DashboardViewModel } from '@/lib/dashboard-data';

interface StatCardsProps {
  stats: DashboardViewModel['stats'];
}

export function StatCards({ stats }: StatCardsProps) {
  const inStockPct =
    stats.totalAssets > 0
      ? Math.round((stats.inStockCount / stats.totalAssets) * 100)
      : 0;
  const utilizationPct =
    stats.totalAssets > 0
      ? Math.round((stats.assignedCount / stats.totalAssets) * 100)
      : 0;

  const cards = [
    {
      label: 'Total Assets',
      value: stats.totalAssets.toLocaleString('en-IN'),
      subtext: `${stats.inStockCount} in stock · ${inStockPct}%`,
      bgClass: 'bg-[#E3F6EE]',
      borderClass: 'border-[#CFEAD9]',
      iconBgClass: 'bg-white/75 text-[#087F5B]',
      icon: Boxes,
    },
    {
      label: 'Assigned',
      value: stats.assignedCount.toLocaleString('en-IN'),
      subtext: `${utilizationPct}% fleet utilization`,
      bgClass: 'bg-[#E0F1FF]',
      borderClass: 'border-[#CCE3F7]',
      iconBgClass: 'bg-white/75 text-[#1F5A94]',
      icon: UserCheck,
    },
    {
      label: 'Under Maintenance',
      value: stats.underMaintenanceCount.toLocaleString('en-IN'),
      subtext: `${stats.openTicketsCount} open tickets`,
      bgClass: 'bg-[#FFF6DC]',
      borderClass: 'border-[#F3E5BE]',
      iconBgClass: 'bg-white/75 text-[#8A5A00]',
      icon: Wrench,
    },
    {
      label: 'Needs Attention',
      value: stats.needsAttentionCount.toLocaleString('en-IN'),
      subtext: `${stats.expiringWarrantyCount} warranties · ${stats.highRepairCount} high-repair`,
      bgClass: 'bg-[#FFE9DE]',
      borderClass: 'border-[#F5D3C2]',
      iconBgClass: 'bg-white/75 text-[#B23A0E]',
      icon: AlertTriangle,
    },
    {
      label: 'Portfolio Value',
      value: formatINRCompact(stats.totalCurrentValue),
      subtext: `Purchase cost ${formatINRCompact(stats.totalPurchaseCost)}`,
      bgClass: 'bg-white',
      borderClass: 'border-[#E5ECE8]',
      iconBgClass: 'bg-[#E3F6EE] text-[#087F5B]',
      icon: IndianRupee,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(190px,1fr))]">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`rounded-[18px] border px-5 py-[18px] ${card.bgClass} ${card.borderClass}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#5F6F68]">
                {card.label}
              </span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-xl ${card.iconBgClass}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="mt-2 text-[30px] font-bold leading-tight tracking-tight text-[#1C2B26]">
              {card.value}
            </div>
            <p className="mt-1 truncate text-[11px] font-medium text-[#5F6F68]">
              {card.subtext}
            </p>
          </div>
        );
      })}
    </div>
  );
}
