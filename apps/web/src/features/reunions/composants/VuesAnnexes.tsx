import {
  type ActionDetail,
  type ActionsPrecedentes,
  type BlocageTransverse,
  LIBELLES_STATUT_ACTION,
  nomComplet,
  type PointDiversDetail,
  type StatutAction,
} from '@pilot-dpi/contrats';
import { Check, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { EtatVide } from '../../../components/Etats.tsx';
import { PlaqueCode } from '../../../components/signature/index.ts';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { messageErreur } from '../../../lib/api.ts';
import {
  dateDuJourIso,
  formaterDateCourte,
  formaterDuree,
  joursEntre,
} from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useModifierAction } from '../../actions/api.ts';
import { cheminPointDivers } from '../contexte.ts';
import { ZoneNotes } from './ZoneNotes.tsx';

/** Pastilles du bilan des actions de la réunion précédente (« 3 en retard · 5 faites »). */
export function BilanActions({ bilan }: { bilan: ActionsPrecedentes['bilan'] }) {
  const pastilles: [number, string, boolean][] = [
    [bilan.enRetard, 'en retard', true],
    [bilan.faites, bilan.faites > 1 ? 'faites' : 'faite', false],
    [bilan.enCours, 'en cours', false],
    [bilan.aFaire, 'à faire', false],
  ];
  const visibles = pastilles.filter(([n]) => n > 0);
  if (!visibles.length)
    return <span className="text-s text-texte-faible">Aucune action décidée</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {visibles.map(([n, texte, alerte]) => (
        <span
          key={texte}
          className={cn(
            'rounded-full px-2.5 py-1 text-xs',
            alerte
              ? 'bg-meteo-rouge-fond font-semibold text-meteo-rouge-texte'
              : 'bg-surface-2 text-texte-doux',
          )}
        >
          <span className="chiffres">{n}</span> {texte}
        </span>
      ))}
    </div>
  );
}

/** RG-26 : actions non soldées d'avant la réunion, en tête de séance. */
export function VueActionsPrecedentes({
  actions,
  modifiable,
  pied,
}: {
  actions: ActionsPrecedentes;
  modifiable: boolean;
  pied: React.ReactNode;
}) {
  return (
    <section aria-labelledby="titre-actions" className="flex flex-1 flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 id="titre-actions" className="text-2xl tracking-titre">
          {actions.reunion
            ? `Actions de la réunion n° ${actions.reunion.numero}`
            : 'Actions ouvertes'}
        </h1>
        <BilanActions bilan={actions.bilan} />
        <p className="text-m text-texte-doux">
          Les actions non soldées reviennent à chaque réunion jusqu’à ce qu’elles soient faites ou
          annulées.
        </p>
      </header>
      {actions.ouvertes.length ? (
        <ul className="flex flex-col gap-2.5">
          {actions.ouvertes.map((a) => (
            <LigneAction key={a.id} action={a} modifiable={modifiable} />
          ))}
        </ul>
      ) : (
        <EtatVide titre="Aucune action en attente">
          Tout a été soldé depuis la dernière réunion.
        </EtatVide>
      )}
      {pied}
    </section>
  );
}

function LigneAction({ action: a, modifiable }: { action: ActionDetail; modifiable: boolean }) {
  const modifier = useModifierAction();
  const [annulation, setAnnulation] = useState(false);
  const [commentaire, setCommentaire] = useState('');
  const retard = a.enRetard ? joursEntre(a.echeance, dateDuJourIso()) : 0;

  function changer(statut: StatutAction) {
    if (statut === 'ANNULEE') return setAnnulation(true);
    modifier.mutate({ id: a.id, statut });
  }

  function annuler(e: FormEvent) {
    e.preventDefault();
    modifier.mutate(
      { id: a.id, statut: 'ANNULEE', commentaire },
      { onSuccess: () => setAnnulation(false) },
    );
  }

  return (
    <li className="flex flex-col gap-3 rounded-m bg-surface px-4 py-3">
      <div className="flex flex-wrap items-center gap-3.5">
        {a.projet ? (
          <PlaqueCode code={a.projet.code} />
        ) : (
          <span className="etiquette">Général</span>
        )}
        <span className="min-w-60 flex-1 text-m">{a.libelle}</span>
        <span className="text-s text-texte-doux">{nomComplet(a.responsable)}</span>
        <span
          className={cn(
            'chiffres rounded-full px-2.5 py-0.5 text-xs',
            a.enRetard
              ? 'bg-meteo-rouge-fond font-semibold text-meteo-rouge-texte'
              : 'bg-surface-2',
          )}
        >
          {a.enRetard ? `en retard de ${retard}\u202fj` : formaterDateCourte(a.echeance)}
        </span>
        {modifiable ? (
          <div className="flex items-center gap-2">
            <Select
              aria-label={`Statut de l’action : ${a.libelle}`}
              value={a.statut}
              onChange={(e) => changer(e.target.value as StatutAction)}
              className="h-9 w-auto text-xs"
              disabled={modifier.isPending}
            >
              {(['A_FAIRE', 'EN_COURS', 'FAITE', 'ANNULEE'] as const).map((s) => (
                <option key={s} value={s}>
                  {LIBELLES_STATUT_ACTION[s]}
                </option>
              ))}
            </Select>
            <Button
              taille="petite"
              variante="secondaire"
              disabled={modifier.isPending}
              onClick={() => changer('FAITE')}
            >
              <Check aria-hidden /> Faite
            </Button>
          </div>
        ) : (
          <span className="text-xs text-texte-doux">{LIBELLES_STATUT_ACTION[a.statut]}</span>
        )}
      </div>
      {annulation && (
        <form onSubmit={annuler} className="flex flex-wrap items-center gap-2">
          <Input
            autoFocus
            aria-label="Pourquoi l’action est annulée"
            placeholder="Pourquoi l’action est annulée…"
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            className="min-w-60 flex-1"
          />
          <Button type="submit" taille="petite" disabled={!commentaire.trim()}>
            Annuler l’action
          </Button>
          <Button taille="petite" variante="fantome" onClick={() => setAnnulation(false)}>
            Garder
          </Button>
        </form>
      )}
      {modifier.isError && (
        <p className="text-s text-meteo-rouge-texte">{messageErreur(modifier.error)}</p>
      )}
    </li>
  );
}

/** Blocages ouverts communs à plusieurs projets. */
export function VueTransverses({
  blocages,
  allerAuProjet,
}: {
  blocages: BlocageTransverse[];
  allerAuProjet: (code: string) => void;
}) {
  return (
    <section aria-labelledby="titre-transverses" className="flex flex-col gap-6">
      <h1 id="titre-transverses" className="text-2xl tracking-titre">
        Blocages transverses
      </h1>
      {blocages.length ? (
        <ul className="flex flex-col gap-4">
          {blocages.map((b) => (
            <li key={b.id} className="flex flex-col gap-3 rounded-l bg-surface p-5">
              <span className="text-l font-semibold">{b.libelle}</span>
              <span className="text-s text-texte-doux">
                Bloque {b.projets.length} projet{b.projets.length > 1 ? 's' : ''} · ouvert depuis{' '}
                {formaterDuree(b.dateOuverture)}
              </span>
              <div className="flex flex-wrap gap-2">
                {b.projets.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => allerAuProjet(p.code)}
                    className="inline-flex min-h-9 items-center gap-2 rounded-m bg-surface-2 px-3 text-s hover:bg-accent-doux"
                  >
                    <PlaqueCode code={p.code} /> {p.nom}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EtatVide titre="Aucun blocage transverse ouvert" />
      )}
    </section>
  );
}

/** Points divers : sujets qui ne concernent aucun projet. */
export function VueDivers({
  numero,
  points,
  modifiable,
  onCreer,
  onSupprimer,
}: {
  numero: number;
  points: PointDiversDetail[];
  modifiable: boolean;
  onCreer: (sujet: string) => Promise<unknown>;
  onSupprimer: (id: string) => void;
}) {
  const [sujet, setSujet] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);

  async function ajouter(e: FormEvent) {
    e.preventDefault();
    if (!sujet.trim()) return;
    try {
      await onCreer(sujet.trim());
      setSujet('');
      setErreur(null);
    } catch (err) {
      setErreur(messageErreur(err));
    }
  }

  return (
    <section aria-labelledby="titre-divers" className="flex flex-col gap-6">
      <h1 id="titre-divers" className="text-2xl tracking-titre">
        Points divers
      </h1>
      {points.map((p) => (
        <div key={p.id} className="flex flex-col gap-2 rounded-l bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-l">{p.sujet}</h2>
            {modifiable && (
              <Button
                variante="fantome"
                taille="icone"
                className="size-8"
                aria-label={`Retirer le point : ${p.sujet}`}
                onClick={() => onSupprimer(p.id)}
              >
                <X aria-hidden />
              </Button>
            )}
          </div>
          <ZoneNotes
            chemin={cheminPointDivers(numero, p.id)}
            champ="contenu"
            titre="Ce qui a été dit"
            valeur={p.contenu}
            modifiable={modifiable}
            lignes={3}
          />
        </div>
      ))}
      {!points.length && !modifiable && <EtatVide titre="Aucun point divers" />}
      {modifiable && (
        <form onSubmit={(e) => void ajouter(e)} className="flex flex-wrap gap-3">
          <Input
            aria-label="Nouveau point divers"
            placeholder="Sujet d’un point divers…"
            value={sujet}
            onChange={(e) => setSujet(e.target.value)}
            className="min-w-60 flex-1 text-m"
          />
          <Button type="submit" variante="secondaire" disabled={!sujet.trim()}>
            Ajouter
          </Button>
          {erreur && <p className="w-full text-s text-meteo-rouge-texte">{erreur}</p>}
        </form>
      )}
    </section>
  );
}
