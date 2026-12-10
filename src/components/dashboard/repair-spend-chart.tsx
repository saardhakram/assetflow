'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatINR, formatINRCompact } from '@/lib/utils';
import type { MonthlyRepairSpend } from '@/lib/dashboard-data';

interface RepairSpendChartProps {
  data: MonthlyRepairSpend[];
  actualTotal: number;
  estimatedOpenTotal: number;
}

export function RepairSpendChart({
  data,
  actualTotal,
  estimatedOpenTotal,
}: RepairSpendChartProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="p-4 pb-1.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Repair Spend by Month</CardTitle>
            <CardDescription>
              12-month maintenance cost (actual vs. open estimates)
            </CardDescription>
          </div>
          <div className="flex items-center gap-2.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C2B26]">
              <span className="h-2 w-2 rounded-full bg-[#34C79A]" />
              Actual {formatINRCompact(actualTotal)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#5F6F68]">
              <span className="h-2 w-2 rounded-full bg-[#F5C24B]" />
              Open est. {formatINRCompact(estimatedOpenTotal)}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 p-4 pt-1">
        <div className="h-[175px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                stroke="#E5ECE8"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: '#5F6F68', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val: number) =>
                  val === 0 ? '₹0' : formatINRCompact(val)
                }
                tick={{ fill: '#5F6F68', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                cursor={{ fill: '#F6F9F7' }}
                formatter={(value, name) => [
                  formatINR(Number(value ?? 0)),
                  name === 'actualSpend' ? 'Actual spend' : 'Open estimate',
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
              <Bar
                dataKey="actualSpend"
                stackId="spend"
                fill="#34C79A"
                radius={[0, 0, 0, 0]}
                maxBarSize={26}
              />
              <Bar
                dataKey="estimatedOpenSpend"
                stackId="spend"
                fill="#F5C24B"
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
