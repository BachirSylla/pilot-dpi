import { zodResolver } from '@hookform/resolvers/zod';
import {
  LIBELLES_METEO,
  LIBELLES_STATUT_PROJET,
  type MajFiche,
  MajFicheSchema,
  METEOS,
  type Meteo,
  type ProjetDetail,
  STATUTS_PROJET,
  suggererFinDeProjet,
  verifierReglesProjet,
} from '@pilot-dpi/contrats';
import { Lightbulb } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type FieldPath, useForm, useWatch } from 'react-hook-form';
import { Champ } from '../../../components/Champ.tsx';
import { Delta, PictoMeteo } from '../../../components/signature/index.ts';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { Textarea } from '../../../components/ui/textarea.tsx';
import { erreursParChamp, messageErreur } from '../../../lib/api.ts';
import { dateDuJourIso, formaterDate, formaterPourcent } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useMoi } from '../../auth/api.ts';
import { useMajFiche, useUtilisateurs, useValiderFiche } from '../api.ts';
import { ecartJours } from '../mouvement.ts';

const CLASSES_METEO: Record<Meteo, string> = {
  VERT: 'peer-checked:border-meteo-vert peer-checked:bg-meteo-vert-fond peer-checked:text-meteo-vert-texte',
  ORANGE:
    'peer-checked:border-meteo-orange peer-checked:bg-meteo-orange-fond peer-checked:text-meteo-orange-texte',
  ROUGE:
    'peer-checked:border-meteo-rouge peer-checked:bg-meteo-rouge-fond peer-checked:text-meteo-rouge-texte',
};

type Valeurs = MajFiche;

function valeursInitiales(p: ProjetDetail): Valeurs {
  return {
    statut: p.statut,
    meteo: p.meteo,
    avancement: p.avancement,
    faitMarquant: p.faitMarquant ?? '',
    dateDebut: p.dateDebut,
    dateFinPrevue: p.dateFinPrevue,
  };
}

/**
 * Mise à jour de la fiche (F2) : pré-remplie, valeurs de la dernière réunion à côté de
 * chaque champ, règles vérifiées à la saisie, « Rien de nouveau ». Plein écran sur mobile,
 * boutons en bas, sous le pouce.
 */
export function PanneauMiseAJour({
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
  const maj = useMajFiche(projet.code);
  const valider = useValiderFiche(projet.code);
  const { data: moi } = useMoi();
  const utilisateurs = useUtilisateurs();
  const [actionDemandee, setActionDemandee] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<Valeurs>({
    resolver: zodResolver(MajFicheSchema),
    defaultValues: valeursInitiales(projet),
    shouldUnregister: true,
  });

  useEffect(() => {
    if (ouvert) {
      reset(valeursInitiales(projet));
      maj.reset();
      valider.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement à l'ouverture
  }, [ouvert]);

  const fermer = () => {
    setActionDemandee(false);
    onFermer();
  };

  const valeurs = useWatch({ control }) as Valeurs;
  const reference = projet.derniereReunion;
  const nbActions = projet.actionsOuvertes.length;
  const meteoAlerte = valeurs.meteo === 'ORANGE' || valeurs.meteo === 'ROUGE';
  // RG-07 : au passage à l'orange ou au rouge sans action ouverte, on propose de la créer ici
  const actionObligatoire = meteoAlerte && nbActions === 0;
  const afficherAction = actionObligatoire || actionDemandee;

  const violations = verifierReglesProjet({
    statut: valeurs.statut,
    meteo: valeurs.meteo ?? null,
    avancement: Number.isFinite(valeurs.avancement) ? valeurs.avancement : -1,
    dateDebut: valeurs.dateDebut || null,
    dateFinPrevue: valeurs.dateFinPrevue || null,
    faitMarquant: valeurs.faitMarquant ?? null,
    nbActionsOuvertes: nbActions + (afficherAction ? 1 : 0),
  });
  const regle = (champ: string) => violations.find((v) => v.champ === champ)?.message;

  const enregistrer = handleSubmit((donnees) => {
    if (violations.length) return;
    maj.mutate(
      {
        ...donnees,
        dateDebut: donnees.dateDebut || null,
        dateFinPrevue: donnees.dateFinPrevue || null,
      },
      {
        onSuccess: () => {
          onEnregistre('Fiche mise à jour.');
          fermer();
        },
        onError: (erreur) => {
          for (const [champ, message] of Object.entries(erreursParChamp(erreur))) {
            setError(champ as FieldPath<Valeurs>, { message });
          }
        },
      },
    );
  });

  const rienDeNouveau = () =>
    valider.mutate(undefined, {
      onSuccess: () => {
        onEnregistre('Fiche validée : rien de nouveau.');
        fermer();
      },
    });

  const erreurServeur = maj.error ?? valider.error;
  const glissement = ecartJours(reference?.dateFinPrevue, valeurs.dateFinPrevue);
  const enCours = maj.isPending || valider.isPending;
  const avant = (texte: string | null | undefined) =>
    reference ? `Réunion n° ${reference.reunionNumero} : ${texte ?? '—'}` : undefined;

  return (
    <Panneau
      ouvert={ouvert}
      onFermer={fermer}
      titre="Mettre à jour ma fiche"
      description={`${projet.code} · ${projet.nom}`}
      pied={
        <>
          <Button
            variante="secondaire"
            onClick={rienDeNouveau}
            disabled={enCours || isDirty}
            title={isDirty ? 'Vous avez modifié la fiche : validez vos changements.' : undefined}
          >
            Rien de nouveau
          </Button>
          <Button type="submit" form="form-maj-fiche" disabled={enCours}>
            {maj.isPending ? 'Enregistrement…' : 'Valider ma fiche'}
          </Button>
        </>
      }
    >
      <form id="form-maj-fiche" onSubmit={enregistrer} noValidate className="flex flex-col gap-5">
        {erreurServeur && <Alert variante="erreur">{messageErreur(erreurServeur)}</Alert>}

        <Champ
          id="avancement"
          libelle="Avancement"
          aide={avant(reference ? formaterPourcent(reference.avancement) : null)}
          erreur={errors.avancement?.message ?? regle('avancement')}
        >
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              aria-label="Avancement (curseur)"
              className="h-9 flex-1 accent-accent"
              value={Number.isFinite(valeurs.avancement) ? valeurs.avancement : 0}
              onChange={(e) =>
                setValue('avancement', Number(e.target.value), { shouldDirty: true })
              }
            />
            <div className="flex items-center gap-1">
              <Input
                id="avancement"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                className="chiffres w-20 text-right"
                aria-invalid={!!(errors.avancement ?? regle('avancement'))}
                {...register('avancement', { valueAsNumber: true })}
              />
              <span className="text-s text-texte-doux">%</span>
              {reference && Number.isFinite(valeurs.avancement) && (
                <Delta
                  valeur={valeurs.avancement - reference.avancement}
                  className="ml-1 w-9 text-xs"
                />
              )}
            </div>
          </div>
        </Champ>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-s font-semibold">Météo</legend>
          <div className="grid grid-cols-3 gap-2">
            {METEOS.map((m) => {
              return (
                <label key={m} className="relative">
                  <input
                    type="radio"
                    value={m}
                    className="peer sr-only"
                    {...register('meteo', { setValueAs: (v: string | null) => v || null })}
                  />
                  <span
                    className={cn(
                      'flex h-11 cursor-pointer items-center justify-center gap-2 rounded-m trait-fort border-bordure-forte bg-surface text-s font-semibold transition-colors peer-focus-visible:shadow-(--anneau-focus) hover:bg-surface-2',
                      CLASSES_METEO[m],
                    )}
                  >
                    <PictoMeteo meteo={m} decoratif />
                    {LIBELLES_METEO[m]}
                  </span>
                </label>
              );
            })}
          </div>
          {reference && (
            <span className="text-xs text-texte-doux">
              {avant(reference.meteo ? LIBELLES_METEO[reference.meteo] : 'non renseignée')}
            </span>
          )}
          {(errors.meteo?.message ?? regle('meteo')) && (
            <p className="text-xs font-medium text-meteo-rouge-texte">
              {errors.meteo?.message ?? regle('meteo')}
            </p>
          )}
        </fieldset>

        {afficherAction && (
          <section
            aria-labelledby="titre-action"
            className={cn(
              'flex flex-col gap-3 rounded-m p-4',
              actionObligatoire && valeurs.meteo === 'ROUGE'
                ? 'bg-meteo-rouge-fond'
                : actionObligatoire
                  ? 'bg-meteo-orange-fond'
                  : 'bg-surface-2',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 id="titre-action" className="text-s font-semibold">
                Action à mener
              </h3>
              {!actionObligatoire && (
                <Button variante="discret" taille="petite" onClick={() => setActionDemandee(false)}>
                  Retirer
                </Button>
              )}
            </div>
            {actionObligatoire && (
              <p
                className={cn(
                  'text-s',
                  valeurs.meteo === 'ROUGE' ? 'text-meteo-rouge-texte' : 'text-meteo-orange-texte',
                )}
              >
                <strong>
                  Un projet {valeurs.meteo === 'ROUGE' ? 'au rouge' : 'à l’orange'} a besoin d’une
                  action ouverte.
                </strong>{' '}
                Ajoutez-la ici, elle sera rattachée au projet.
              </p>
            )}
            <Champ
              id="action-libelle"
              libelle="Quoi ?"
              erreur={errors.nouvelleAction?.libelle?.message}
            >
              <Input
                id="action-libelle"
                placeholder="Ex. : relancer l’équipe infrastructure"
                aria-invalid={!!errors.nouvelleAction?.libelle}
                {...register('nouvelleAction.libelle')}
              />
            </Champ>
            <div className="grid grid-cols-2 gap-3">
              <Champ
                id="action-responsable"
                libelle="Qui ?"
                erreur={errors.nouvelleAction?.responsableId?.message}
              >
                <Select
                  id="action-responsable"
                  defaultValue={moi?.id}
                  {...register('nouvelleAction.responsableId')}
                >
                  {(utilisateurs.data ?? [])
                    .filter((u) => u.actif)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.prenom} {u.nom.toUpperCase()}
                      </option>
                    ))}
                </Select>
              </Champ>
              <Champ
                id="action-echeance"
                libelle="Pour quand ?"
                erreur={errors.nouvelleAction?.echeance?.message}
              >
                <Input
                  id="action-echeance"
                  type="date"
                  min={dateDuJourIso()}
                  defaultValue={dateDuJourIso(7)}
                  {...register('nouvelleAction.echeance')}
                />
              </Champ>
            </div>
          </section>
        )}
        {meteoAlerte && !afficherAction && (
          <Button
            variante="discret"
            taille="petite"
            className="self-start"
            onClick={() => setActionDemandee(true)}
          >
            + Action
          </Button>
        )}

        <Champ
          id="faitMarquant"
          libelle="Fait marquant"
          erreur={errors.faitMarquant?.message ?? regle('faitMarquant')}
        >
          <Textarea
            id="faitMarquant"
            rows={3}
            placeholder="Ce qui a changé depuis la dernière réunion"
            aria-invalid={!!(errors.faitMarquant ?? regle('faitMarquant'))}
            {...register('faitMarquant')}
          />
          {reference?.faitMarquant && (
            <p className="text-xs whitespace-pre-line text-texte-doux">
              Réunion n° {reference.reunionNumero} : « {reference.faitMarquant} »
            </p>
          )}
        </Champ>

        <Champ
          id="statut"
          libelle="Statut"
          aide={avant(reference ? LIBELLES_STATUT_PROJET[reference.statut] : null)}
          erreur={errors.statut?.message}
        >
          <Select id="statut" {...register('statut')}>
            {STATUTS_PROJET.map((s) => (
              <option key={s} value={s}>
                {LIBELLES_STATUT_PROJET[s]}
              </option>
            ))}
          </Select>
        </Champ>

        {suggererFinDeProjet(valeurs) && (
          <Alert variante="info">
            <Lightbulb aria-hidden />
            <div className="flex flex-col gap-2">
              <p>Le projet est à 100 % : est-il terminé, ou passé en maintenance ?</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  taille="petite"
                  variante="contour"
                  onClick={() => setValue('statut', 'TERMINE', { shouldDirty: true })}
                >
                  Terminé
                </Button>
                <Button
                  taille="petite"
                  variante="contour"
                  onClick={() => setValue('statut', 'EN_MAINTENANCE', { shouldDirty: true })}
                >
                  En maintenance
                </Button>
              </div>
            </div>
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Champ
            id="dateDebut"
            libelle="Début"
            aide={reference ? avant(formaterDate(reference.dateDebut)) : undefined}
            erreur={errors.dateDebut?.message}
          >
            <Input
              id="dateDebut"
              type="date"
              {...register('dateDebut', { setValueAs: (v: string) => v || null })}
            />
          </Champ>
          <Champ
            id="dateFinPrevue"
            libelle="Fin prévue"
            aide={reference ? avant(formaterDate(reference.dateFinPrevue)) : undefined}
            erreur={errors.dateFinPrevue?.message ?? regle('dateFinPrevue')}
          >
            <div className="relative">
              <Input
                id="dateFinPrevue"
                type="date"
                aria-invalid={!!(errors.dateFinPrevue ?? regle('dateFinPrevue'))}
                {...register('dateFinPrevue', { setValueAs: (v: string) => v || null })}
              />
              {glissement && (
                <Delta
                  valeur={glissement}
                  unite="jours"
                  className="pointer-events-none absolute top-1/2 right-10 -translate-y-1/2"
                />
              )}
            </div>
          </Champ>
        </div>

        {!reference && (
          <p className="text-xs text-texte-doux">
            Aucune réunion clôturée pour l’instant : les valeurs de la dernière réunion
            s’afficheront ici à côté de chaque champ.
          </p>
        )}
      </form>
    </Panneau>
  );
}
