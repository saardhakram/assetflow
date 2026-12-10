import { ArrowLeftRight, Laptop, Wrench, Activity } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { StatusChip } from '@/components/ui/status-chip';
import { RelativeTime } from '@/components/ui/relative-time';
import type { ActivityFeedItem } from '@/lib/dashboard-data';

interface RecentActivityCardProps {
  items: ActivityFeedItem[];
}

function ActivityTableIcon({ tableName }: { tableName: string }) {
  switch (tableName) {
    case 'maintenance_tickets':
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF6DC] text-[#8A5A00]">
          <Wrench className="h-4 w-4" />
        </span>
      );
    case 'allocations':
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E0F1FF] text-[#1F5A94]">
          <ArrowLeftRight className="h-4 w-4" />
        </span>
      );
    case 'assets':
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E3F6EE] text-[#087F5B]">
          <Laptop className="h-4 w-4" />
        </span>
      );
    default:
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF1F0] text-[#4A5B54]">
          <Activity className="h-4 w-4" />
        </span>
      );
  }
}

export function RecentActivityCard({ items }: RecentActivityCardProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="p-4 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>
              Latest inventory, allocation &amp; repair events from audit log
            </CardDescription>
          </div>
          <span className="rounded-full bg-[#EEF1F0] px-2.5 py-0.5 text-xs font-semibold text-[#4A5B54]">
            Audit log
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex-1 p-4 pt-1">
        {items.length === 0 ? (
          <div className="flex h-36 items-center justify-center rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] text-xs text-[#5F6F68]">
            No recent activity recorded.
          </div>
        ) : (
          <div className="max-h-[210px] divide-y divide-[#E5ECE8] overflow-y-auto pr-0.5">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-2 first:pt-0.5 last:pb-0.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ActivityTableIcon tableName={item.tableName} />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1C2B26]">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-[#5F6F68]">
                      {item.subtitle} · {item.actorName}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {item.statusChip && <StatusChip status={item.statusChip} />}
                  <span className="text-[11px] text-[#5F6F68]">
                    <RelativeTime date={item.createdAt} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
