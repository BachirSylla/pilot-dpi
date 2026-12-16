import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

const variantesAlerte = cva(
  'flex gap-3 rounded-m border p-4 text-s [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0',
  {
    variants: {
      variante: {
        info: 'border-bordure bg-surface-2 text-texte',
        attention: 'border-transparent bg-meteo-orange-fond text-meteo-orange-texte',
        erreur: 'border-transparent bg-meteo-rouge-fond text-meteo-rouge-texte',
        succes: 'border-transparent bg-meteo-vert-fond text-meteo-vert-texte',
      },
    },
    defaultVariants: { variante: 'info' },
  },
);

export function Alert({
  className,
  variante,
  ...props
}: HTMLAttributes<HTMLDivElement> & VariantProps<typeof variantesAlerte>) {
  return (
    <div
      role={variante === 'erreur' ? 'alert' : 'status'}
      className={cn(variantesAlerte({ variante }), className)}
      {...props}
    />
  );
}
