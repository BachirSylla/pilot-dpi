import {
  LIBELLES_ANOMALIE_FICHE,
  LIBELLES_STATUT_PROJET,
  type CodeAnomalieFiche,
  type StatutProjet,
} from '@pilot-dpi/contrats';
import { CircleAlert } from 'lucide-react';
import { Badge } from '../../../components/ui/badge.tsx';

export { BadgeMeteo, BarreAvancement } from '../../../components/signature/index.ts';

export function BadgeStatut({ statut }: { statut: StatutProjet }) {
  return <Badge variante="neutre">{LIBELLES_STATUT_PROJET[statut]}</Badge>;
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
    <Badge variante="accent">Fiche à jour</Badge>
  ) : (
    <Badge variante="neutre">Fiche à mettre à jour</Badge>
  );
}
