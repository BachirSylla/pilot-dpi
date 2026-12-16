import type { AnomalieImport, NiveauAnomalieImport } from '@pilot-dpi/contrats';
import { Ban, CircleAlert, CircleCheck, CircleHelp } from 'lucide-react';
import { cn } from '../../../lib/utils.ts';

const PRESENTATION: Record<
  NiveauAnomalieImport,
  { icone: typeof Ban; classe: string; libelle: string }
> = {
  CORRIGEE: { icone: CircleCheck, classe: 'text-texte-doux', libelle: 'Corrigé automatiquement' },
  A_COMPLETER: { icone: CircleAlert, classe: 'text-meteo-orange-texte', libelle: 'À compléter' },
  A_DECIDER: { icone: CircleHelp, classe: 'text-accent', libelle: 'À décider' },
  IGNOREE: { icone: Ban, classe: 'text-meteo-rouge-texte', libelle: 'Ligne ignorée' },
};

/** Anomalies d'une ligne : le niveau est porté par l'icône, la couleur et un libellé. */
export function AnomaliesLigne({ anomalies }: { anomalies: AnomalieImport[] }) {
  if (anomalies.length === 0) return <span className="text-xs text-texte-doux">Aucune</span>;
  return (
    <ul className="flex flex-col gap-0.5">
      {anomalies.map((a, i) => {
        const { icone: Icone, classe, libelle } = PRESENTATION[a.niveau];
        return (
          <li key={`${a.code}-${i}`} className={cn('flex items-start gap-1.5 text-xs', classe)}>
            <Icone className="mt-0.5 size-3 shrink-0" aria-label={libelle} />
            <span>{a.message}</span>
          </li>
        );
      })}
    </ul>
  );
}
