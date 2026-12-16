import type { InputHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'flex h-9 w-full rounded-m border border-bordure bg-surface px-3 text-s text-texte placeholder:text-texte-doux disabled:opacity-50 aria-invalid:border-meteo-rouge file:mr-3 file:border-0 file:bg-transparent file:text-s file:font-medium',
        className,
      )}
      {...props}
    />
  );
}
