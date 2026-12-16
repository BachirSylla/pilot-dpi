import {
  type ChargePersonne,
  type ElementARegarder,
  LIBELLES_METEO,
  METEOS,
  type PointTendance,
  type RepartitionMeteo,
  STATUTS_PROJET_ACTIF,
  type TableauDeBord,
} from '@pilot-dpi/contrats';
import { ChevronRight, Clock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EtatErreur } from '../../../components/Etats.tsx';
import {
  BarreAvancement,
  Delta,
  PictoMeteo,
  PlaqueCode,
} from '../../../components/signature/index.ts';
import { Button, variantesBouton } from '../../../components/ui/button.tsx';
import { Card } from '../../../components/ui/card.tsx';
import { Skeleton } from '../../../components/ui/skeleton.tsx';
import { messageErreur } from '../../../lib/api.ts';
import {
  dateDuJourIso,
  formaterDateCourte,
  formaterDateHeure,
  formaterMontant,
  formaterPourcent,
  joursEntre,
} from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { BadgeNiveau } from '../../alertes/composants/NiveauAlerte.tsx';
import { useMoi } from '../../auth/api.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { useRelancerRetardataires, useTableauDeBord } from '../api.ts';

const ACTIFS = STATUTS_PROJET_ACTIF.join(',');
const NB_A_REGARDER = 8;

/** Couleurs du graphique : uniquement des tokens (règle d'or n° 6). */
const COULEURS = {
  ligne: 'var(--couleur-accent)',
  remplissage: 'var(--couleur-accent-doux)',
  texte: 'var(--couleur-texte-doux)',
  police: 'var(--police-chiffres)',
};

/**
 * Tableau de bord (F6, docs/02-ecrans-et-parcours.md §2, maquette docs/design) : la
 * prochaine réunion, quatre chiffres clés cliquables, « À regarder en premier »,
 * l'avancement moyen et la charge par personne. Pour un responsable, ses projets d'abord.
 */
export default function Accueil() {
  const { data: moi } = useMoi();
  const coordinateur = usePeut('administrer');
  const tableau = useTableauDeBord();
  const t = tableau.data;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl">Bonjour{moi ? ` ${moi.prenom}` : ''}</h1>
      {tableau.isError && (
        <EtatErreur erreur={tableau.error} reessayer={() => void tableau.refetch()} />
      )}
      {tableau.isPending && <Squelette />}
      {t && (
        <>
          <BandeauReunion t={t} coordinateur={coordinateur} />
          {!coordinateur && <MonPerimetre t={t} />}
          <ChiffresCles t={t} coordinateur={coordinateur} />
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <ARegarder elements={t.aRegarder} alertes={t.alertes.actives} />
            <div className="flex flex-col gap-6">
              <AvancementMoyen tendance={t.tendance} />
              {t.budget && <Budget budget={t.budget} />}
              <Charge charge={t.charge} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Prochaine réunion
// -----------------------------------------------------------------------------

function BandeauReunion({ t, coordinateur }: { t: TableauDeBord; coordinateur: boolean }) {
  const relancer = useRelancerRetardataires();
  const r = t.prochaineReunion;
  if (!r) {
    return coordinateur ? (
      <Card className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <p className="text-s text-texte-doux">Aucune réunion planifiée.</p>
        <Link
          to="/reunions"
          className={variantesBouton({ variante: 'secondaire', taille: 'petite' })}
        >
          Planifier une réunion
        </Link>
      </Card>
    ) : null;
  }
  const jours = joursEntre(dateDuJourIso(), dateDuJourIso(0, new Date(r.date)));
  const quand =
    jours < 0
      ? 'en cours'
      : jours === 0
        ? 'aujourd’hui'
        : jours === 1
          ? 'demain'
          : `dans ${jours} jours`;
  const nb = r.retardataires.length;
  return (
    <section
      aria-label="Prochaine réunion"
      className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-l bg-navigation px-6 py-4 text-texte-inverse"
    >
      <span className="chiffres text-xs tracking-capitales text-navigation-texte uppercase">
        Prochaine réunion
      </span>
      <Link to="/reunions" className="text-l font-semibold hover:underline">
        n° {r.numero} · {formaterDateHeure(r.date)}
      </Link>
      <span className="text-s text-navigation-texte">{quand}</span>
      <span className="ml-auto text-s">
        <span className="chiffres font-semibold">{r.fichesAJour}</span>
        <span className="text-navigation-texte"> / {r.fichesAttendues} fiches à jour</span>
      </span>
      {coordinateur && nb > 0 && (
        <div className="flex items-center gap-3">
          {relancer.isSuccess ? (
            <span role="status" className="text-s">
              {relancer.data.personnes
                ? `Rappel envoyé à ${relancer.data.personnes} personne${relancer.data.personnes > 1 ? 's' : ''}.`
                : 'Déjà relancés aujourd’hui.'}
            </span>
          ) : (
            <Button
              variante="secondaire"
              disabled={relancer.isPending}
              onClick={() => relancer.mutate(r.numero)}
              title={r.retardataires.map((p) => `${p.prenom} ${p.nom} (${p.fiches})`).join(', ')}
            >
              Relancer {nb > 1 ? `les ${nb} retardataires` : 'le retardataire'}
            </Button>
          )}
          {relancer.isError && (
            <span role="alert" className="text-s">
              {messageErreur(relancer.error)}
            </span>
          )}
        </div>
      )}
    </section>
  );
}

// -----------------------------------------------------------------------------
// Pour un responsable ou un membre : son périmètre d'abord
// -----------------------------------------------------------------------------

function MonPerimetre({ t }: { t: TableauDeBord }) {
  const { projets, actionsOuvertes, actionsEnRetard } = t.moi;
  if (!projets.length && !actionsOuvertes) return null;
  const aMettreAJour = projets.filter((p) => !p.ficheAJour).length;
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="flex flex-col gap-3 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-l">Mes projets</h2>
          {aMettreAJour > 0 && (
            <span className="text-s font-semibold text-meteo-orange-texte">
              {aMettreAJour} fiche{aMettreAJour > 1 ? 's' : ''} à mettre à jour
            </span>
          )}
        </div>
        {projets.length ? (
          <ul className="flex flex-col divide-y divide-bordure">
            {projets.map((p) => (
              <li key={p.code}>
                <Link
                  to={`/projets/${p.code}`}
                  className="flex items-center gap-3 py-2.5 hover:bg-surface-2"
                >
                  <PictoMeteo meteo={p.meteo} />
                  <PlaqueCode code={p.code} />
                  <span className="min-w-0 flex-1 truncate font-medium">{p.nom}</span>
                  <span className="chiffres text-s">{formaterPourcent(p.avancement)}</span>
                  <span
                    className={cn(
                      'w-24 text-right text-xs font-semibold',
                      p.ficheAJour ? 'text-meteo-vert-texte' : 'text-meteo-orange-texte',
                    )}
                  >
                    {p.ficheAJour ? 'À jour' : 'À mettre à jour'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-s text-texte-doux">Vous ne portez aucun projet en cours.</p>
        )}
      </Card>
      <Link to="/mes-actions">
        <Card className="flex h-full flex-col gap-2 p-5 transition-colors hover:bg-surface-2">
          <h2 className="text-l">Mes actions</h2>
          <p className="chiffres text-affiche leading-none font-semibold">{actionsOuvertes}</p>
          <p className="text-s text-texte-doux">
            ouverte{actionsOuvertes > 1 ? 's' : ''}
            {actionsEnRetard > 0 && (
              <span className="font-semibold text-meteo-rouge-texte">
                {' '}
                · {actionsEnRetard} en retard
              </span>
            )}
          </p>
        </Card>
      </Link>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Chiffres clés
// -----------------------------------------------------------------------------

function Tuile({ to, titre, children }: { to: string; titre: string; children: ReactNode }) {
  return (
    <Link to={to} className="group">
      <Card className="flex h-full flex-col gap-2 p-5 transition-colors group-hover:bg-surface-2">
        <h2 className="text-s font-normal text-texte-doux">{titre}</h2>
        {children}
      </Card>
    </Link>
  );
}

function ChiffresCles({ t, coordinateur }: { t: TableauDeBord; coordinateur: boolean }) {
  const { projets, alertes, actions, derniereReunion } = t;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Tuile to={`/projets?statut=${ACTIFS}`} titre="Projets actifs">
        <p className="chiffres text-affiche leading-none font-semibold">{projets.actifs}</p>
        <p className="text-s text-texte-doux">
          {derniereReunion && projets.nouveaux > 0 ? (
            <>
              <span className="font-semibold text-nouveau">+{projets.nouveaux}</span> nouveau
              {projets.nouveaux > 1 ? 'x' : ''} depuis la n° {derniereReunion.numero}
            </>
          ) : (
            `sur ${projets.total} projets`
          )}
        </p>
      </Tuile>
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="text-s font-normal text-texte-doux">Météo du portefeuille</h2>
        <BarreMeteo meteo={projets.meteo} />
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {METEOS.map((m) => (
            <li key={m}>
              <Link
                to={`/projets?meteo=${m}&statut=${ACTIFS}`}
                className="inline-flex items-center gap-1.5 rounded-s text-s hover:underline"
                aria-label={`${projets.meteo[m]} projet${projets.meteo[m] > 1 ? 's' : ''} météo ${LIBELLES_METEO[m].toLowerCase()}`}
              >
                <PictoMeteo meteo={m} decoratif />
                <span className="chiffres">{projets.meteo[m]}</span>
              </Link>
            </li>
          ))}
          {projets.meteo.SANS > 0 && (
            <li className="text-s text-texte-doux">{projets.meteo.SANS} sans météo</li>
          )}
        </ul>
      </Card>
      <Tuile to="/alertes" titre="Alertes actives">
        <p className="chiffres text-affiche leading-none font-semibold">{alertes.actives}</p>
        <p className="text-s text-texte-doux">
          {alertes.critiques > 0 ? (
            <span className="font-semibold text-meteo-rouge-texte">
              dont {alertes.critiques} critique{alertes.critiques > 1 ? 's' : ''}
            </span>
          ) : (
            'aucune critique'
          )}
        </p>
      </Tuile>
      <Tuile
        to={coordinateur ? '/mes-actions?vue=toutes' : '/mes-actions'}
        titre="Actions en retard"
      >
        <p className="chiffres text-affiche leading-none font-semibold">{actions.enRetard}</p>
        <p className="text-s text-texte-doux">
          sur {actions.ouvertes} action{actions.ouvertes > 1 ? 's' : ''} ouverte
          {actions.ouvertes > 1 ? 's' : ''}
        </p>
      </Tuile>
    </div>
  );
}

/** Barre empilée vert / orange / rouge (pictogrammes : --meteo-x permis). */
function BarreMeteo({ meteo, className }: { meteo: RepartitionMeteo; className?: string }) {
  const total = METEOS.reduce((s, m) => s + meteo[m], 0);
  const fond = {
    VERT: 'bg-meteo-vert',
    ORANGE: 'bg-meteo-orange',
    ROUGE: 'bg-meteo-rouge',
  } as const;
  return (
    <div
      className={cn('flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-surface-2', className)}
      aria-hidden
    >
      {total > 0 &&
        METEOS.filter((m) => meteo[m] > 0).map((m) => (
          <span key={m} className={fond[m]} style={{ width: `${(meteo[m] / total) * 100}%` }} />
        ))}
    </div>
  );
}

// -----------------------------------------------------------------------------
// À regarder en premier
// -----------------------------------------------------------------------------

function ARegarder({ elements, alertes }: { elements: ElementARegarder[]; alertes: number }) {
  const visibles = elements.slice(0, NB_A_REGARDER);
  return (
    <Card className="flex flex-col gap-2 p-5">
      <h2 className="text-l">À regarder en premier</h2>
      {visibles.length === 0 ? (
        <p className="py-6 text-s text-texte-doux">
          Rien d’urgent : aucun projet rouge, aucune alerte, aucune action en retard.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-bordure">
          {visibles.map((e, i) => (
            <li key={`${e.genre}-${e.code}-${i}`}>
              <Link
                to={e.lien}
                className="flex items-center gap-3 rounded-m px-2 py-3 hover:bg-surface-2"
              >
                {e.genre === 'ACTION' ? (
                  <Clock
                    className={cn(
                      'size-3.5 shrink-0',
                      e.niveau === 'CRITIQUE' ? 'text-meteo-rouge' : 'text-meteo-orange',
                    )}
                    aria-label="Action en retard"
                  />
                ) : (
                  <PictoMeteo meteo={e.meteo} />
                )}
                {e.code ? <PlaqueCode code={e.code} /> : <span className="w-12" />}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{e.titre}</span>
                  <span className="text-s text-texte-doux">
                    {e.raisons.map((r, j) => (j ? minusculeInitiale(r) : r)).join(' · ')}
                  </span>
                </span>
                <BadgeNiveau niveau={e.niveau} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(elements.length > NB_A_REGARDER || alertes > 0) && (
        <Link
          to="/alertes"
          className="mt-1 inline-flex items-center gap-1 self-start text-s font-medium text-accent hover:underline"
        >
          Toutes les alertes ({alertes}) <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </Card>
  );
}

const minusculeInitiale = (texte: string) =>
  /^[A-ZÀ-Ý][a-zà-ÿ’']/.test(texte) ? texte[0]!.toLowerCase() + texte.slice(1) : texte;

// -----------------------------------------------------------------------------
// Avancement moyen, budget, charge
// -----------------------------------------------------------------------------

function AvancementMoyen({ tendance }: { tendance: PointTendance[] }) {
  const actuel = tendance.at(-1)!;
  const premier = tendance[0]!;
  const reunions = tendance.length - 1;
  const etiquette = (p: PointTendance) => (p.numero === null ? 'auj.' : `n° ${p.numero}`);
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="text-l">Avancement moyen</h2>
      <p className="flex items-baseline gap-2">
        <span className="chiffres text-affiche leading-none font-semibold">
          {formaterPourcent(actuel.avancementMoyen)}
        </span>
        {reunions > 0 && (
          <span className="text-s text-texte-doux">
            <Delta valeur={actuel.avancementMoyen - premier.avancementMoyen} /> en {reunions}{' '}
            réunion{reunions > 1 ? 's' : ''}
          </span>
        )}
      </p>
      {reunions > 0 ? (
        <>
          <div className="h-24 w-full" role="img" aria-label="Évolution de l’avancement moyen">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tendance} margin={{ top: 6, right: 6, bottom: 0, left: 6 }}>
                <XAxis dataKey={etiquette} hide />
                <YAxis domain={['dataMin - 5', 'dataMax + 5']} hide />
                <Tooltip
                  formatter={(v) => [formaterPourcent(Number(v)), 'Avancement moyen']}
                  labelFormatter={(_, p) => {
                    const point = p[0]?.payload as PointTendance | undefined;
                    return point ? `${etiquette(point)} · ${formaterDateCourte(point.date)}` : '';
                  }}
                  contentStyle={{ fontFamily: COULEURS.police, borderRadius: 'var(--rayon-m)' }}
                />
                <Area
                  type="monotone"
                  dataKey="avancementMoyen"
                  stroke={COULEURS.ligne}
                  strokeWidth={2}
                  fill={COULEURS.remplissage}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex gap-1" aria-label="Météo réunion après réunion">
            {tendance.map((p) => (
              <div key={p.date} className="flex flex-1 flex-col items-center gap-1">
                <BarreMeteo meteo={p.meteo} className="h-1.5 w-full" />
                <span className="chiffres text-legende text-texte-faible">{etiquette(p)}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="text-s text-texte-doux">
          La tendance apparaîtra après la première réunion clôturée.
        </p>
      )}
    </Card>
  );
}

function Budget({ budget }: { budget: NonNullable<TableauDeBord['budget']> }) {
  const taux = budget.prevu ? Math.round((budget.consomme / budget.prevu) * 100) : 0;
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="text-l">Budget des projets actifs</h2>
      <BarreAvancement
        valeur={Math.min(100, taux)}
        libelle={<span className="text-s text-texte-doux">consommé</span>}
      />
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-s">
        <dt className="text-texte-doux">Prévu</dt>
        <dd className="chiffres text-right">{formaterMontant(budget.prevu)}</dd>
        <dt className="text-texte-doux">Consommé</dt>
        <dd className="chiffres text-right">{formaterMontant(budget.consomme)}</dd>
      </dl>
    </Card>
  );
}

function Charge({ charge }: { charge: ChargePersonne[] }) {
  const max = Math.max(1, ...charge.map((c) => c.projets));
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="text-l">Charge par personne</h2>
      {charge.length === 0 ? (
        <p className="text-s text-texte-doux">Aucun projet ni aucune action attribués.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {charge.map((c) => (
            <li key={c.id}>
              <Link
                to={`/projets?responsableId=${c.id}`}
                className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-3 rounded-s py-1 hover:bg-surface-2"
                title={`${c.projets} projet${c.projets > 1 ? 's' : ''}, ${c.actionsOuvertes} action${c.actionsOuvertes > 1 ? 's' : ''} ouverte${c.actionsOuvertes > 1 ? 's' : ''}`}
              >
                <span className="truncate text-s">
                  {c.prenom} {c.nom}
                </span>
                <span className="h-2 rounded-full bg-surface-2">
                  <span
                    className="block h-2 rounded-full bg-texte"
                    style={{ width: `${(c.projets / max) * 100}%` }}
                  />
                </span>
                <span className="chiffres w-14 text-right text-s">
                  {c.projets}
                  <span className="text-texte-faible"> · {c.actionsOuvertes}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-texte-doux">
        Projets portés · actions ouvertes. Un clic ouvre ses projets.
      </p>
    </Card>
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <Skeleton className="h-16 w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  );
}
