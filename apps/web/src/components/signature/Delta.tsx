import { formaterEcart } from '../../lib/formats.ts';
import { cn } from '../../lib/utils.ts';

/**
 * Écart avec une valeur précédente, en police mono et avec le vrai signe moins :
 * `+18` (hausse, bleu), `−4` (recul, rouge). En jours (`unite="jours"`), c'est une date
 * repoussée (`+31 j`, badge orange) ou avancée (`−3 j`).
 */
export function Delta({
  valeur,
  unite = 'points',
  className,
}: {
  valeur: number;
  unite?: 'points' | 'jours';
  className?: string;
}) {
  const texte = `${formaterEcart(valeur)}${unite === 'jours' ? ' j' : ''}`;
  if (unite === 'jours') {
    return (
      <span
        className={cn(
          'chiffres inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold',
          valeur > 0
            ? 'bg-meteo-orange-fond text-meteo-orange-texte'
            : 'bg-accent-doux text-accent',
          className,
        )}
      >
        {texte}
      </span>
    );
  }
  return (
    <span
      className={cn(
        'chiffres font-semibold',
        valeur > 0 && 'text-delta-hausse',
        valeur < 0 && 'text-delta-baisse',
        valeur === 0 && 'text-texte-doux',
        className,
      )}
    >
      {texte}
    </span>
  );
}
