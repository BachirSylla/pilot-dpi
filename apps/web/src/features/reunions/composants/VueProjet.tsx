import {
  type ActionDetail,
  type CreerActionReunion,
  type DecisionDetail,
  nomComplet,
  type ProjetEnSeance,
} from '@pilot-dpi/contrats';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  BarreAvancement,
  ChangementMeteo,
  Delta,
  PlaqueCode,
} from '../../../components/signature/index.ts';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button } from '../../../components/ui/button.tsx';
import {
  dateDuJourIso,
  formaterDateCourte,
  formaterPourcent,
  joursEntre,
} from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { cheminNotes } from '../contexte.ts';
import { ZoneNotes } from './ZoneNotes.tsx';
import { SaisieAction, SaisieDecision } from './SaisieRapide.tsx';

export type Saisie = 'decision' | 'action' | null;

/** Le projet passé en revue : ce qui a changé, puis la saisie (docs/design, écran de réunion). */
export function VueProjet({
  projet: p,
  numero,
  modifiable,
  traite,
  decisions,
  actions,
  saisie,
  setSaisie,
  prochaineReunion,
  onCreerDecision,
  onSupprimerDecision,
  onCreerAction,
  onSupprimerAction,
  pied,
}: {
  projet: ProjetEnSeance;
  numero: number;
  modifiable: boolean;
  traite: boolean;
  decisions: DecisionDetail[];
  actions: ActionDetail[];
  saisie: Saisie;
  setSaisie: (s: Saisie) => void;
  prochaineReunion: string | null;
  onCreerDecision: (libelle: string) => Promise<unknown>;
  onSupprimerDecision: (id: string) => void;
  onCreerAction: (action: Omit<CreerActionReunion, 'projet'>) => Promise<unknown>;
  onSupprimerAction: (id: string) => void;
  pied: ReactNode;
}) {
  const principal = p.responsables.find((r) => r.principal);
  const co = p.responsables.filter((r) => !r.principal);
  const contexte = [
    p.client,
    principal && nomComplet(principal),
    co.length ? `co : ${co.map(nomComplet).join(', ')}` : null,
  ].filter(Boolean);

  return (
    <article aria-labelledby={`titre-${p.code}`} className="flex flex-1 flex-col gap-7">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <PlaqueCode code={p.code} taille="m" />
            {p.nouveau && <Badge variante="nouveau">Nouveau</Badge>}
            {traite && <Badge variante="neutre">Traité</Badge>}
            <span className="text-s text-texte-doux">{contexte.join(' · ')}</span>
          </div>
          <h1
            id={`titre-${p.code}`}
            className="text-2xl leading-none tracking-titre xl:text-affiche"
          >
            {p.nom}
          </h1>
        </div>
        <ChangementMeteo avant={p.avant?.meteo ?? null} apres={p.etat.meteo} taille="grande" />
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <CarteChiffre titre="Avancement">
          <div className="chiffres flex items-baseline gap-2.5">
            {p.avant && p.ecartAvancement !== 0 && (
              <span className="text-l text-texte-faible">{p.avant.avancement} →</span>
            )}
            <span className="text-2xl leading-none font-semibold">
              {formaterPourcent(p.etat.avancement)}
            </span>
            {p.ecartAvancement !== null && p.ecartAvancement !== 0 && (
              <Delta valeur={p.ecartAvancement} className="text-m" />
            )}
          </div>
          <BarreAvancement
            valeur={p.etat.avancement}
            ancienne={p.avant?.avancement ?? null}
            avecChiffres={false}
          />
          {p.recul && (
            <span className="text-s font-semibold text-meteo-rouge-texte">
              Recul depuis la réunion précédente
            </span>
          )}
        </CarteChiffre>

        <CarteChiffre titre="Fin prévue">
          <div className="flex flex-wrap items-baseline gap-2.5">
            {p.avant?.dateFinPrevue && p.glissementJours ? (
              <s className="text-m text-texte-faible">
                {formaterDateCourte(p.avant.dateFinPrevue)}
              </s>
            ) : null}
            <span className="font-titre text-2xl leading-none font-semibold">
              {formaterDateCourte(p.etat.dateFinPrevue)}
            </span>
          </div>
          {p.glissementJours ? (
            <span
              className={cn(
                'chiffres self-start rounded-full px-2.5 py-0.5 text-s font-semibold',
                p.glissementJours > 0
                  ? 'bg-meteo-orange-fond text-meteo-orange-texte'
                  : 'bg-accent-doux text-accent',
              )}
            >
              {p.glissementJours > 0 ? 'glissement' : 'avancée'}{' '}
              <Delta valeur={p.glissementJours} className="text-current" /> j
            </span>
          ) : (
            p.avant && <span className="text-s text-texte-doux">Inchangée</span>
          )}
        </CarteChiffre>

        <CarteChiffre titre="Ouvert">
          <LigneOuverte
            nombre={p.blocagesOuverts.length}
            singulier="blocage"
            pluriel="blocages"
            precision={p.blocagesOuverts.some((b) => b.transverse) ? 'transverse' : null}
          />
          <LigneOuverte
            nombre={p.risquesOuverts.length}
            singulier="risque"
            pluriel="risques"
            precision={nouveaux(p.risquesOuverts.filter((r) => r.nouveau).length)}
          />
          <LigneOuverte
            nombre={p.actionsOuvertes.length}
            singulier="action"
            pluriel="actions"
            precision={retard(p.actionsOuvertes)}
            alerte={p.actionsOuvertes.some((a) => a.enRetard)}
          />
        </CarteChiffre>
      </div>

      {p.faitMarquant && (
        <p className="max-w-5xl text-l leading-snug">
          <span className="text-texte-doux">Fait marquant · </span>
          {p.faitMarquant}
        </p>
      )}

      <DetailsOuverts projet={p} />

      <div className="grid gap-4 md:grid-cols-2">
        <ZoneNotes
          chemin={cheminNotes(numero, p.code)}
          champ="pointsAbordes"
          titre="Points abordés"
          valeur={p.pointsAbordes}
          modifiable={modifiable}
        />
        <ZoneNotes
          chemin={cheminNotes(numero, p.code)}
          champ="blocagesEvoques"
          titre="Blocages évoqués"
          valeur={p.blocagesEvoques}
          modifiable={modifiable}
        />
      </div>

      {(decisions.length > 0 || actions.length > 0 || saisie) && (
        <div className="flex flex-col gap-2.5">
          {decisions.map((d) => (
            <LigneSaisie
              key={d.id}
              type="Décision"
              libelle={d.libelle}
              onSupprimer={modifiable ? () => onSupprimerDecision(d.id) : undefined}
            />
          ))}
          {actions.map((a) => (
            <LigneSaisie
              key={a.id}
              type="Action"
              libelle={a.libelle}
              onSupprimer={modifiable ? () => onSupprimerAction(a.id) : undefined}
            >
              <span className="text-s text-texte-doux">{nomComplet(a.responsable)}</span>
              <span className="chiffres rounded-full bg-surface-2 px-2.5 py-0.5 text-xs">
                {formaterDateCourte(a.echeance)}
              </span>
            </LigneSaisie>
          ))}
          {saisie === 'decision' && (
            <SaisieDecision onEnregistrer={onCreerDecision} onFermer={() => setSaisie(null)} />
          )}
          {saisie === 'action' && (
            <SaisieAction
              responsableParDefaut={principal?.id}
              prochaineReunion={prochaineReunion}
              decisions={decisions}
              onEnregistrer={onCreerAction}
              onFermer={() => setSaisie(null)}
            />
          )}
        </div>
      )}

      {pied}
    </article>
  );
}

function CarteChiffre({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-l bg-surface p-5">
      <h2 className="etiquette text-xs">{titre}</h2>
      {children}
    </section>
  );
}

function LigneOuverte({
  nombre,
  singulier,
  pluriel,
  precision,
  alerte = false,
}: {
  nombre: number;
  singulier: string;
  pluriel: string;
  precision: string | null;
  alerte?: boolean;
}) {
  return (
    <span className={cn('text-m', nombre === 0 && 'text-texte-faible')}>
      <b className="chiffres text-l">{nombre}</b> {nombre > 1 ? pluriel : singulier}
      {precision && (
        <span className={cn(alerte && 'font-semibold text-meteo-rouge-texte')}> · {precision}</span>
      )}
    </span>
  );
}

const nouveaux = (n: number) => (n === 0 ? null : n === 1 ? '1 nouveau' : `${n} nouveaux`);

/** « en retard de 3 j » pour l'action la plus en retard, sinon la prochaine échéance. */
function retard(actions: ActionDetail[]): string | null {
  if (!actions.length) return null;
  const aujourdhui = dateDuJourIso();
  const enRetard = actions.filter((a) => a.enRetard);
  if (enRetard.length) {
    const jours = Math.max(...enRetard.map((a) => joursEntre(a.echeance, aujourdhui)));
    return `en retard de ${jours}\u202fj`;
  }
  return `échéance ${formaterDateCourte(actions[0]!.echeance)}`;
}

/** Le détail des blocages, risques et actions ouverts, replié pour garder l'écran lisible. */
function DetailsOuverts({ projet: p }: { projet: ProjetEnSeance }) {
  const total = p.blocagesOuverts.length + p.risquesOuverts.length + p.actionsOuvertes.length;
  if (!total) return null;
  return (
    <details className="group rounded-l bg-surface px-5 py-3">
      <summary className="cursor-pointer text-s font-semibold text-texte-doux select-none hover:text-texte">
        Voir les blocages, risques et actions ouverts
      </summary>
      <ul className="mt-3 flex flex-col gap-2 text-m">
        {p.blocagesOuverts.map((b) => (
          <li key={b.id}>
            <span className="etiquette mr-2">Blocage</span>
            {b.libelle}
            {b.transverse && (
              <span className="text-texte-doux"> · transverse, {b.nbProjets} projets</span>
            )}
          </li>
        ))}
        {p.risquesOuverts.map((r) => (
          <li key={r.id}>
            <span className="etiquette mr-2">Risque</span>
            {r.libelle}
            {r.nouveau && (
              <Badge variante="nouveau" className="ml-2">
                Nouveau
              </Badge>
            )}
          </li>
        ))}
        {p.actionsOuvertes.map((a) => (
          <li key={a.id}>
            <span className="etiquette mr-2">Action</span>
            {a.libelle}
            <span
              className={cn(
                'text-texte-doux',
                a.enRetard && 'font-semibold text-meteo-rouge-texte',
              )}
            >
              {' '}
              · {nomComplet(a.responsable)} · {formaterDateCourte(a.echeance)}
              {a.enRetard && ' · en retard'}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function LigneSaisie({
  type,
  libelle,
  children,
  onSupprimer,
}: {
  type: 'Décision' | 'Action';
  libelle: string;
  children?: ReactNode;
  onSupprimer?: (() => void) | undefined;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3.5 rounded-m bg-surface px-4 py-3">
      <span className={cn('etiquette w-20', type === 'Décision' ? 'text-accent' : 'text-nouveau')}>
        {type}
      </span>
      <span className="min-w-60 flex-1 text-m">{libelle}</span>
      {children}
      {onSupprimer && (
        <Button
          variante="fantome"
          taille="icone"
          className="size-8"
          aria-label={`Retirer : ${libelle}`}
          onClick={onSupprimer}
        >
          <X aria-hidden />
        </Button>
      )}
    </div>
  );
}
