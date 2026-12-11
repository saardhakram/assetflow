import Link from 'next/link';
import { Activity, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { RiskBadge } from '@/components/ui/risk-badge';

export interface AtRiskAssetItem {
  assetId: string;
  assetTag: string;
  name: string;
  holderName: string | null;
  riskPercent: number;
  riskLevel: string;
  firstReason: string | null;
}

interface AtRiskAssetsCardProps {
  items: AtRiskAssetItem[];
}

export function AtRiskAssetsCard({ items }: AtRiskAssetsCardProps) {
  return (
    <Card>
      <CardHeader className="p-4 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFE9DE] text-[#B23A0E]">
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>At-risk assets</CardTitle>
              <CardDescription>
                Top 5 active assets by ML 90-day failure probability
              </CardDescription>
            </div>
          </div>
          <Link
            href="/analytics"
            className="text-xs font-semibold text-[#087F5B] hover:underline"
          >
            View analytics
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-2">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-4 py-8 text-center">
            <CheckCircle2 className="h-6 w-6 text-[#34C79A]" />
            <p className="mt-2 text-xs font-medium text-[#5F6F68]">
              No active assets scored for failure risk.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5ECE8] rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/50">
            {items.map((item) => (
              <Link
                key={item.assetId}
                href={`/assets/${item.assetId}`}
                className="flex flex-col gap-2 px-3.5 py-2.5 transition-colors hover:bg-[#E3F6EE]/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 rounded-md border border-[#E5ECE8] bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1C2B26]">
                      {item.assetTag}
                    </span>
                    <p className="truncate text-xs font-semibold text-[#1C2B26]">
                      {item.name}
                    </p>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#5F6F68]" />
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#5F6F68]">
                    Holder: {item.holderName ?? 'Unassigned'}
                    {item.firstReason ? ` · ${item.firstReason}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <RiskBadge
                    level={item.riskLevel}
                    percent={item.riskPercent}
                    showPercent
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
