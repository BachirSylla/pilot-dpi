import { zodResolver } from '@hookform/resolvers/zod';
import {
  LIBELLES_PRIORITE,
  type ModifierProjet,
  ModifierProjetSchema,
  PRIORITES,
  type ProjetDetail,
} from '@pilot-dpi/contrats';
import { useEffect } from 'react';
import { type FieldPath, useForm } from 'react-hook-form';
import { Champ } from '../../../components/Champ.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { Textarea } from '../../../components/ui/textarea.tsx';
import { erreursParChamp, messageErreur } from '../../../lib/api.ts';
import { useClients, useModifierProjet } from '../api.ts';

const nombreOuNull = (v: string | number | null) =>
  v === '' || v === null || Number.isNaN(Number(v)) ? null : Number(v);

/** Informations réservées au coordinateur (F1) : nom, client, priorité, charge, budget. */
export function ModifierInformations({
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
  const modifier = useModifierProjet(projet.code);
  const clients = useClients();
  const initiales = (): ModifierProjet => ({
    nom: projet.nom,
    description: projet.description ?? '',
    clientId: projet.client?.id ?? null,
    priorite: projet.priorite,
    chargeEstimeeJH: projet.chargeEstimeeJH,
    budgetPrevu: projet.budgetPrevu ?? null,
    budgetConsomme: projet.budgetConsomme ?? null,
  });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ModifierProjet>({
    resolver: zodResolver(ModifierProjetSchema),
    defaultValues: initiales(),
  });

  useEffect(() => {
    if (ouvert) {
      reset(initiales());
      modifier.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement à l'ouverture
  }, [ouvert]);

  const enregistrer = handleSubmit((donnees) =>
    modifier.mutate(donnees, {
      onSuccess: () => {
        onEnregistre('Informations du projet enregistrées.');
        onFermer();
      },
      onError: (erreur) => {
        for (const [champ, message] of Object.entries(erreursParChamp(erreur))) {
          setError(champ as FieldPath<ModifierProjet>, { message });
        }
      },
    }),
  );

  return (
    <Panneau
      ouvert={ouvert}
      onFermer={onFermer}
      titre="Modifier les informations"
      description={`${projet.code} · réservé au coordinateur`}
      pied={
        <>
          <Button variante="contour" onClick={onFermer}>
            Annuler
          </Button>
          <Button type="submit" form="form-informations" disabled={modifier.isPending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form
        id="form-informations"
        onSubmit={enregistrer}
        noValidate
        className="flex flex-col gap-4"
      >
        {modifier.isError && <Alert variante="erreur">{messageErreur(modifier.error)}</Alert>}
        <Champ id="nom" libelle="Nom" erreur={errors.nom?.message}>
          <Input id="nom" aria-invalid={!!errors.nom} {...register('nom')} />
        </Champ>
        <Champ id="description" libelle="Description" erreur={errors.description?.message}>
          <Textarea id="description" rows={3} {...register('description')} />
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ id="clientId" libelle="Client" erreur={errors.clientId?.message}>
            <Select
              id="clientId"
              {...register('clientId', { setValueAs: (v: string | null) => v || null })}
            >
              <option value="">— À renseigner —</option>
              {(clients.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </Select>
          </Champ>
          <Champ id="priorite" libelle="Priorité" erreur={errors.priorite?.message}>
            <Select id="priorite" {...register('priorite')}>
              {PRIORITES.map((p) => (
                <option key={p} value={p}>
                  {LIBELLES_PRIORITE[p]}
                </option>
              ))}
            </Select>
          </Champ>
        </div>
        <Champ
          id="chargeEstimeeJH"
          libelle="Charge estimée (jours/homme)"
          erreur={errors.chargeEstimeeJH?.message}
        >
          <Input
            id="chargeEstimeeJH"
            type="number"
            inputMode="decimal"
            min={0}
            step={0.5}
            {...register('chargeEstimeeJH', { setValueAs: nombreOuNull })}
          />
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ
            id="budgetPrevu"
            libelle="Budget prévu (FCFA)"
            erreur={errors.budgetPrevu?.message}
          >
            <Input
              id="budgetPrevu"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              {...register('budgetPrevu', { setValueAs: nombreOuNull })}
            />
          </Champ>
          <Champ
            id="budgetConsomme"
            libelle="Consommé (FCFA)"
            erreur={errors.budgetConsomme?.message}
          >
            <Input
              id="budgetConsomme"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              {...register('budgetConsomme', { setValueAs: nombreOuNull })}
            />
          </Champ>
        </div>
      </form>
    </Panneau>
  );
}
