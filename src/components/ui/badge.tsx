import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[#E3F6EE] text-[#087F5B]',
        sky: 'bg-[#E0F1FF] text-[#1F5A94]',
        butter: 'bg-[#FFF1D6] text-[#8A5A00]',
        peach: 'bg-[#FFE9DE] text-[#B23A0E]',
        neutral: 'bg-[#EEF1F0] text-[#4A5B54]',
        outline: 'border border-[#E5ECE8] bg-white text-[#5F6F68]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
