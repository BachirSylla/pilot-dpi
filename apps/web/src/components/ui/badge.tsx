import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

/**
 * Badge en pilule. Le texte des badges météo utilise --meteo-x-texte (contraste AA) ;
 * --meteo-x est réservé aux pictogrammes.
 */
export const variantesBadge = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      variante: {
        neutre: 'bg-surface-2 text-texte',
        accent: 'bg-accent-doux text-accent',
        vert: 'bg-meteo-vert-fond text-meteo-vert-texte',
        orange: 'bg-meteo-orange-fond text-meteo-orange-texte',
        rouge: 'bg-meteo-rouge-fond text-meteo-rouge-texte',
        nouveau: 'chiffres rounded-s bg-nouveau-fond tracking-capitales text-nouveau uppercase',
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
