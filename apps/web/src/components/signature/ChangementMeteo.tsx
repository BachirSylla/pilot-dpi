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
  taille = 'normale',
  className,
}: {
  avant: Meteo | null;
  apres: Meteo | null;
  /** Ex. « depuis le 3 déc. 2026 » */
  suffixe?: string | undefined;
  /** `grande` : en-tête de l'écran de réunion, lisible à trois mètres */
  taille?: 'normale' | 'grande';
  className?: string;
}) {
  if (taille === 'grande')
    return <ChangementMeteoGrand avant={avant} apres={apres} className={className} />;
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

function ChangementMeteoGrand({
  avant,
  apres,
  className,
}: {
  avant: Meteo | null;
  apres: Meteo | null;
  className?: string | undefined;
}) {
  const change = !!avant && !!apres && avant !== apres;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-3 rounded-l px-5 py-3 whitespace-nowrap',
        apres ? FONDS[apres] : 'bg-surface-2 text-texte-doux',
        className,
      )}
    >
      {change && (
        <span className="sr-only">
          Météo : {LIBELLES_METEO[avant]} devenue {LIBELLES_METEO[apres]}
        </span>
      )}
      {change && (
        <span aria-hidden className="inline-flex items-center gap-3">
          <PictoMeteo meteo={avant} taille="m" decoratif />
          <s className="text-m text-texte-doux">{LIBELLES_METEO[avant]}</s>
          <ArrowRight className="size-5" />
        </span>
      )}
      <span aria-hidden={change} className="inline-flex items-center gap-2.5">
        <PictoMeteo meteo={apres} taille="l" decoratif />
        <span className="font-titre text-xl font-semibold">
          {apres ? LIBELLES_METEO[apres] : 'Météo à renseigner'}
        </span>
      </span>
    </span>
  );
}
