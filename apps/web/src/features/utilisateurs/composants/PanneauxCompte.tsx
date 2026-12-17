import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CreerUtilisateur,
  CreerUtilisateurSchema,
  LIBELLES_ROLE,
  nomComplet,
  ROLES,
  type UtilisateurResume,
} from '@pilot-dpi/contrats';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { type FieldPath, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Champ } from '../../../components/Champ.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { erreursParChamp, messageErreur } from '../../../lib/api.ts';
import { genererMotDePasse } from '../../../lib/mot-de-passe.ts';
import { useCreerUtilisateur, useReinitialiserMotDePasse } from '../api.ts';

/** Après création ou réinitialisation : le mot de passe à transmettre, affiché une seule fois. */
function MotDePasseATransmettre({
  personne,
  motDePasse,
  message,
}: {
  personne: string;
  motDePasse: string;
  message: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Alert variante="succes">{message}</Alert>
      <p className="text-s">
        Transmettez ce mot de passe temporaire à {personne}. Il ne sera plus affiché ; la personne
        le changera à sa prochaine connexion.
      </p>
      <p className="rounded-m border border-bordure bg-surface-2 p-3 font-chiffres text-l tracking-wider select-all">
        {motDePasse}
      </p>
    </div>
  );
}

type ValeursCompte = z.input<typeof CreerUtilisateurSchema>;

/**
 * Création d'un compte par le coordinateur (F9), avec un mot de passe temporaire.
 * Monté à l'ouverture : chaque ouverture repart à vide avec un nouveau mot de passe.
 */
export function NouveauCompte({ ouvert, onFermer }: { ouvert: boolean; onFermer: () => void }) {
  const creer = useCreerUtilisateur();
  const [cree, setCree] = useState<{ nom: string; motDePasse: string } | null>(null);
  const initiales = (): ValeursCompte => ({
    prenom: '',
    nom: '',
    email: '',
    role: 'MEMBRE',
    telephone: '',
    motDePasseTemporaire: genererMotDePasse(),
  });
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ValeursCompte, unknown, CreerUtilisateur>({
    resolver: zodResolver(CreerUtilisateurSchema),
    defaultValues: initiales(),
  });

  const enregistrer = handleSubmit((donnees) =>
    creer.mutate(
      { ...donnees, telephone: donnees.telephone || undefined },
      {
        onSuccess: (compte) =>
          setCree({ nom: nomComplet(compte), motDePasse: donnees.motDePasseTemporaire }),
        onError: (erreur) => {
          for (const [champ, message] of Object.entries(erreursParChamp(erreur))) {
            setError(champ as FieldPath<ValeursCompte>, { message });
          }
        },
      },
    ),
  );

  return (
    <Panneau
      ouvert={ouvert}
      onFermer={onFermer}
      titre="Nouveau compte"
      description="La personne changera son mot de passe à sa première connexion."
      pied={
        cree ? (
          <Button onClick={onFermer}>Fermer</Button>
        ) : (
          <>
            <Button variante="contour" onClick={onFermer}>
              Annuler
            </Button>
            <Button type="submit" form="form-nouveau-compte" disabled={creer.isPending}>
              Créer le compte
            </Button>
          </>
        )
      }
    >
      {cree ? (
        <MotDePasseATransmettre
          personne={cree.nom}
          motDePasse={cree.motDePasse}
          message={`Compte de ${cree.nom} créé.`}
        />
      ) : (
        <form
          id="form-nouveau-compte"
          onSubmit={enregistrer}
          noValidate
          className="flex flex-col gap-4"
        >
          {creer.isError && <Alert variante="erreur">{messageErreur(creer.error)}</Alert>}
          <div className="grid grid-cols-2 gap-3">
            <Champ id="nc-prenom" libelle="Prénom" erreur={errors.prenom?.message}>
              <Input id="nc-prenom" aria-invalid={!!errors.prenom} {...register('prenom')} />
            </Champ>
            <Champ id="nc-nom" libelle="Nom" erreur={errors.nom?.message}>
              <Input id="nc-nom" aria-invalid={!!errors.nom} {...register('nom')} />
            </Champ>
          </div>
          <Champ id="nc-email" libelle="Adresse e-mail" erreur={errors.email?.message}>
            <Input
              id="nc-email"
              type="email"
              autoComplete="off"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </Champ>
          <div className="grid grid-cols-2 gap-3">
            <Champ id="nc-role" libelle="Rôle" erreur={errors.role?.message}>
              <Select id="nc-role" {...register('role')}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {LIBELLES_ROLE[r]}
                  </option>
                ))}
              </Select>
            </Champ>
            <Champ id="nc-telephone" libelle="Téléphone (facultatif)">
              <Input id="nc-telephone" type="tel" {...register('telephone')} />
            </Champ>
          </div>
          <Champ
            id="nc-mdp"
            libelle="Mot de passe temporaire"
            aide="Généré au hasard ; vous pouvez le remplacer (10 caractères minimum)."
            erreur={errors.motDePasseTemporaire?.message}
          >
            <div className="flex gap-2">
              <Input
                id="nc-mdp"
                autoComplete="off"
                className="font-chiffres"
                aria-invalid={!!errors.motDePasseTemporaire}
                {...register('motDePasseTemporaire')}
              />
              <Button
                variante="contour"
                taille="icone"
                aria-label="Générer un autre mot de passe"
                onClick={() => setValue('motDePasseTemporaire', genererMotDePasse())}
              >
                <RefreshCw aria-hidden />
              </Button>
            </div>
          </Champ>
        </form>
      )}
    </Panneau>
  );
}

/** Réinitialisation du mot de passe par le coordinateur (F9), montée à l'ouverture. */
export function ReinitialiserMotDePasse({
  utilisateur,
  onFermer,
}: {
  utilisateur: UtilisateurResume | null;
  onFermer: () => void;
}) {
  const reinitialiser = useReinitialiserMotDePasse();
  const [motDePasse, setMotDePasse] = useState(genererMotDePasse);
  const [fait, setFait] = useState(false);

  const nom = utilisateur ? nomComplet(utilisateur) : '';
  const confirmer = () =>
    utilisateur &&
    reinitialiser.mutate(
      { id: utilisateur.id, motDePasseTemporaire: motDePasse },
      { onSuccess: () => setFait(true) },
    );

  return (
    <Panneau
      ouvert={!!utilisateur}
      onFermer={onFermer}
      titre={`Réinitialiser le mot de passe de ${nom}`}
      description="L’ancien mot de passe ne fonctionnera plus."
      pied={
        fait ? (
          <Button onClick={onFermer}>Fermer</Button>
        ) : (
          <>
            <Button variante="contour" onClick={onFermer}>
              Annuler
            </Button>
            <Button
              onClick={confirmer}
              disabled={reinitialiser.isPending || motDePasse.length < 10}
            >
              Réinitialiser
            </Button>
          </>
        )
      }
    >
      {fait ? (
        <MotDePasseATransmettre
          personne={nom}
          motDePasse={motDePasse}
          message="Mot de passe réinitialisé."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {reinitialiser.isError && (
            <Alert variante="erreur">{messageErreur(reinitialiser.error)}</Alert>
          )}
          <Champ
            id="rm-mdp"
            libelle="Nouveau mot de passe temporaire"
            aide="Généré au hasard ; vous pouvez le remplacer (10 caractères minimum)."
          >
            <div className="flex gap-2">
              <Input
                id="rm-mdp"
                autoComplete="off"
                className="font-chiffres"
                value={motDePasse}
                onChange={(e) => setMotDePasse(e.target.value)}
              />
              <Button
                variante="contour"
                taille="icone"
                aria-label="Générer un autre mot de passe"
                onClick={() => setMotDePasse(genererMotDePasse())}
              >
                <RefreshCw aria-hidden />
              </Button>
            </div>
          </Champ>
        </div>
      )}
    </Panneau>
  );
}
