import {
  type ChangementHistorique,
  type EvenementHistorique,
  type Meteo,
  nomComplet,
  type PointAvancement,
} from '@pilot-dpi/contrats';
import { History } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EtatErreur, EtatVide, SqueletteListe } from '../../../components/Etats.tsx';
import { Delta, PictoMeteo } from '../../../components/signature/index.ts';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card.tsx';
import { formaterDate, formaterPourcent, formaterRelatif } from '../../../lib/formats.ts';
import { useHistorique } from '../api.ts';
import { decrireChangement, formaterValeur, titreEvenement } from '../formats.ts';

/** Couleurs du graphique : uniquement des tokens (règle d'or n° 6). */
const COULEURS = {
  ligne: 'var(--couleur-accent)',
  grille: 'var(--couleur-bordure)',
  texte: 'var(--couleur-texte-doux)',
  fond: 'var(--couleur-surface)',
  remplissage: 'var(--couleur-accent-doux)',
  police: 'var(--police-chiffres)',
};

function GraphiqueAvancement({ courbe }: { courbe: PointAvancement[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="etiquette font-texte text-legende">
          Avancement réunion après réunion
        </CardTitle>
      </CardHeader>
      <CardContent>
        {courbe.length < 2 ? (
          <p className="text-s text-texte-doux">
            La courbe apparaîtra après la première réunion clôturée.
          </p>
        ) : (
          <div className="h-56 w-full" role="img" aria-label="Graphique de l’avancement">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={courbe} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid stroke={COULEURS.grille} vertical={false} />
                <XAxis
                  dataKey="libelle"
                  tick={{
                    fill: COULEURS.texte,
                    fontSize: 'var(--taille-legende)',
                    fontFamily: COULEURS.police,
                  }}
                  stroke={COULEURS.grille}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{
                    fill: COULEURS.texte,
                    fontSize: 'var(--taille-legende)',
                    fontFamily: COULEURS.police,
                  }}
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
                <Area
                  type="monotone"
                  fill={COULEURS.remplissage}
                  fillOpacity={1}
                  dataKey="avancement"
                  stroke={COULEURS.ligne}
                  strokeWidth={2}
                  dot={{ r: 3, fill: COULEURS.ligne }}
                  isAnimationActive={false}
                />
              </AreaChart>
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

/**
 * Une ligne de changement. L'avancement montre son écart (+18), la météo ses
 * pictogrammes : le texte reste « Météo : Vert → Rouge » pour les lecteurs d'écran.
 */
function Changement({
  changement: c,
  creation,
}: {
  changement: ChangementHistorique;
  creation: boolean;
}) {
  if (!creation && c.type === 'meteo') {
    const avant = c.avant as Meteo | null;
    const apres = c.apres as Meteo | null;
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        {c.libelle} : {avant && <PictoMeteo meteo={avant} decoratif />}
        <span className={avant ? 'text-texte-doux' : undefined}>
          {formaterValeur(c.type, c.avant)}
        </span>{' '}
        → {apres && <PictoMeteo meteo={apres} decoratif />}
        <span className="font-semibold">{formaterValeur(c.type, c.apres)}</span>
      </span>
    );
  }
  if (!creation && c.type === 'pourcentage' && c.avant !== null && c.apres !== null) {
    return (
      <span>
        {decrireChangement(c)}{' '}
        <Delta valeur={Number(c.apres) - Number(c.avant)} className="text-xs" />
      </span>
    );
  }
  return <>{decrireChangement(c, creation)}</>;
}

function Evenement({ evenement: e }: { evenement: EvenementHistorique }) {
  const creation = e.operation === 'CREATION';
  return (
    <li className="flex flex-col gap-1 py-3">
      <p className="text-s font-semibold">{titreEvenement(e)}</p>
      {e.changements.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {e.changements.map((c) => (
            <li key={c.champ} className="text-s break-words whitespace-pre-line">
              <Changement changement={c} creation={creation} />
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
          <CardTitle className="etiquette flex items-center gap-2 font-texte text-legende">
            <History className="size-3.5" aria-hidden /> Chronologie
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
