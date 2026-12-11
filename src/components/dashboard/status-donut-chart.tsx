'use client';

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { StatusSegment } from '@/lib/dashboard-data';

interface StatusDonutChartProps {
  segments: StatusSegment[];
  totalAssets: number;
}

export function StatusDonutChart({
  segments,
  totalAssets,
}: StatusDonutChartProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="p-4 pb-1.5">
        <CardTitle>Assets by Status</CardTitle>
        <CardDescription>
          Live distribution across all tracked inventory
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-wrap items-center justify-center gap-3 p-4 pt-1">
        <div className="relative mx-auto h-[140px] w-[140px] shrink-0">
          {totalAssets === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[#5F6F68]">
              No asset records
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={segments}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={62}
                    paddingAngle={2}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {segments.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [
                      `${Number(value ?? 0)} assets`,
                      String(name ?? ''),
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E5ECE8',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#1C2B26',
                      boxShadow: 'none',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold tracking-tight text-[#1C2B26]">
                  {totalAssets}
                </span>
                <span className="text-[11px] font-medium text-[#5F6F68]">
                  Total Assets
                </span>
              </div>
            </>
          )}
        </div>

        {/* Status Legend */}
        <div className="w-full min-w-[165px] flex-1 space-y-1.5">
          {segments.map((seg) => {
            const pct =
              totalAssets > 0 ? Math.round((seg.value / totalAssets) * 100) : 0;
            return (
              <div
                key={seg.key}
                className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-[#F6F9F7] px-2.5 py-1.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-xs font-medium leading-tight text-[#1C2B26]">
                    {seg.name}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                  <span className="text-xs font-bold text-[#1C2B26]">
                    {seg.value}
                  </span>
                  <span className="min-w-[2.1rem] text-right text-[11px] text-[#5F6F68]">
                    {pct}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
