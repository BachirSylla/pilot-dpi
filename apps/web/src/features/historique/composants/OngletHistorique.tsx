import { type EvenementHistorique, nomComplet, type PointAvancement } from '@pilot-dpi/contrats';
import { History } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EtatErreur, EtatVide, SqueletteListe } from '../../../components/Etats.tsx';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card.tsx';
import { formaterDate, formaterPourcent, formaterRelatif } from '../../../lib/formats.ts';
import { useHistorique } from '../api.ts';
import { decrireChangement, titreEvenement } from '../formats.ts';

/** Couleurs du graphique : uniquement des tokens (règle d'or n° 6). */
const COULEURS = {
  ligne: 'var(--couleur-accent)',
  grille: 'var(--couleur-bordure)',
  texte: 'var(--couleur-texte-doux)',
  fond: 'var(--couleur-surface)',
};

function GraphiqueAvancement({ courbe }: { courbe: PointAvancement[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-m">Avancement réunion après réunion</CardTitle>
      </CardHeader>
      <CardContent>
        {courbe.length < 2 ? (
          <p className="text-s text-texte-doux">
            La courbe apparaîtra après la première réunion clôturée.
          </p>
        ) : (
          <div className="h-56 w-full" role="img" aria-label="Graphique de l’avancement">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={courbe} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid stroke={COULEURS.grille} strokeDasharray="3 3" />
                <XAxis
                  dataKey="libelle"
                  tick={{ fill: COULEURS.texte, fontSize: 'var(--taille-xs)' }}
                  stroke={COULEURS.grille}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: COULEURS.texte, fontSize: 'var(--taille-xs)' }}
                  stroke={COULEURS.grille}
                  tickFormatter={(v: number) => `${v}`}
                />
                <Tooltip
                  formatter={(v) => [formaterPourcent(Number(v)), 'Avancement']}
                  labelFormatter={(libelle, points) => {
                    const point = points[0]?.payload as PointAvancement | undefined;
                    return point
                      ? `${String(libelle)} · ${formaterDate(point.date)}`
                      : String(libelle);
                  }}
                  contentStyle={{
                    background: COULEURS.fond,
                    borderColor: COULEURS.grille,
                    fontSize: 'var(--taille-xs)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="avancement"
                  stroke={COULEURS.ligne}
                  strokeWidth={2}
                  dot={{ r: 3, fill: COULEURS.ligne }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        {courbe.length > 0 && (
          <table className="sr-only">
            <caption>Avancement par réunion</caption>
            <tbody>
              {courbe.map((p) => (
                <tr key={`${p.libelle}-${p.date}`}>
                  <th scope="row">{p.libelle}</th>
                  <td>{formaterPourcent(p.avancement)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

function Evenement({ evenement: e }: { evenement: EvenementHistorique }) {
  const creation = e.operation === 'CREATION';
  return (
    <li className="flex flex-col gap-1 py-3">
      <p className="text-s font-medium">{titreEvenement(e)}</p>
      {e.changements.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {e.changements.map((c) => (
            <li key={c.champ} className="text-s break-words whitespace-pre-line">
              {decrireChangement(c, creation)}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-texte-doux">
        {e.auteur ? nomComplet(e.auteur) : 'Système'} ·{' '}
        <time dateTime={e.date} title={new Date(e.date).toLocaleString('fr-FR')}>
          {formaterRelatif(e.date)}
        </time>
      </p>
    </li>
  );
}

/** Onglet « Historique » de la fiche (F7) : qui a changé quoi, quand, avant et après. */
export function OngletHistorique({ code }: { code: string }) {
  const historique = useHistorique(code);
  if (historique.isPending) return <SqueletteListe lignes={5} />;
  if (historique.isError) {
    return <EtatErreur erreur={historique.error} reessayer={() => void historique.refetch()} />;
  }
  const { evenements, courbe } = historique.data;
  return (
    <div className="flex flex-col gap-4">
      <GraphiqueAvancement courbe={courbe} />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-m">
            <History className="size-4" aria-hidden /> Chronologie
          </CardTitle>
        </CardHeader>
        <CardContent>
          {evenements.length === 0 ? (
            <EtatVide titre="Aucune modification enregistrée." />
          ) : (
            <ol className="flex flex-col divide-y divide-bordure">
              {evenements.map((e) => (
                <Evenement key={e.id} evenement={e} />
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
