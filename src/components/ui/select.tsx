import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={cn(
            'flex h-10 w-full appearance-none rounded-xl border border-[#E5ECE8] bg-white pl-3.5 pr-9 py-2 text-sm text-[#1C2B26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34C79A] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-[#F6F9F7] disabled:opacity-70',
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6F68]" />
      </div>
    );
  }
);
Select.displayName = 'Select';

export { Select };
