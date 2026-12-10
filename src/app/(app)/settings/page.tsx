import { Settings } from 'lucide-react';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function SettingsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1C2B26]">Settings</h1>
        <p className="mt-0.5 text-sm text-[#5F6F68]">
          Departments, office locations, categories, and user roles
        </p>
      </div>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF1F0] text-[#4A5B54]">
              <Settings className="h-4 w-4" />
            </span>
            <div>
              <CardTitle>Admin Settings Coming Next</CardTitle>
              <CardDescription>
                Organization configuration and user management will be implemented in Step 2b.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>
    </div>
  );
}
