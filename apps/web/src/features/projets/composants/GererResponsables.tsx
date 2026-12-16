import { type ProjetDetail } from '@pilot-dpi/contrats';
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
    () => projet.responsables.find((r) => r.principal)?.id ?? '',
  );
  const [co, setCo] = useState(() =>
    projet.responsables.filter((r) => !r.principal).map((r) => r.id),
  );

  const actifs = (utilisateurs.data ?? []).filter((u) => u.actif);
  const enregistrer = () =>
    definir.mutate(
      { responsablePrincipalId: principal, coResponsableIds: co.filter((id) => id !== principal) },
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
