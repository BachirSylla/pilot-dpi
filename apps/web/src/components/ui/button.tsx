import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils.ts';

/**
 * Bouton (d'après shadcn/ui), stylé uniquement par les tokens (docs/design/README.md §4).
 * - principal : l'action de l'écran (« Valider ma fiche ») ;
 * - secondaire : action d'appoint (« Rien de nouveau ») ;
 * - discret : lien d'action en bleu, sans fond (« + Action ») ;
 * - fantome : bouton-icône neutre (fermer, supprimer).
 * Jamais d'orange : l'orange signifie « météo orange ».
 */
export const variantesBouton = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-m text-s font-semibold transition-colors duration-(--duree-rapide) disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variante: {
        principal: 'bg-accent text-accent-texte hover:bg-accent-survol',
        secondaire: 'trait-fort border-bordure-forte bg-surface text-texte hover:bg-surface-2',
        contour: 'trait-fort border-bordure-forte bg-surface text-texte hover:bg-surface-2',
        discret: 'text-accent hover:bg-accent-doux',
        fantome: 'text-texte-doux hover:bg-surface-2 hover:text-texte',
        lien: 'font-medium text-accent underline-offset-4 hover:underline',
      },
      taille: {
        normale: 'h-11 px-5',
        petite: 'h-9 px-3 text-xs',
        icone: 'size-10',
      },
    },
    compoundVariants: [{ variante: 'discret', taille: 'petite', className: 'px-2' }],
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
