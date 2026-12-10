import { ArrowLeftRight } from 'lucide-react';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function AllocationsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">Allocations</h1>
        <p className="mt-0.5 text-sm text-[#5F6F68]">
          Assign and return company hardware with full custody history
        </p>
      </div>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F1FF] text-[#1F5A94]">
              <ArrowLeftRight className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>Allocation Manager Coming Next</CardTitle>
              <CardDescription>
                Asset checkout, return workflows, and employee acknowledgements will be implemented in Step 2b.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>
    </div>
  );
}
