import { LIBELLES_METEO, type Meteo } from '@pilot-dpi/contrats';
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils.ts';

const TAILLES = { s: 'size-3.5', m: 'size-4', l: 'size-5', xl: 'size-8' } as const;

/** Une forme par météo : lisible par un daltonien et en noir et blanc. */
const FORMES: Record<Meteo, { classe: string; forme: ReactNode }> = {
  VERT: { classe: 'fill-meteo-vert', forme: <circle cx="7" cy="7" r="6" /> },
  ORANGE: { classe: 'fill-meteo-orange', forme: <polygon points="7,1 13.5,12.5 0.5,12.5" /> },
  ROUGE: { classe: 'fill-meteo-rouge', forme: <polygon points="7,0.5 13.5,7 7,13.5 0.5,7" /> },
};

/**
 * Pictogramme météo : cercle (vert), triangle (orange), losange (rouge), rempli de
 * --meteo-x. Décoratif quand le libellé est écrit à côté (`decoratif`), sinon il porte
 * lui-même « Météo rouge ». Sans météo : cercle en pointillés.
 */
export function PictoMeteo({
  meteo,
  taille = 's',
  decoratif = false,
  className,
}: {
  meteo: Meteo | null;
  taille?: keyof typeof TAILLES;
  decoratif?: boolean;
  className?: string;
}) {
  const accessibilite = decoratif
    ? ({ 'aria-hidden': true } as const)
    : ({
        role: 'img',
        'aria-label': meteo
          ? `Météo ${LIBELLES_METEO[meteo].toLowerCase()}`
          : 'Météo non renseignée',
      } as const);
  return (
    <svg
      viewBox="0 0 14 14"
      className={cn(TAILLES[taille], 'shrink-0', meteo && FORMES[meteo].classe, className)}
      {...accessibilite}
    >
      {meteo ? (
        FORMES[meteo].forme
      ) : (
        <circle
          cx="7"
          cy="7"
          r="5.5"
          className="fill-transparent stroke-texte-faible"
          strokeWidth="1.5"
          strokeDasharray="2 2"
        />
      )}
    </svg>
  );
}
