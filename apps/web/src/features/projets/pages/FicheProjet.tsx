import {
  LIBELLES_ANOMALIE_FICHE,
  LIBELLES_PRIORITE,
  nomComplet,
  type ProjetDetail,
} from '@pilot-dpi/contrats';
import { ArrowLeft, CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { EtatErreur, SqueletteListe } from '../../../components/Etats.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { variantesBouton } from '../../../components/ui/button.tsx';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card.tsx';
import { formaterDate, formaterMontant, formaterRelatif } from '../../../lib/formats.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { useProjet } from '../api.ts';
import { BadgeMeteo, BadgeStatut, BarreAvancement } from '../composants/Badges.tsx';

function Info({ libelle, children }: { libelle: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-texte-doux">{libelle}</dt>
      <dd className="text-s">{children}</dd>
    </div>
  );
}

function Section({
  titre,
  vide,
  children,
}: {
  titre: string;
  vide: string;
  children: ReactNode[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-m">{titre}</CardTitle>
      </CardHeader>
      <CardContent>
        {children.length ? (
          <ul className="flex flex-col divide-y divide-bordure">{children}</ul>
        ) : (
          <p className="text-s text-texte-doux">{vide}</p>
        )}
      </CardContent>
    </Card>
  );
}

/** Fiche projet en lecture seule (étape 1). La mise à jour arrive à l'étape 2. */
export default function FicheProjet() {
  const { code = '' } = useParams();
  const projet = useProjet(code);
  const voirBudget = usePeut('voirBudget');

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

  return (
    <div className="flex flex-col gap-4">
      <Retour />
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-chiffres text-s text-texte-doux">{p.code}</span>
          <BadgeStatut statut={p.statut} />
          <BadgeMeteo meteo={p.meteo} />
          <Badge>Priorité {LIBELLES_PRIORITE[p.priorite].toLowerCase()}</Badge>
        </div>
        <h1 className="text-2xl font-semibold">{p.nom}</h1>
        <div className="max-w-md">
          <BarreAvancement valeur={p.avancement} />
        </div>
      </header>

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

      <Card>
        <CardContent className="pt-5">
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Info libelle="Client">{p.client?.nom ?? '—'}</Info>
            <Info libelle="Responsable principal">
              {p.responsables.find((r) => r.principal)
                ? nomComplet(p.responsables.find((r) => r.principal)!)
                : '—'}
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
          <p className="text-s whitespace-pre-line">{p.faitMarquant ?? 'Aucun fait marquant.'}</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Section titre="Jalons" vide="Aucun jalon.">
          {p.jalons.map((j) => (
            <li key={j.id} className="flex justify-between gap-2 py-2 text-s">
              <span>{j.libelle}</span>
              <span className="text-texte-doux">{formaterDate(j.dateFinPrevue)}</span>
            </li>
          ))}
        </Section>
        <Section titre="Actions ouvertes" vide="Aucune action ouverte.">
          {p.actionsOuvertes.map((a) => (
            <li key={a.id} className="flex flex-col py-2 text-s">
              <span>{a.libelle}</span>
              <span className="text-xs text-texte-doux">
                {a.responsable} · échéance {formaterDate(a.echeance)}
              </span>
            </li>
          ))}
        </Section>
        <Section titre="Risques ouverts" vide="Aucun risque ouvert.">
          {p.risquesOuverts.map((r) => (
            <li key={r.id} className="py-2 text-s">
              {r.libelle}
            </li>
          ))}
        </Section>
        <Section titre="Blocages ouverts" vide="Aucun blocage ouvert.">
          {p.blocagesOuverts.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-2 py-2 text-s">
              <span>{b.libelle}</span>
              {b.transverse && <Badge>Transverse</Badge>}
            </li>
          ))}
        </Section>
      </div>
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
