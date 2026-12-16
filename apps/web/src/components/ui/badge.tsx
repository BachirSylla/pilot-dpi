import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

export const variantesBadge = cva(
  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3',
  {
    variants: {
      variante: {
        neutre: 'border-bordure bg-surface-2 text-texte',
        accent: 'border-transparent bg-accent-doux text-accent',
        vert: 'border-transparent bg-meteo-vert-fond text-meteo-vert',
        orange: 'border-transparent bg-meteo-orange-fond text-meteo-orange',
        rouge: 'border-transparent bg-meteo-rouge-fond text-meteo-rouge',
        nouveau: 'border-transparent bg-nouveau-fond text-nouveau',
      },
    },
    defaultVariants: { variante: 'neutre' },
  },
);

export function Badge({
  className,
  variante,
  ...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof variantesBadge>) {
  return <span className={cn(variantesBadge({ variante }), className)} {...props} />;
}
