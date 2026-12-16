import { nomComplet, type ProjetDetail } from '@pilot-dpi/contrats';
import { useState } from 'react';
import { Champ } from '../../../components/Champ.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { messageErreur } from '../../../lib/api.ts';
import { useDefinirResponsables, useUtilisateurs } from '../api.ts';

/** Responsables d'un projet, fixés par le coordinateur : un principal (RG-04), des co-responsables. */
export function GererResponsables({
  projet,
  ouvert,
  onFermer,
  onEnregistre,
}: {
  projet: ProjetDetail;
  ouvert: boolean;
  onFermer: () => void;
  onEnregistre: (message: string) => void;
}) {
  return (
    <Panneau
      ouvert={ouvert}
      onFermer={onFermer}
      titre="Responsables du projet"
      description={`${projet.code} · ${projet.nom}`}
    >
      {/* Monté à chaque ouverture : l'état repart des responsables actuels */}
      <Formulaire projet={projet} onFermer={onFermer} onEnregistre={onEnregistre} />
    </Panneau>
  );
}

function Formulaire({
  projet,
  onFermer,
  onEnregistre,
}: {
  projet: ProjetDetail;
  onFermer: () => void;
  onEnregistre: (message: string) => void;
}) {
  const definir = useDefinirResponsables(projet.code);
  const utilisateurs = useUtilisateurs();
  const [principal, setPrincipal] = useState(
    () => projet.responsables.find((r) => r.principal && r.actif)?.id ?? '',
  );
  const [co, setCo] = useState(() =>
    projet.responsables.filter((r) => !r.principal && r.actif).map((r) => r.id),
  );

  const tous = utilisateurs.data ?? [];
  const actifs = tous.filter((u) => u.actif);
  const choisis = [principal, ...co.filter((id) => id !== principal)].filter(Boolean);
  // RG-13 : un membre désigné devient responsable
  const membresPromus = tous.filter((u) => choisis.includes(u.id) && u.role === 'MEMBRE');
  // RG-14 : actions ouvertes des personnes retirées, à confier au nouveau principal
  const retires = projet.responsables.filter((r) => !choisis.includes(r.id)).map((r) => r.id);
  const actionsDesRetires = projet.actionsOuvertes.filter((a) =>
    retires.includes(a.responsable.id),
  );
  const [nonTransferees, setNonTransferees] = useState<Set<string>>(new Set());
  const nouveauPrincipal = tous.find((u) => u.id === principal);

  const enregistrer = () =>
    definir.mutate(
      {
        responsablePrincipalId: principal,
        coResponsableIds: co.filter((id) => id !== principal),
        actionsATransferer: principal
          ? actionsDesRetires.filter((a) => !nonTransferees.has(a.id)).map((a) => a.id)
          : [],
      },
      {
        onSuccess: () => {
          onEnregistre('Responsables enregistrés.');
          onFermer();
        },
      },
    );

  return (
    <div className="flex flex-col gap-4">
      {definir.isError && <Alert variante="erreur">{messageErreur(definir.error)}</Alert>}
      <Champ id="principal" libelle="Responsable principal">
        <Select
          id="principal"
          className="h-11"
          value={principal}
          onChange={(e) => setPrincipal(e.target.value)}
        >
          <option value="">— À désigner —</option>
          {actifs.map((u) => (
            <option key={u.id} value={u.id}>
              {u.prenom} {u.nom.toUpperCase()}
            </option>
          ))}
        </Select>
      </Champ>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-s font-medium">Co-responsables</legend>
        {actifs
          .filter((u) => u.id !== principal)
          .map((u) => (
            <label key={u.id} className="flex min-h-9 items-center gap-2 text-s">
              <input
                type="checkbox"
                className="size-4 accent-accent"
                checked={co.includes(u.id)}
                onChange={(e) =>
                  setCo((liste) =>
                    e.target.checked ? [...liste, u.id] : liste.filter((id) => id !== u.id),
                  )
                }
              />
              {u.prenom} {u.nom.toUpperCase()}
            </label>
          ))}
      </fieldset>
      {membresPromus.length > 0 && (
        <Alert variante="attention">
          {membresPromus.map((u) => nomComplet(u)).join(', ')}{' '}
          {membresPromus.length > 1 ? 'deviendront responsables' : 'deviendra responsable'} : rôle «
          Responsable » à l’enregistrement, pour pouvoir mettre la fiche à jour.
        </Alert>
      )}
      {actionsDesRetires.length > 0 && nouveauPrincipal && (
        <fieldset className="flex flex-col gap-2 rounded-l bg-surface p-4">
          <legend className="sr-only">Actions à transférer</legend>
          <p className="text-s font-medium">
            Transférer à {nomComplet(nouveauPrincipal)} les actions ouvertes de la personne retirée
            :
          </p>
          {actionsDesRetires.map((a) => (
            <label key={a.id} className="flex min-h-9 items-center gap-2 text-s">
              <input
                type="checkbox"
                className="size-4 accent-accent"
                checked={!nonTransferees.has(a.id)}
                onChange={(e) =>
                  setNonTransferees((avant) => {
                    const apres = new Set(avant);
                    if (e.target.checked) apres.delete(a.id);
                    else apres.add(a.id);
                    return apres;
                  })
                }
              />
              <span className="flex-1">{a.libelle}</span>
              <span className="text-xs text-texte-doux">{nomComplet(a.responsable)}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex justify-end gap-2">
        <Button variante="contour" onClick={onFermer}>
          Annuler
        </Button>
        <Button onClick={enregistrer} disabled={!principal || definir.isPending}>
          Enregistrer
        </Button>
      </div>
    </div>
  );
}
