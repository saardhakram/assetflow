import { BarChart3 } from 'lucide-react';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function AnalyticsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">Analytics</h1>
        <p className="mt-0.5 text-sm text-[#5F6F68]">
          Depreciation curves, department budgets, and replacement ROI
        </p>
      </div>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF6DC] text-[#8A5A00]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>Advanced Analytics Coming Next</CardTitle>
              <CardDescription>
                Department budget vs. spend and lemon-asset ROI reports will be implemented in Step 2b.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>
    </div>
  );
}
