import type { SelectHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';
import { CLASSES_CHAMP } from './champ-classes.ts';

/** Liste déroulante native : accessible et utilisable au doigt sur mobile. */
export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(CLASSES_CHAMP, 'h-11 px-2', className)} {...props} />;
}
