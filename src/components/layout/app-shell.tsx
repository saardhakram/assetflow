'use client';

import { useState } from 'react';
import { Sidebar } from '@/components/layout/sidebar';
import {
  Topbar,
  type TopbarNotification,
  type TopbarProfile,
} from '@/components/layout/topbar';

interface AppShellProps {
  profile: TopbarProfile;
  initialNotifications: TopbarNotification[];
  children: React.ReactNode;
}

export function AppShell({
  profile,
  initialNotifications,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F9F7]">
      <Sidebar
        role={profile.role}
        departmentName={profile.departmentName}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-[248px]">
        <Topbar
          profile={profile}
          initialNotifications={initialNotifications}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-7">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
