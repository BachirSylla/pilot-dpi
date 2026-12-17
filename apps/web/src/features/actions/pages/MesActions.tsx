import {
  type ActionDetail,
  estActionOuverte,
  LIBELLES_STATUT_ACTION,
  nomComplet,
  type StatutAction,
} from '@pilot-dpi/contrats';
import { type FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EtatErreur, EtatVide, SqueletteListe } from '../../../components/Etats.tsx';
import { SectionCarte } from '../../../components/SectionCarte.tsx';
import { PlaqueCode } from '../../../components/signature/index.ts';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { messageErreur } from '../../../lib/api.ts';
import { dateDuJourIso, formaterDateCourte, joursEntre } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useMoi } from '../../auth/api.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { useUtilisateurs } from '../../projets/api.ts';
import { useActions, useModifierAction } from '../api.ts';

/**
 * « Mes actions » (F5, docs/02-ecrans-et-parcours.md §8) : en retard, cette semaine,
 * plus tard, puis les faites récemment (repliées). Le coordinateur bascule sur toutes.
 */
export default function MesActions() {
  const peutTout = usePeut('voirToutesLesActions');
  const { data: moi } = useMoi();
  // `?vue=toutes` : lien « Actions en retard » du tableau de bord (coordinateur)
  const [params] = useSearchParams();
  const [choixToutes, setToutes] = useState(params.get('vue') === 'toutes');
  const toutes = choixToutes && peutTout;
  const [responsable, setResponsable] = useState('');
  const { data: utilisateurs = [] } = useUtilisateurs();
  const filtre = toutes ? responsable || undefined : 'moi';
  const ouvertes = useActions({ responsable: filtre, statut: 'ouvertes' });
  const faites = useActions({ responsable: filtre, statut: 'FAITE' });

  const aujourdhui = dateDuJourIso();
  const dansUneSemaine = dateDuJourIso(7);
  const liste = ouvertes.data ?? [];
  const groupes: [string, ActionDetail[], string][] = [
    ['En retard', liste.filter((a) => a.enRetard), 'Aucune action en retard.'],
    [
      'Cette semaine',
      liste.filter((a) => !a.enRetard && a.echeance <= dansUneSemaine),
      'Rien d’ici sept jours.',
    ],
    ['Plus tard', liste.filter((a) => a.echeance > dansUneSemaine), 'Rien de prévu au-delà.'],
  ];
  const recentes = (faites.data ?? [])
    .filter(
      (a) => a.dateRealisation && joursEntre(a.dateRealisation.slice(0, 10), aujourdhui) <= 30,
    )
    .reverse();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{toutes ? 'Toutes les actions' : 'Mes actions'}</h1>
        {peutTout && (
          <div className="flex flex-wrap items-center gap-2">
            {toutes && (
              <Select
                aria-label="Responsable"
                value={responsable}
                onChange={(e) => setResponsable(e.target.value)}
                className="w-auto"
              >
                <option value="">Tous les responsables</option>
                {utilisateurs.map((u) => (
                  <option key={u.id} value={u.id}>
                    {nomComplet(u)}
                  </option>
                ))}
              </Select>
            )}
            <Button variante="secondaire" onClick={() => setToutes(!toutes)}>
              {toutes ? 'Mes actions' : 'Toutes les actions'}
            </Button>
          </div>
        )}
      </div>

      {ouvertes.isPending ? (
        <SqueletteListe lignes={5} />
      ) : ouvertes.isError ? (
        <EtatErreur erreur={ouvertes.error} reessayer={() => void ouvertes.refetch()} />
      ) : !liste.length && !recentes.length ? (
        <EtatVide titre="Aucune action ouverte">
          Les actions décidées en réunion ou depuis une fiche apparaîtront ici.
        </EtatVide>
      ) : (
        <>
          {groupes.map(([titre, actions, vide]) => (
            <SectionCarte key={titre} titre={titre} nombre={actions.length} vide={vide}>
              <ul className="flex flex-col divide-y divide-bordure">
                {actions.map((a) => (
                  <LigneAction
                    key={a.id}
                    action={a}
                    voirResponsable={toutes}
                    modifiable={peutTout || a.responsable.id === moi?.id}
                  />
                ))}
              </ul>
            </SectionCarte>
          ))}
          {recentes.length > 0 && (
            <details className="rounded-l bg-surface p-5">
              <summary className="etiquette cursor-pointer">
                Faites récemment · {recentes.length}
              </summary>
              <ul className="mt-3 flex flex-col divide-y divide-bordure">
                {recentes.map((a) => (
                  <LigneAction
                    key={a.id}
                    action={a}
                    voirResponsable={toutes}
                    modifiable={peutTout || a.responsable.id === moi?.id}
                  />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}

function LigneAction({
  action: a,
  voirResponsable,
  modifiable,
}: {
  action: ActionDetail;
  voirResponsable: boolean;
  modifiable: boolean;
}) {
  const modifier = useModifierAction();
  const [annulation, setAnnulation] = useState(false);
  const [commentaire, setCommentaire] = useState('');
  const ouverte = estActionOuverte(a.statut);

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
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center gap-3">
        {modifiable && (
          <input
            type="checkbox"
            aria-label={`Marquer « ${a.libelle} » comme ${ouverte ? 'faite' : 'à faire'}`}
            checked={a.statut === 'FAITE'}
            disabled={modifier.isPending || a.statut === 'ANNULEE'}
            onChange={(e) => changer(e.target.checked ? 'FAITE' : 'A_FAIRE')}
            className="size-5 accent-accent"
          />
        )}
        <div className="flex min-w-60 flex-1 flex-col gap-0.5">
          <span className={cn('text-s', a.statut === 'FAITE' && 'text-texte-doux line-through')}>
            {a.libelle}
          </span>
          <span className="flex flex-wrap items-center gap-2 text-xs text-texte-doux">
            {a.projet && (
              <Link
                to={`/projets/${a.projet.code}`}
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                <PlaqueCode code={a.projet.code} /> {a.projet.nom}
              </Link>
            )}
            {a.reunionOrigine && <span>Réunion n° {a.reunionOrigine.numero}</span>}
            {voirResponsable && <span>{nomComplet(a.responsable)}</span>}
          </span>
        </div>
        <span
          className={cn(
            'chiffres rounded-full px-2.5 py-0.5 text-xs',
            a.enRetard
              ? 'bg-meteo-rouge-fond font-semibold text-meteo-rouge-texte'
              : 'bg-surface-2',
          )}
        >
          {formaterDateCourte(a.echeance)}
        </span>
        {modifiable && (
          <Select
            aria-label={`Statut de « ${a.libelle} »`}
            value={a.statut}
            onChange={(e) => changer(e.target.value as StatutAction)}
            disabled={modifier.isPending}
            className="h-9 w-auto text-xs"
          >
            {(['A_FAIRE', 'EN_COURS', 'FAITE', 'ANNULEE'] as const).map((s) => (
              <option key={s} value={s}>
                {LIBELLES_STATUT_ACTION[s]}
              </option>
            ))}
          </Select>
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
        <p className="text-xs text-meteo-rouge-texte">{messageErreur(modifier.error)}</p>
      )}
    </li>
  );
}
