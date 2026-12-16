import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

/** Bouton (d'après shadcn/ui), stylé uniquement par les tokens. */
export const variantesBouton = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-m text-s font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variante: {
        principal: 'bg-accent text-accent-texte hover:opacity-90',
        secondaire: 'bg-surface-2 text-texte hover:bg-bordure',
        contour: 'border border-bordure bg-surface text-texte hover:bg-surface-2',
        discret: 'text-texte hover:bg-surface-2',
        lien: 'text-accent underline-offset-4 hover:underline',
      },
      taille: {
        normale: 'h-9 px-4',
        petite: 'h-8 px-3 text-xs',
        icone: 'size-9',
      },
    },
    defaultVariants: { variante: 'principal', taille: 'normale' },
  },
);

export type ProprietesBouton = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof variantesBouton>;

export function Button({
  className,
  variante,
  taille,
  type = 'button',
  ...props
}: ProprietesBouton) {
  return (
    <button
      type={type}
      className={cn(variantesBouton({ variante, taille }), className)}
      {...props}
    />
  );
}
