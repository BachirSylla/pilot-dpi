import type { ReactNode } from 'react';
import { formaterEcart, formaterPourcent } from '../../lib/formats.ts';
import { cn } from '../../lib/utils.ts';
import { Delta } from './Delta.tsx';

const borne = (v: number) => Math.min(100, Math.max(0, v));

/**
 * Barre d'avancement avec le mouvement depuis la dernière réunion (docs/design §4) :
 * - hausse : plein jusqu'à l'ancienne valeur, puis segment bleu, trait à l'ancienne valeur ;
 * - recul : plein jusqu'à la nouvelle valeur, puis hachures rouges jusqu'à l'ancienne ;
 * - sans ancienne valeur : barre simple.
 * `disposition="ligne"` (listes) : barre compacte et valeur à droite.
 */
export function BarreAvancement({
  valeur,
  ancienne = null,
  libelle,
  precision,
  disposition = 'empilee',
  avecChiffres = true,
  className,
}: {
  valeur: number;
  ancienne?: number | null;
  libelle?: ReactNode;
  /** Texte après l'écart, ex. « depuis la n° 23 ». */
  precision?: string;
  disposition?: 'empilee' | 'ligne';
  /** Faux quand les chiffres sont affichés à part, en grand (écran de réunion) */
  avecChiffres?: boolean;
  className?: string;
}) {
  const v = borne(valeur);
  const a = ancienne === null ? null : borne(ancienne);
  const ecart = a === null ? 0 : v - a;
  const mouvement = a !== null && ecart !== 0;
  const texte = `${formaterPourcent(v)}${mouvement ? `, ${formaterEcart(ecart)} depuis la dernière réunion` : ''}`;

  const barre = (
    <div
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={texte}
      aria-label="Avancement"
      className={cn(
        'relative rounded-full bg-surface-2',
        disposition === 'ligne' ? 'h-1.5 flex-1' : 'h-2.5 w-full',
      )}
    >
      {!mouvement || a === null ? (
        <div className="h-full rounded-full bg-texte" style={{ width: `${v}%` }} />
      ) : ecart > 0 ? (
        <>
          <div
            className="absolute inset-y-0 left-0 rounded-l-full bg-texte"
            style={{ width: `${a}%` }}
          />
          <div
            className="absolute inset-y-0 rounded-r-full bg-delta-hausse"
            style={{ left: `${a}%`, width: `${v - a}%` }}
          />
          <div
            className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-delta-ancienne-valeur"
            style={{ left: `${a}%` }}
          />
        </>
      ) : (
        <>
          <div
            className="absolute inset-y-0 left-0 rounded-l-full bg-texte"
            style={{ width: `${v}%` }}
          />
          <div
            className="hachures-recul absolute inset-y-0 rounded-r-full"
            style={{ left: `${v}%`, width: `${a - v}%` }}
          />
          <div
            className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-delta-baisse"
            style={{ left: `${a}%` }}
          />
        </>
      )}
    </div>
  );

  const chiffres = (
    <span className="chiffres text-xs whitespace-nowrap text-texte-doux" aria-hidden>
      {mouvement && a !== null && <>{a} → </>}
      <span className="font-semibold text-texte">{formaterPourcent(v)}</span>
      {mouvement && (
        <>
          {' '}
          <Delta valeur={ecart} />
        </>
      )}
      {mouvement && precision && ` ${precision}`}
    </span>
  );

  if (!avecChiffres) return <div className={cn('py-1', className)}>{barre}</div>;
  if (disposition === 'ligne') {
    return (
      <div className={cn('flex min-w-32 items-center gap-3', className)}>
        {barre}
        {chiffres}
      </div>
    );
  }
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-s font-semibold">{libelle}</span>
        {chiffres}
      </div>
      {barre}
    </div>
  );
}
