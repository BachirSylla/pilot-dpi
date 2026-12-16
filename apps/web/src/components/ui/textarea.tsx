import type { TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';
import { CLASSES_CHAMP } from './champ-classes.ts';

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(CLASSES_CHAMP, 'flex min-h-24 w-full px-3 py-2.5 leading-relaxed', className)}
      {...props}
    />
  );
}
