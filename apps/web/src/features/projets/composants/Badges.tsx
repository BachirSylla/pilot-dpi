import {
  LIBELLES_ANOMALIE_FICHE,
  LIBELLES_METEO,
  LIBELLES_STATUT_PROJET,
  type CodeAnomalieFiche,
  type Meteo,
  type StatutProjet,
} from '@pilot-dpi/contrats';
import { AlertTriangle, CheckCircle2, Circle, CircleAlert, OctagonAlert } from 'lucide-react';
import { Badge } from '../../../components/ui/badge.tsx';
import { formaterPourcent } from '../../../lib/formats.ts';

/** Météo : la gravité est portée par l'icône ET la couleur, jamais par la couleur seule. */
export function BadgeMeteo({ meteo }: { meteo: Meteo | null }) {
  if (!meteo) {
    return <span className="text-xs text-texte-doux">Non renseignée</span>;
  }
  const Icone = { VERT: Circle, ORANGE: AlertTriangle, ROUGE: OctagonAlert }[meteo];
  const variante = ({ VERT: 'vert', ORANGE: 'orange', ROUGE: 'rouge' } as const)[meteo];
  return (
    <Badge variante={variante}>
      <Icone aria-hidden />
      {LIBELLES_METEO[meteo]}
    </Badge>
  );
}

export function BadgeStatut({ statut }: { statut: StatutProjet }) {
  return <Badge variante="neutre">{LIBELLES_STATUT_PROJET[statut]}</Badge>;
}

export function BarreAvancement({ valeur }: { valeur: number }) {
  return (
    <div className="flex min-w-28 items-center gap-2">
      <div
        role="progressbar"
        aria-valuenow={valeur}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Avancement"
        className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${valeur}%` }} />
      </div>
      <span className="w-11 text-right text-xs tabular-nums">{formaterPourcent(valeur)}</span>
    </div>
  );
}

/** Ce qu'il reste à compléter sur la fiche (après un import par exemple). */
export function IndicateurFiche({
  anomalies,
  ficheAJour,
}: {
  anomalies: CodeAnomalieFiche[];
  ficheAJour: boolean;
}) {
  if (anomalies.length > 0) {
    return (
      <Badge variante="orange" title={anomalies.map((a) => LIBELLES_ANOMALIE_FICHE[a]).join('\n')}>
        <CircleAlert aria-hidden />
        {anomalies.length} à compléter
      </Badge>
    );
  }
  return ficheAJour ? (
    <Badge variante="vert">
      <CheckCircle2 aria-hidden />À jour
    </Badge>
  ) : (
    <Badge variante="neutre">À mettre à jour</Badge>
  );
}
