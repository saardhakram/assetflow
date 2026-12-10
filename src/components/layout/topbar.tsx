'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  CheckCheck,
  LogOut,
  Menu,
  Search,
  ChevronDown,
  AlertTriangle,
  Wrench,
  PackageCheck,
  Info,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getInitials } from '@/lib/utils';
import { RelativeTime } from '@/components/ui/relative-time';
import { getRoleLabel, type UserRole } from '@/lib/auth';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export interface TopbarNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface TopbarProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  job_title: string | null;
  departmentName?: string | null;
}

interface TopbarProps {
  profile: TopbarProfile;
  initialNotifications: TopbarNotification[];
  onOpenMobileMenu: () => void;
}

function NotificationTypeIcon({ type }: { type: string }) {
  switch (type) {
    case 'warranty':
    case 'warning':
    case 'error':
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFE9DE] text-[#B23A0E]">
          <AlertTriangle className="h-3.5 w-3.5" />
        </span>
      );
    case 'maintenance':
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF6DC] text-[#8A5A00]">
          <Wrench className="h-3.5 w-3.5" />
        </span>
      );
    case 'allocation':
    case 'success':
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E3F6EE] text-[#087F5B]">
          <PackageCheck className="h-3.5 w-3.5" />
        </span>
      );
    default:
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E0F1FF] text-[#1F5A94]">
          <Info className="h-3.5 w-3.5" />
        </span>
      );
  }
}

export function Topbar({
  profile,
  initialNotifications,
  onOpenMobileMenu,
}: TopbarProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] =
    useState<TopbarNotification[]>(initialNotifications);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      if (profile.role !== 'employee') {
        router.push('/assets');
      }
      return;
    }
    if (profile.role === 'employee') {
      router.push(`/portal?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push(`/assets?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleMarkAsRead = async (notif: TopbarNotification) => {
    if (!notif.is_read) {
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === notif.id ? { ...item, is_read: true } : item
        )
      );
      const supabase = createClient();
      await supabase
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', notif.id);
    }
    if (notif.link) {
      setNotifOpen(false);
      router.push(notif.link);
    }
  };

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    const supabase = createClient();
    await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .in('id', unreadIds);
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E5ECE8] bg-white px-4 lg:px-8">
      {/* Left: Mobile menu + Global Search */}
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5ECE8] bg-white text-[#1C2B26] hover:bg-[#F6F9F7] lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <form
          onSubmit={handleSearchSubmit}
          className="relative w-full max-w-md"
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6F68]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search assets, tags, serial numbers..."
            className="h-10 w-full rounded-xl border border-[#E5ECE8] bg-[#F6F9F7] pl-10 pr-4 text-sm text-[#1C2B26] placeholder:text-[#5F6F68]/80 focus:border-[#34C79A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#34C79A]/25"
          />
        </form>
      </div>

      {/* Right: Notification Bell + Avatar Menu */}
      <div className="flex items-center gap-2.5">
        <Popover open={notifOpen} onOpenChange={setNotifOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5ECE8] bg-white text-[#1C2B26] transition-colors hover:bg-[#F6F9F7]"
              aria-label="Notifications"
            >
              <Bell className="h-[18px] w-[18px] text-[#5F6F68]" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F2805A] px-1 text-[11px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[340px] sm:w-[370px]" align="end">
            <div className="flex items-center justify-between border-b border-[#E5ECE8] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-[#1C2B26]">
                  Notifications
                </p>
                <p className="text-xs text-[#5F6F68]">
                  {unreadCount > 0
                    ? `${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`
                    : 'All caught up'}
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#087F5B] hover:bg-[#E3F6EE]"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[#E5ECE8]">
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[#5F6F68]">
                  No notifications yet.
                </div>
              ) : (
                notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleMarkAsRead(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F6F9F7] ${
                      !item.is_read ? 'bg-[#E3F6EE]/25' : ''
                    }`}
                  >
                    <NotificationTypeIcon type={item.type} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-[#1C2B26]">
                          {item.title}
                        </p>
                        {!item.is_read && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#34C79A]" />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-[#5F6F68]">
                        {item.message}
                      </p>
                      <p className="mt-1 text-[11px] text-[#5F6F68]/80">
                        <RelativeTime date={item.created_at} />
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </PopoverContent>
        </Popover>

        {/* User Avatar Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-xl border border-[#E5ECE8] bg-white py-1.5 pl-1.5 pr-2.5 transition-colors hover:bg-[#F6F9F7]"
            >
              <Avatar className="h-7 w-7">
                <AvatarFallback className="bg-[#E3F6EE] text-[11px] font-bold text-[#087F5B]">
                  {getInitials(profile.full_name)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold leading-none text-[#1C2B26]">
                  {profile.full_name}
                </p>
                <p className="mt-0.5 text-[11px] leading-none text-[#5F6F68]">
                  {getRoleLabel(profile.role)}
                </p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-[#5F6F68]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#1C2B26]">
                    {profile.full_name}
                  </p>
                  <span className="rounded-full bg-[#E3F6EE] px-2 py-0.5 text-[10px] font-semibold text-[#087F5B]">
                    {getRoleLabel(profile.role)}
                  </span>
                </div>
                <p className="truncate text-xs text-[#5F6F68]">
                  {profile.email}
                </p>
                {profile.job_title && (
                  <p className="truncate text-[11px] text-[#5F6F68]">
                    {profile.job_title}
                  </p>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-[#B23A0E] focus:bg-[#FFE9DE]/60 focus:text-[#B23A0E]"
            >
              <LogOut className="h-4 w-4" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
