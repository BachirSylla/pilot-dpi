import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CreerProjet,
  CreerProjetSchema,
  LIBELLES_PRIORITE,
  nomComplet,
  PRIORITES,
} from '@pilot-dpi/contrats';
import { useState } from 'react';
import { type FieldPath, useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router';
import type { z } from 'zod';
import { Champ } from '../../../components/Champ.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { Textarea } from '../../../components/ui/textarea.tsx';
import { erreursParChamp, messageErreur } from '../../../lib/api.ts';
import { useClients, useCreerProjet, useUtilisateurs } from '../api.ts';

type Valeurs = z.input<typeof CreerProjetSchema>;

const VALEURS_INITIALES: Valeurs = {
  nom: '',
  description: '',
  priorite: 'MOYENNE',
  dateDebut: '',
  dateFinPrevue: '',
  responsablePrincipalId: '',
};

/** Champ facultatif : vide devient absent (et non une chaîne vide refusée par l'API). */
const texteOuAbsent = (v: string | undefined) => v || undefined;
const nombreOuAbsent = (v: string | number | undefined) =>
  v === '' || v === undefined || Number.isNaN(Number(v)) ? undefined : Number(v);

/**
 * Création d'un projet (F1), réservée au coordinateur. Champs obligatoires (RG-05) :
 * nom, responsable principal, début et fin prévue. Le code est attribué par l'API ;
 * le projet créé s'ouvre aussitôt. Monté à l'ouverture : chaque ouverture repart à vide.
 */
export function NouveauProjet({ ouvert, onFermer }: { ouvert: boolean; onFermer: () => void }) {
  const creer = useCreerProjet();
  const clients = useClients();
  const utilisateurs = useUtilisateurs();
  const naviguer = useNavigate();
  const [coResponsables, setCoResponsables] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<Valeurs, unknown, CreerProjet>({
    resolver: zodResolver(CreerProjetSchema),
    defaultValues: VALEURS_INITIALES,
  });
  const principal = useWatch({ control, name: 'responsablePrincipalId' });

  const actifs = (utilisateurs.data ?? []).filter((u) => u.actif);
  const clientsActifs = (clients.data ?? []).filter((c) => c.actif);

  const enregistrer = handleSubmit((donnees) =>
    creer.mutate(
      { ...donnees, coResponsableIds: coResponsables.filter((id) => id !== principal) },
      {
        onSuccess: (projet) => {
          onFermer();
          void naviguer(`/projets/${projet.code}`);
        },
        onError: (erreur) => {
          for (const [champ, message] of Object.entries(erreursParChamp(erreur))) {
            setError(champ as FieldPath<Valeurs>, { message });
          }
        },
      },
    ),
  );

  const basculer = (id: string) =>
    setCoResponsables((actuels) =>
      actuels.includes(id) ? actuels.filter((i) => i !== id) : [...actuels, id],
    );

  return (
    <Panneau
      ouvert={ouvert}
      onFermer={onFermer}
      titre="Nouveau projet"
      description="Le code projet est attribué automatiquement et ne change plus."
      pied={
        <>
          <Button variante="contour" onClick={onFermer}>
            Annuler
          </Button>
          <Button type="submit" form="form-nouveau-projet" disabled={creer.isPending}>
            Créer le projet
          </Button>
        </>
      }
    >
      <form
        id="form-nouveau-projet"
        onSubmit={enregistrer}
        noValidate
        className="flex flex-col gap-4"
      >
        {creer.isError && <Alert variante="erreur">{messageErreur(creer.error)}</Alert>}
        <Champ id="np-nom" libelle="Nom" erreur={errors.nom?.message}>
          <Input id="np-nom" aria-invalid={!!errors.nom} {...register('nom')} />
        </Champ>
        <Champ
          id="np-responsable"
          libelle="Responsable principal"
          erreur={errors.responsablePrincipalId?.message}
        >
          <Select
            id="np-responsable"
            aria-invalid={!!errors.responsablePrincipalId}
            {...register('responsablePrincipalId')}
          >
            <option value="">— Choisir —</option>
            {actifs.map((u) => (
              <option key={u.id} value={u.id}>
                {nomComplet(u)}
                {u.role === 'MEMBRE' ? ' (membre)' : ''}
              </option>
            ))}
          </Select>
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ id="np-debut" libelle="Début" erreur={errors.dateDebut?.message}>
            <Input
              id="np-debut"
              type="date"
              aria-invalid={!!errors.dateDebut}
              {...register('dateDebut')}
            />
          </Champ>
          <Champ id="np-fin" libelle="Fin prévue" erreur={errors.dateFinPrevue?.message}>
            <Input
              id="np-fin"
              type="date"
              aria-invalid={!!errors.dateFinPrevue}
              {...register('dateFinPrevue')}
            />
          </Champ>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Champ id="np-client" libelle="Client" erreur={errors.clientId?.message}>
            <Select id="np-client" {...register('clientId', { setValueAs: texteOuAbsent })}>
              <option value="">— À renseigner —</option>
              {clientsActifs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </Select>
          </Champ>
          <Champ id="np-priorite" libelle="Priorité" erreur={errors.priorite?.message}>
            <Select id="np-priorite" {...register('priorite')}>
              {PRIORITES.map((p) => (
                <option key={p} value={p}>
                  {LIBELLES_PRIORITE[p]}
                </option>
              ))}
            </Select>
          </Champ>
        </div>
        <Champ id="np-description" libelle="Description" erreur={errors.description?.message}>
          <Textarea
            id="np-description"
            rows={3}
            {...register('description', { setValueAs: texteOuAbsent })}
          />
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ
            id="np-charge"
            libelle="Charge estimée (jours/homme)"
            erreur={errors.chargeEstimeeJH?.message}
          >
            <Input
              id="np-charge"
              type="number"
              inputMode="decimal"
              min={0}
              step={0.5}
              {...register('chargeEstimeeJH', { setValueAs: nombreOuAbsent })}
            />
          </Champ>
          <Champ id="np-budget" libelle="Budget prévu (FCFA)" erreur={errors.budgetPrevu?.message}>
            <Input
              id="np-budget"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              {...register('budgetPrevu', { setValueAs: nombreOuAbsent })}
            />
          </Champ>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-s font-medium">Co-responsables (facultatif)</legend>
          <div className="grid max-h-48 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {actifs
              .filter((u) => u.id !== principal && u.role !== 'MEMBRE')
              .map((u) => (
                <label key={u.id} className="flex items-center gap-2 text-s">
                  <input
                    type="checkbox"
                    checked={coResponsables.includes(u.id)}
                    onChange={() => basculer(u.id)}
                  />
                  {nomComplet(u)}
                </label>
              ))}
          </div>
        </fieldset>
      </form>
    </Panneau>
  );
}
