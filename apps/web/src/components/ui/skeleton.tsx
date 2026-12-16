import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div aria-hidden className={cn('animate-pulse rounded-m bg-surface-2', className)} {...props} />
  );
}
