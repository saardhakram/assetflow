'use client';

import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { StatusChip } from '@/components/ui/status-chip';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatINR } from '@/lib/utils';
import type {
  ExpiringWarrantyItem,
  HighRepairItem,
  OverdueReturnItem,
} from '@/lib/dashboard-data';

interface NeedsAttentionCardProps {
  overdueReturns: OverdueReturnItem[];
  expiringWarranties: ExpiringWarrantyItem[];
  highRepairAssets: HighRepairItem[];
  topAssetTip?: { assetTag: string; tip: string } | null;
}

export function NeedsAttentionCard({
  overdueReturns,
  expiringWarranties,
  highRepairAssets,
  topAssetTip,
}: NeedsAttentionCardProps) {
  const totalCount =
    overdueReturns.length + expiringWarranties.length + highRepairAssets.length;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="p-4 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle>Needs Attention</CardTitle>
            <CardDescription>
              Overdue returns, 30-day warranty expiries &amp; 3+ repair assets
            </CardDescription>
          </div>
          <span className="rounded-full bg-[#FFE9DE] px-2.5 py-0.5 text-xs font-semibold text-[#B23A0E]">
            {totalCount} flagged
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex-1 space-y-2.5 p-4 pt-1">
        {topAssetTip && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#C7EDE0] bg-[#E3F6EE]/60 px-3.5 py-2.5 text-xs text-[#087F5B]">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#087F5B]" />
            <p className="leading-relaxed">
              <span className="font-semibold">AI Tip ({topAssetTip.assetTag}):</span>{' '}
              {topAssetTip.tip}
            </p>
          </div>
        )}
        <Tabs defaultValue="all" className="w-full">
          <TabsList className="w-full justify-start overflow-x-auto">
            <TabsTrigger value="all">
              All ({totalCount})
            </TabsTrigger>
            <TabsTrigger value="overdue">
              Overdue ({overdueReturns.length})
            </TabsTrigger>
            <TabsTrigger value="warranties">
              Warranties ({expiringWarranties.length})
            </TabsTrigger>
            <TabsTrigger value="repairs">
              3+ Repairs ({highRepairAssets.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-2 max-h-[170px] overflow-y-auto pr-0.5">
            {totalCount === 0 ? (
              <EmptyAttentionState text="No overdue returns, expiring warranties, or high-repair assets." />
            ) : (
              <>
                {overdueReturns.map((item) => (
                  <OverdueRow key={`all-ov-${item.id}`} item={item} />
                ))}
                {highRepairAssets.map((item) => (
                  <HighRepairRow key={`all-hr-${item.id}`} item={item} />
                ))}
                {expiringWarranties.map((item) => (
                  <WarrantyRow key={`all-wr-${item.id}`} item={item} />
                ))}
              </>
            )}
          </TabsContent>

          <TabsContent value="overdue" className="space-y-2 max-h-[170px] overflow-y-auto pr-0.5">
            {overdueReturns.length === 0 ? (
              <EmptyAttentionState text="No overdue asset returns right now." />
            ) : (
              overdueReturns.map((item) => <OverdueRow key={item.id} item={item} />)
            )}
          </TabsContent>

          <TabsContent value="warranties" className="space-y-2 max-h-[170px] overflow-y-auto pr-0.5">
            {expiringWarranties.length === 0 ? (
              <EmptyAttentionState text="No warranties expiring in the next 30 days." />
            ) : (
              expiringWarranties.map((item) => <WarrantyRow key={item.id} item={item} />)
            )}
          </TabsContent>

          <TabsContent value="repairs" className="space-y-2 max-h-[170px] overflow-y-auto pr-0.5">
            {highRepairAssets.length === 0 ? (
              <EmptyAttentionState text="No assets with 3 or more repairs." />
            ) : (
              highRepairAssets.map((item) => <HighRepairRow key={item.id} item={item} />)
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function OverdueRow({ item }: { item: OverdueReturnItem }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/70 px-3.5 py-2.5">
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFE9DE] text-[#B23A0E]">
          <CalendarClock className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[#1C2B26]">
            {item.assetTag} · {item.assetName}
          </p>
          <p className="truncate text-[11px] text-[#5F6F68]">
            Assigned to {item.employeeName} · Due {item.expectedReturnDate}
          </p>
        </div>
      </div>
      <StatusChip status="overdue" label={`${item.daysOverdue}d overdue`} />
    </div>
  );
}

function WarrantyRow({ item }: { item: ExpiringWarrantyItem }) {
  const formattedExpiry = new Date(`${item.warrantyExpiry}T00:00:00+05:30`).toLocaleDateString(
    'en-IN',
    { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }
  );
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/70 px-3.5 py-2.5">
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF6DC] text-[#8A5A00]">
          <ShieldAlert className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[#1C2B26]">
            {item.assetTag} · {item.name}
          </p>
          <p className="truncate text-[11px] text-[#5F6F68]">
            {item.categoryName} · Expires {formattedExpiry}
          </p>
        </div>
      </div>
      <span className="shrink-0 rounded-full bg-[#FFF1D6] px-2.5 py-0.5 text-xs font-semibold text-[#8A5A00]">
        {item.daysRemaining === 0 ? 'Today' : `${item.daysRemaining}d left`}
      </span>
    </div>
  );
}

function HighRepairRow({ item }: { item: HighRepairItem }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7]/70 px-3.5 py-2.5">
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFE9DE] text-[#B23A0E]">
          <Wrench className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[#1C2B26]">
            {item.assetTag} · {item.name}
          </p>
          <p className="truncate text-[11px] text-[#5F6F68]">
            {item.assigneeName ?? 'Unassigned'} · Book value {formatINR(item.currentValue)}
          </p>
        </div>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFE9DE] px-2.5 py-0.5 text-xs font-semibold text-[#B23A0E]">
        <AlertCircle className="h-3 w-3" />
        {item.repairCount} repairs
      </span>
    </div>
  );
}

function EmptyAttentionState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-4 py-8 text-center">
      <CheckCircle2 className="h-6 w-6 text-[#34C79A]" />
      <p className="mt-2 text-xs font-medium text-[#5F6F68]">{text}</p>
    </div>
  );
}
