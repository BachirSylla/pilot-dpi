import type { InputHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';
import { CLASSES_CHAMP } from './champ-classes.ts';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        CLASSES_CHAMP,
        'flex h-11 w-full px-3 file:mr-3 file:border-0 file:bg-transparent file:text-s file:font-medium',
        className,
      )}
      {...props}
    />
  );
}
