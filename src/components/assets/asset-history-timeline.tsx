'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  CheckCircle2,
  History,
  UserPlus,
  Wrench,
} from 'lucide-react';
import {
  formatDateTimeIN,
  type TimelineCategory,
  type TimelineEvent,
} from '@/lib/assets-data';
import { cn } from '@/lib/utils';
import { RelativeTime } from '@/components/ui/relative-time';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface AssetHistoryTimelineProps {
  events: TimelineEvent[];
}

type TimelineFilter = 'all' | TimelineCategory;

function EventIcon({ kind }: { kind: TimelineEvent['kind'] }) {
  switch (kind) {
    case 'assigned':
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E0F1FF] text-[#1F5A94]">
          <UserPlus className="h-4 w-4" />
        </span>
      );
    case 'returned':
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
          <CheckCircle2 className="h-4 w-4" />
        </span>
      );
    case 'ticket':
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF6DC] text-[#8A5A00]">
          <Wrench className="h-4 w-4" />
        </span>
      );
    case 'audit_insert':
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
          <ArrowLeftRight className="h-4 w-4" />
        </span>
      );
    case 'audit_update':
    default:
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF1F0] text-[#4A5B54]">
          <Activity className="h-4 w-4" />
        </span>
      );
  }
}

function BadgePill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: TimelineEvent['badgeTone'];
}) {
  const toneClass =
    tone === 'mint'
      ? 'bg-[#E3F6EE] text-[#087F5B]'
      : tone === 'sky'
        ? 'bg-[#E0F1FF] text-[#1F5A94]'
        : tone === 'butter'
          ? 'bg-[#FFF1D6] text-[#8A5A00]'
          : tone === 'peach'
            ? 'bg-[#FFE9DE] text-[#B23A0E]'
            : 'bg-[#EEF1F0] text-[#4A5B54]';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
        toneClass
      )}
    >
      {label}
    </span>
  );
}

export function AssetHistoryTimeline({ events }: AssetHistoryTimelineProps) {
  const [filter, setFilter] = useState<TimelineFilter>('all');

  const counts = useMemo(
    () => ({
      all: events.length,
      allocation: events.filter((e) => e.category === 'allocation').length,
      ticket: events.filter((e) => e.category === 'ticket').length,
      audit: events.filter((e) => e.category === 'audit').length,
    }),
    [events]
  );

  const visibleEvents = useMemo(() => {
    if (filter === 'all') return events;
    return events.filter((e) => e.category === filter);
  }, [events, filter]);

  const tabs: Array<{ key: TimelineFilter; label: string; count: number }> = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'allocation', label: 'Allocations', count: counts.allocation },
    { key: 'ticket', label: 'Tickets', count: counts.ticket },
    { key: 'audit', label: 'Audit log', count: counts.audit },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <History className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>History Timeline</CardTitle>
              <CardDescription>
                Allocations, maintenance tickets, and audit log merged chronologically
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] p-1">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
                  filter === tab.key
                    ? 'border border-[#E5ECE8] bg-white font-semibold text-[#1C2B26]'
                    : 'text-[#5F6F68] hover:text-[#1C2B26]'
                )}
              >
                <span>{tab.label}</span>
                <span className="rounded-full bg-[#EEF1F0] px-1.5 text-[10px] font-bold text-[#4A5B54]">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {visibleEvents.length === 0 ? (
          <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-4 py-8 text-center text-xs text-[#5F6F68]">
            No history events recorded in this category yet.
          </div>
        ) : (
          <div className="relative space-y-4 pl-2">
            <div
              aria-hidden
              className="absolute bottom-3 left-[19px] top-3 w-px bg-[#E5ECE8]"
            />
            {visibleEvents.map((event) => (
              <div key={event.id} className="relative flex items-start gap-3.5">
                <div className="relative z-10 bg-white py-0.5">
                  <EventIcon kind={event.kind} />
                </div>

                <div className="min-w-0 flex-1 rounded-[14px] border border-[#E5ECE8] bg-[#F6F9F7]/65 px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#1C2B26]">
                          {event.title}
                        </p>
                        {event.badgeLabel && (
                          <BadgePill
                            label={event.badgeLabel}
                            tone={event.badgeTone}
                          />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#5F6F68]">
                        {event.subtitle}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-[11px] font-semibold text-[#1C2B26]">
                        <RelativeTime date={event.timestamp} />
                      </p>
                      <p className="text-[10px] text-[#5F6F68]">
                        {formatDateTimeIN(event.timestamp)}
                      </p>
                    </div>
                  </div>

                  {(event.meta.length > 0 || event.actorName) && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5F6F68]">
                      <span className="rounded-md border border-[#E5ECE8] bg-white px-2 py-0.5 font-medium text-[#1C2B26]">
                        By {event.actorName}
                      </span>
                      {event.meta.map((item, idx) => (
                        <span
                          key={`${event.id}-meta-${idx}`}
                          className="rounded-md border border-[#E5ECE8] bg-white px-2 py-0.5"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
