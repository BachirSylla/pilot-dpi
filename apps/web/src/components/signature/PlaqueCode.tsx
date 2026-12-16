import { cn } from '../../lib/utils.ts';

/** Code projet (`P001`) encadré : l'identifiant visuel d'un projet partout dans l'outil. */
export function PlaqueCode({
  code,
  taille = 's',
  className,
}: {
  code: string;
  taille?: 's' | 'm';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'chiffres inline-flex shrink-0 items-center rounded-s trait-fort border-texte font-semibold text-texte',
        taille === 's' ? 'px-1.5 py-0.5 text-xs' : 'px-2 py-1 text-s',
        className,
      )}
    >
      {code}
    </span>
  );
}
