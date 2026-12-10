'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Laptop,
  ArrowLeftRight,
  Wrench,
  ClipboardList,
  BarChart3,
  Settings,
  UserCheck,
  Layers,
  X,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { getRoleLabel, type UserRole } from '@/lib/auth';

export interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}

const NAV_ITEMS_BY_ROLE: Record<UserRole, Omit<NavItem, 'roles'>[]> = {
  employee: [
    { label: 'My Portal', href: '/portal', icon: UserCheck },
    { label: 'My Requests', href: '/requests', icon: ClipboardList },
    { label: 'Scan QR', href: '/scan', icon: QrCode },
  ],
  technician: [
    { label: 'Maintenance', href: '/maintenance', icon: Wrench },
    { label: 'Assets', href: '/assets', icon: Laptop },
    { label: 'Scan QR', href: '/scan', icon: QrCode },
  ],
  manager: [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Assets', href: '/assets', icon: Laptop },
    { label: 'Allocations', href: '/allocations', icon: ArrowLeftRight },
    { label: 'Approvals', href: '/approvals', icon: ShieldCheck },
    { label: 'Analytics', href: '/analytics', icon: BarChart3 },
    { label: 'Scan QR', href: '/scan', icon: QrCode },
  ],
  admin: [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Assets', href: '/assets', icon: Laptop },
    { label: 'Allocations', href: '/allocations', icon: ArrowLeftRight },
    { label: 'Maintenance', href: '/maintenance', icon: Wrench },
    { label: 'Approvals', href: '/approvals', icon: ShieldCheck },
    { label: 'Analytics', href: '/analytics', icon: BarChart3 },
    { label: 'Settings', href: '/settings', icon: Settings },
    { label: 'Scan QR', href: '/scan', icon: QrCode },
  ],
};

interface SidebarProps {
  role: UserRole;
  departmentName?: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  role,
  departmentName,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const visibleItems = NAV_ITEMS_BY_ROLE[role] ?? NAV_ITEMS_BY_ROLE.employee;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#E5ECE8]">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#E5ECE8]">
        <Link
          href={
            role === 'admin' || role === 'manager'
              ? '/dashboard'
              : role === 'technician'
                ? '/maintenance'
                : '/portal'
          }
          className="flex items-center gap-2.5"
          onClick={onCloseMobile}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#34C79A] text-white">
            <Layers className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-[#1C2B26]">
            AssetFlow
          </span>
        </Link>

        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-[#5F6F68] hover:bg-[#F6F9F7] hover:text-[#1C2B26] lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#5F6F68]">
          Workspace
        </p>
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                isActive
                  ? 'bg-[#E3F6EE] font-semibold text-[#087F5B]'
                  : 'font-medium text-[#5F6F68] hover:bg-[#F6F9F7] hover:text-[#1C2B26]'
              )}
            >
              <Icon
                className={cn(
                  'h-[18px] w-[18px] shrink-0',
                  isActive ? 'text-[#087F5B]' : 'text-[#5F6F68]'
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Workspace Info */}
      <div className="border-t border-[#E5ECE8] p-4">
        <div className="rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5F6F68]">
              Role
            </span>
            <span className="rounded-full bg-[#E3F6EE] px-2 py-0.5 text-[11px] font-semibold text-[#087F5B]">
              {getRoleLabel(role)}
            </span>
          </div>
          {departmentName && (
            <p className="mt-1.5 truncate text-xs font-medium text-[#1C2B26]">
              {departmentName}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[248px]">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#1C2B26]/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
