import type { TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'flex min-h-20 w-full rounded-m border border-bordure bg-surface px-3 py-2 text-s text-texte placeholder:text-texte-doux disabled:opacity-50 aria-invalid:border-meteo-rouge',
        className,
      )}
      {...props}
    />
  );
}
