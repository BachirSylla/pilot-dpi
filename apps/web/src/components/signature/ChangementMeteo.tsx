import { LIBELLES_METEO, type Meteo } from '@pilot-dpi/contrats';
import { ArrowRight } from 'lucide-react';
import { cn } from '../../lib/utils.ts';
import { PictoMeteo } from './PictoMeteo.tsx';

const FONDS: Record<Meteo, string> = {
  VERT: 'bg-meteo-vert-fond text-meteo-vert-texte',
  ORANGE: 'bg-meteo-orange-fond text-meteo-orange-texte',
  ROUGE: 'bg-meteo-rouge-fond text-meteo-rouge-texte',
};

/** Badge météo seul : pictogramme + libellé, sur le fond de la météo. */
export function BadgeMeteo({
  meteo,
  suffixe,
  className,
}: {
  meteo: Meteo | null;
  suffixe?: string | undefined;
  className?: string;
}) {
  if (!meteo) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-texte-doux',
          className,
        )}
      >
        <PictoMeteo meteo={null} decoratif />
        Météo à renseigner
      </span>
    );
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        FONDS[meteo],
        className,
      )}
    >
      <PictoMeteo meteo={meteo} decoratif />
      {LIBELLES_METEO[meteo]}
      {suffixe && ` ${suffixe}`}
    </span>
  );
}

/**
 * Changement de météo : `[picto] Vert → [picto] Rouge`. L'ancien libellé est barré et
 * atténué ; le fond est celui de la nouvelle météo. Sans changement : badge simple.
 */
export function ChangementMeteo({
  avant,
  apres,
  suffixe,
  className,
}: {
  avant: Meteo | null;
  apres: Meteo | null;
  /** Ex. « depuis le 3 déc. 2026 » */
  suffixe?: string | undefined;
  className?: string;
}) {
  if (!avant || !apres || avant === apres)
    return <BadgeMeteo meteo={apres} suffixe={suffixe} className={className} />;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        FONDS[apres],
        className,
      )}
    >
      <span className="sr-only">
        Météo : {LIBELLES_METEO[avant]} devenue {LIBELLES_METEO[apres]}
      </span>
      <span aria-hidden className="inline-flex items-center gap-1.5">
        <PictoMeteo meteo={avant} decoratif />
        <s className="font-medium text-texte-faible">{LIBELLES_METEO[avant]}</s>
        <ArrowRight className="size-3.5" />
        <PictoMeteo meteo={apres} decoratif />
        {LIBELLES_METEO[apres]}
      </span>
      {suffixe && ` ${suffixe}`}
    </span>
  );
}
