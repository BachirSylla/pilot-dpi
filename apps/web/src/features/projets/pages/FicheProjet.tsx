import {
  LIBELLES_ANOMALIE_FICHE,
  LIBELLES_PRIORITE,
  nomComplet,
  peutMettreAJourProjet,
  type ProjetDetail,
} from '@pilot-dpi/contrats';
import { CheckCircle2, ChevronRight, CircleAlert, Pencil, RefreshCw, Users } from 'lucide-react';
import { lazy, type ReactNode, Suspense, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { EtatErreur, SqueletteListe } from '../../../components/Etats.tsx';
import { SectionCarte } from '../../../components/SectionCarte.tsx';
import {
  BarreAvancement,
  ChangementMeteo,
  Delta,
  PlaqueCode,
} from '../../../components/signature/index.ts';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Card } from '../../../components/ui/card.tsx';
import {
  formaterDate,
  formaterJourRelatif,
  formaterMontant,
  formaterRelatif,
} from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useMoi } from '../../auth/api.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { BlocagesProjet } from '../../blocages/composants/BlocagesProjet.tsx';
import { useProjet } from '../api.ts';
import { BadgeStatut, IndicateurFiche } from '../composants/Badges.tsx';
import { GererResponsables } from '../composants/GererResponsables.tsx';
import { Jalons } from '../composants/Jalons.tsx';
import { ModifierInformations } from '../composants/ModifierInformations.tsx';
import { PanneauMiseAJour } from '../composants/PanneauMiseAJour.tsx';
import { Risques } from '../composants/Risques.tsx';
import { ecartJours } from '../mouvement.ts';

// Chargé à la demande : le graphique (Recharts) ne pèse que sur l'onglet Historique
const OngletHistorique = lazy(() =>
  import('../../historique/composants/OngletHistorique.tsx').then((m) => ({
    default: m.OngletHistorique,
  })),
);

function Info({ libelle, children }: { libelle: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs text-texte-doux">{libelle}</dt>
      <dd className="text-s font-medium">{children}</dd>
    </div>
  );
}

const ONGLETS = [
  { id: 'apercu', libelle: 'Vue d’ensemble' },
  { id: 'historique', libelle: 'Historique' },
] as const;
type Onglet = (typeof ONGLETS)[number]['id'];
type PanneauOuvert = 'maj' | 'informations' | 'responsables' | null;

/** Fiche projet (écran 4) : en-tête avec le mouvement, vue d'ensemble, historique. */
export default function FicheProjet() {
  const { code = '' } = useParams();
  const projet = useProjet(code);
  const { data: moi } = useMoi();
  const voirBudget = usePeut('voirBudget');
  const estCoordinateur = usePeut('modifierInformationsProjet');
  const [parametres, setParametres] = useSearchParams();
  const onglet: Onglet = parametres.get('onglet') === 'historique' ? 'historique' : 'apercu';
  const [panneau, setPanneau] = useState<PanneauOuvert>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (projet.isPending) return <SqueletteListe lignes={6} />;
  if (projet.isError) {
    return (
      <div className="flex flex-col gap-4">
        <FilAriane code={code.toUpperCase()} />
        <EtatErreur erreur={projet.error} reessayer={() => void projet.refetch()} />
      </div>
    );
  }
  const p: ProjetDetail = projet.data;
  const modifiable =
    !!moi &&
    peutMettreAJourProjet(
      moi,
      p.responsables.map((r) => r.id),
    );
  const avant = p.depuisDerniereReunion;
  const glissement = ecartJours(avant?.dateFinPrevue, p.dateFinPrevue);
  const fermer = () => setPanneau(null);

  return (
    <div className="flex flex-col gap-6 pb-20 md:pb-0">
      <FilAriane code={p.code} />
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <PlaqueCode code={p.code} taille="m" />
          <BadgeStatut statut={p.statut} />
          <ChangementMeteo
            avant={avant?.meteo ?? null}
            apres={p.meteo}
            suffixe={
              p.meteo && p.meteoDepuis ? `depuis ${formaterJourRelatif(p.meteoDepuis)}` : undefined
            }
          />
          {p.nouveau && <Badge variante="nouveau">Nouveau</Badge>}
          <IndicateurFiche anomalies={p.anomalies} ficheAJour={p.ficheAJour} />
          <span className="text-xs text-texte-doux">
            Mis à jour {formaterRelatif(p.derniereMiseAJour)}
            {p.derniereMiseAJourPar && ` par ${nomComplet(p.derniereMiseAJourPar)}`}
          </span>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-xl md:text-2xl">{p.nom}</h1>
          <div className="flex flex-wrap gap-2">
            {estCoordinateur && (
              <>
                <Button
                  variante="secondaire"
                  taille="petite"
                  onClick={() => setPanneau('responsables')}
                >
                  <Users aria-hidden /> Responsables
                </Button>
                <Button
                  variante="secondaire"
                  taille="petite"
                  onClick={() => setPanneau('informations')}
                >
                  <Pencil aria-hidden /> Informations
                </Button>
              </>
            )}
            {modifiable && (
              <Button className="hidden md:inline-flex" onClick={() => setPanneau('maj')}>
                <RefreshCw aria-hidden /> Mettre à jour
              </Button>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
          <Info libelle="Client">{p.client?.nom ?? '—'}</Info>
          <Info libelle="Responsables">
            {p.responsables.length ? p.responsables.map(nomComplet).join(' · ') : 'À désigner'}
          </Info>
          <Info libelle="Période">
            <span className="chiffres">
              {formaterDate(p.dateDebut)} → {formaterDate(p.dateFinPrevue)}
            </span>
            {glissement && <Delta valeur={glissement} unite="jours" className="ml-2" />}
          </Info>
          <Info libelle="Priorité">{LIBELLES_PRIORITE[p.priorite]}</Info>
        </dl>

        <BarreAvancement
          className="max-w-3xl"
          libelle="Avancement"
          valeur={p.avancement}
          ancienne={avant?.avancement ?? null}
          precision={
            p.derniereReunion ? `depuis la n° ${p.derniereReunion.reunionNumero}` : undefined
          }
        />
      </header>

      {message && (
        <Alert variante="succes">
          <CheckCircle2 aria-hidden />
          <p>{message}</p>
        </Alert>
      )}

      {p.anomalies.length > 0 && (
        <Alert variante="attention">
          <CircleAlert aria-hidden />
          <div>
            <p className="font-semibold">Fiche à compléter</p>
            <ul className="list-inside list-disc">
              {p.anomalies.map((a) => (
                <li key={a}>{LIBELLES_ANOMALIE_FICHE[a]}</li>
              ))}
            </ul>
          </div>
        </Alert>
      )}

      <div
        role="tablist"
        aria-label="Sections de la fiche"
        className="flex gap-2 border-b border-bordure"
      >
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            role="tab"
            type="button"
            id={`onglet-${o.id}`}
            aria-selected={onglet === o.id}
            aria-controls={`panneau-${o.id}`}
            onClick={() =>
              setParametres(o.id === 'apercu' ? {} : { onglet: o.id }, { replace: true })
            }
            className={cn(
              '-mb-px min-h-11 border-b-2 px-3.5 text-s transition-colors',
              onglet === o.id
                ? 'border-accent font-semibold text-texte'
                : 'border-transparent text-texte-doux hover:text-texte',
            )}
          >
            {o.libelle}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panneau-${onglet}`} aria-labelledby={`onglet-${onglet}`}>
        {onglet === 'historique' ? (
          <Suspense fallback={<SqueletteListe lignes={5} />}>
            <OngletHistorique code={p.code} />
          </Suspense>
        ) : (
          <div className="flex flex-col gap-4">
            <Jalons projet={p} modifiable={modifiable} />

            <Card className="flex flex-col gap-2 p-5">
              <h2 className="etiquette font-texte">Fait marquant</h2>
              <p className="text-m leading-relaxed whitespace-pre-line">
                {p.faitMarquant ?? 'Aucun fait marquant.'}
              </p>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <BlocagesProjet projet={p} modifiable={modifiable} />
              <Risques projet={p} modifiable={modifiable} />
              <SectionCarte
                titre="Actions ouvertes"
                vide="Aucune action ouverte."
                nombre={p.actionsOuvertes.length}
              >
                {p.actionsOuvertes.length > 0 && (
                  <ul className="flex flex-col divide-y divide-bordure">
                    {p.actionsOuvertes.map((a) => (
                      <li key={a.id} className="flex flex-col gap-0.5 py-2.5 text-s">
                        <span className="font-semibold">{a.libelle}</span>
                        <span className="text-xs text-texte-doux">
                          {nomComplet(a.responsable)} · échéance{' '}
                          <span className="chiffres">{formaterDate(a.echeance)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCarte>
              <Card className="p-5">
                <h2 className="etiquette mb-3 font-texte">Informations</h2>
                <dl className="grid grid-cols-2 gap-4">
                  <Info libelle="Fin réelle">
                    <span className="chiffres">{formaterDate(p.dateFinReelle)}</span>
                  </Info>
                  <Info libelle="Charge estimée">
                    {p.chargeEstimeeJH === null ? '—' : `${p.chargeEstimeeJH} j/h`}
                  </Info>
                  {voirBudget && (
                    <>
                      <Info libelle="Budget prévu">
                        <span className="chiffres">{formaterMontant(p.budgetPrevu)}</span>
                      </Info>
                      <Info libelle="Budget consommé">
                        <span className="chiffres">{formaterMontant(p.budgetConsomme)}</span>
                      </Info>
                    </>
                  )}
                </dl>
              </Card>
            </div>
          </div>
        )}
      </div>

      {modifiable && (
        // Sur mobile : bouton fixe en bas, sous le pouce (au-dessus de la barre d'onglets)
        <div className="fixed inset-x-0 bottom-14 z-10 p-3 md:hidden">
          <Button className="h-12 w-full" onClick={() => setPanneau('maj')}>
            <RefreshCw aria-hidden /> Mettre à jour ma fiche
          </Button>
        </div>
      )}

      {modifiable && (
        <PanneauMiseAJour
          projet={p}
          ouvert={panneau === 'maj'}
          onFermer={fermer}
          onEnregistre={setMessage}
        />
      )}
      {estCoordinateur && (
        <>
          <ModifierInformations
            projet={p}
            ouvert={panneau === 'informations'}
            onFermer={fermer}
            onEnregistre={setMessage}
          />
          <GererResponsables
            projet={p}
            ouvert={panneau === 'responsables'}
            onFermer={fermer}
            onEnregistre={setMessage}
          />
        </>
      )}
    </div>
  );
}

function FilAriane({ code }: { code: string }) {
  return (
    <nav aria-label="Fil d’Ariane" className="text-s text-texte-doux">
      <ol className="flex items-center gap-1.5">
        <li>
          <Link to="/projets" className="hover:text-texte hover:underline">
            Projets
          </Link>
        </li>
        <li aria-hidden>
          <ChevronRight className="size-3.5" />
        </li>
        <li aria-current="page" className="chiffres text-texte">
          {code}
        </li>
      </ol>
    </nav>
  );
}
