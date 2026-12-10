'use client';

import { useEffect, useState } from 'react';
import { formatDate, formatRelativeTime } from '@/lib/utils';

interface RelativeTimeProps {
  date: string | Date | null | undefined;
  prefix?: string;
  className?: string;
}

export function RelativeTime({ date, prefix, className }: RelativeTimeProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const text = mounted ? formatRelativeTime(date) : formatDate(date);

  return (
    <span className={className} suppressHydrationWarning>
      {prefix ? `${prefix}${text}` : text}
    </span>
  );
}
