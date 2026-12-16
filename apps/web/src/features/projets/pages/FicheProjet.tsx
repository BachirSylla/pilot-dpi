import {
  LIBELLES_ANOMALIE_FICHE,
  LIBELLES_PRIORITE,
  nomComplet,
  peutMettreAJourProjet,
  type ProjetDetail,
} from '@pilot-dpi/contrats';
import { ArrowLeft, CheckCircle2, CircleAlert, Pencil, RefreshCw, Users } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { EtatErreur, SqueletteListe } from '../../../components/Etats.tsx';
import { SectionCarte } from '../../../components/SectionCarte.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button, variantesBouton } from '../../../components/ui/button.tsx';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card.tsx';
import { formaterDate, formaterMontant, formaterRelatif } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useMoi } from '../../auth/api.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { BlocagesProjet } from '../../blocages/composants/BlocagesProjet.tsx';
import { OngletHistorique } from '../../historique/composants/OngletHistorique.tsx';
import { useProjet } from '../api.ts';
import {
  BadgeMeteo,
  BadgeStatut,
  BarreAvancement,
  IndicateurFiche,
} from '../composants/Badges.tsx';
import { GererResponsables } from '../composants/GererResponsables.tsx';
import { Jalons } from '../composants/Jalons.tsx';
import { ModifierInformations } from '../composants/ModifierInformations.tsx';
import { PanneauMiseAJour } from '../composants/PanneauMiseAJour.tsx';
import { Risques } from '../composants/Risques.tsx';

function Info({ libelle, children }: { libelle: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-texte-doux">{libelle}</dt>
      <dd className="text-s">{children}</dd>
    </div>
  );
}

const ONGLETS = [
  { id: 'apercu', libelle: 'Vue d’ensemble' },
  { id: 'historique', libelle: 'Historique' },
] as const;
type Onglet = (typeof ONGLETS)[number]['id'];
type PanneauOuvert = 'maj' | 'informations' | 'responsables' | null;

/** Fiche projet (écran 4) : en-tête, mise à jour, vue d'ensemble, historique. */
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
        <Retour />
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
  const principal = p.responsables.find((r) => r.principal);
  const fermer = () => setPanneau(null);

  return (
    <div className="flex flex-col gap-4 pb-20 md:pb-0">
      <Retour />
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-chiffres text-s text-texte-doux">{p.code}</span>
          <BadgeStatut statut={p.statut} />
          <BadgeMeteo meteo={p.meteo} />
          <Badge>Priorité {LIBELLES_PRIORITE[p.priorite].toLowerCase()}</Badge>
          <IndicateurFiche anomalies={p.anomalies} ficheAJour={p.ficheAJour} />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl font-semibold">{p.nom}</h1>
          <div className="flex flex-wrap gap-2">
            {estCoordinateur && (
              <>
                <Button
                  variante="contour"
                  taille="petite"
                  onClick={() => setPanneau('responsables')}
                >
                  <Users aria-hidden /> Responsables
                </Button>
                <Button
                  variante="contour"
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
        <div className="max-w-md">
          <BarreAvancement valeur={p.avancement} />
        </div>
        <p className="text-xs text-texte-doux">
          Fiche validée {formaterRelatif(p.derniereMiseAJour)}
          {p.derniereReunion &&
            ` · réunion n° ${p.derniereReunion.reunionNumero} du ${formaterDate(p.derniereReunion.reunionDate)}`}
        </p>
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
            <p className="font-medium">Fiche à compléter</p>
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
        className="flex gap-1 border-b border-bordure"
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
              '-mb-px border-b-2 px-3 py-2 text-s font-medium',
              onglet === o.id
                ? 'border-accent text-accent'
                : 'border-transparent text-texte-doux hover:text-texte',
            )}
          >
            {o.libelle}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panneau-${onglet}`} aria-labelledby={`onglet-${onglet}`}>
        {onglet === 'historique' ? (
          <OngletHistorique code={p.code} />
        ) : (
          <div className="flex flex-col gap-4">
            <Card>
              <CardContent className="pt-5">
                <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <Info libelle="Client">{p.client?.nom ?? '—'}</Info>
                  <Info libelle="Responsable principal">
                    {principal ? nomComplet(principal) : '—'}
                  </Info>
                  <Info libelle="Co-responsables">
                    {p.responsables
                      .filter((r) => !r.principal)
                      .map(nomComplet)
                      .join(', ') || '—'}
                  </Info>
                  <Info libelle="Dernière mise à jour">{formaterRelatif(p.derniereMiseAJour)}</Info>
                  <Info libelle="Début">{formaterDate(p.dateDebut)}</Info>
                  <Info libelle="Fin prévue">{formaterDate(p.dateFinPrevue)}</Info>
                  <Info libelle="Fin réelle">{formaterDate(p.dateFinReelle)}</Info>
                  <Info libelle="Charge estimée">
                    {p.chargeEstimeeJH === null ? '—' : `${p.chargeEstimeeJH} j/h`}
                  </Info>
                  {voirBudget && (
                    <>
                      <Info libelle="Budget prévu">{formaterMontant(p.budgetPrevu)}</Info>
                      <Info libelle="Budget consommé">{formaterMontant(p.budgetConsomme)}</Info>
                    </>
                  )}
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-m">Fait marquant</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-s whitespace-pre-line">
                  {p.faitMarquant ?? 'Aucun fait marquant.'}
                </p>
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Jalons projet={p} modifiable={modifiable} />
              <SectionCarte
                titre="Actions ouvertes"
                vide="Aucune action ouverte."
                nombre={p.actionsOuvertes.length}
              >
                {p.actionsOuvertes.length > 0 && (
                  <ul className="flex flex-col divide-y divide-bordure">
                    {p.actionsOuvertes.map((a) => (
                      <li key={a.id} className="flex flex-col py-2 text-s">
                        <span>{a.libelle}</span>
                        <span className="text-xs text-texte-doux">
                          {nomComplet(a.responsable)} · échéance {formaterDate(a.echeance)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCarte>
              <Risques projet={p} modifiable={modifiable} />
              <BlocagesProjet projet={p} modifiable={modifiable} />
            </div>
          </div>
        )}
      </div>

      {modifiable && (
        // Sur mobile : bouton fixe en bas, sous le pouce (au-dessus de la barre de navigation)
        <div className="fixed inset-x-0 bottom-16 z-10 p-3 md:hidden">
          <Button className="h-12 w-full shadow-2" onClick={() => setPanneau('maj')}>
            <RefreshCw aria-hidden /> Mettre à jour la fiche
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

function Retour() {
  return (
    <Link
      to="/projets"
      className={variantesBouton({
        variante: 'discret',
        taille: 'petite',
        className: 'self-start',
      })}
    >
      <ArrowLeft aria-hidden /> Tous les projets
    </Link>
  );
}
