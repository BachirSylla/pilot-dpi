import type { SelectHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

/** Liste déroulante native : accessible et utilisable au doigt sur mobile. */
export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-9 rounded-m border border-bordure bg-surface px-2 text-s text-texte disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
