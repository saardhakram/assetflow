'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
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
import type { CategoryCountItem } from '@/lib/dashboard-data';

interface CategoryBarChartProps {
  categories: CategoryCountItem[];
}

export function CategoryBarChart({ categories }: CategoryBarChartProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="p-4 pb-1.5">
        <CardTitle>Assets by Category</CardTitle>
        <CardDescription>
          Inventory breakdown across {categories.length} hardware &amp; equipment groups
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 p-4 pt-1">
        {categories.length === 0 ? (
          <div className="flex h-[175px] items-center justify-center text-xs text-[#5F6F68]">
            No categories found
          </div>
        ) : (
          <div className="h-[175px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categories}
                layout="vertical"
                margin={{ top: 4, right: 28, left: 4, bottom: 4 }}
                barCategoryGap={8}
              >
                <CartesianGrid
                  stroke="#E5ECE8"
                  strokeDasharray="3 3"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#5F6F68', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={125}
                  tick={{ fill: '#1C2B26', fontSize: 11, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F6F9F7' }}
                  formatter={(value) => [`${Number(value ?? 0)} assets`, 'Count']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E5ECE8',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#1C2B26',
                    boxShadow: 'none',
                  }}
                />
                <Bar dataKey="count" radius={[0, 8, 8, 0]} barSize={20}>
                  {categories.map((entry) => (
                    <Cell key={entry.code} fill={entry.color} />
                  ))}
                  <LabelList
                    dataKey="count"
                    position="right"
                    style={{
                      fill: '#1C2B26',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
