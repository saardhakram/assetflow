import { ClipboardList } from 'lucide-react';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function RequestsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">Requests</h1>
        <p className="mt-0.5 text-sm text-[#5F6F68]">
          New equipment, upgrade, and replacement approval queue
        </p>
      </div>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3F6EE] text-[#087F5B]">
              <ClipboardList className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>Asset Requests Coming Next</CardTitle>
              <CardDescription>
                Request submission and manager approval workflows will be implemented in Step 2b.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>
    </div>
  );
}
