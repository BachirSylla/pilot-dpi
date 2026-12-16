import { zodResolver } from '@hookform/resolvers/zod';
import {
  type ChangerMotDePasse as EntreeChangement,
  ChangerMotDePasseSchema,
  LONGUEUR_MIN_MOT_DE_PASSE,
} from '@pilot-dpi/contrats';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Label } from '../../../components/ui/label.tsx';
import { messageErreur } from '../../../lib/api.ts';
import { useChangerMotDePasse, useMoi } from '../api.ts';

export default function ChangerMotDePasse() {
  const { data: moi } = useMoi();
  const changer = useChangerMotDePasse();
  const naviguer = useNavigate();
  const [succes, setSucces] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EntreeChangement>({ resolver: zodResolver(ChangerMotDePasseSchema) });

  const premiereConnexion = moi?.doitChangerMotDePasse ?? false;
  const envoyer = handleSubmit((valeurs) =>
    changer.mutate(valeurs, {
      onSuccess: () => (premiereConnexion ? naviguer('/', { replace: true }) : setSucces(true)),
    }),
  );

  const formulaire = (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Changer le mot de passe</CardTitle>
        <CardDescription>
          {premiereConnexion
            ? 'Première connexion : choisissez votre mot de passe pour continuer.'
            : `Au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={envoyer} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="motDePasseActuel">
              {premiereConnexion ? 'Mot de passe temporaire' : 'Mot de passe actuel'}
            </Label>
            <Input
              id="motDePasseActuel"
              type="password"
              autoComplete="current-password"
              aria-invalid={!!errors.motDePasseActuel}
              {...register('motDePasseActuel')}
            />
            {errors.motDePasseActuel && (
              <p className="text-xs text-meteo-rouge-texte">{errors.motDePasseActuel.message}</p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nouveauMotDePasse">Nouveau mot de passe</Label>
            <Input
              id="nouveauMotDePasse"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.nouveauMotDePasse}
              {...register('nouveauMotDePasse')}
            />
            {errors.nouveauMotDePasse && (
              <p className="text-xs text-meteo-rouge-texte">{errors.nouveauMotDePasse.message}</p>
            )}
          </div>
          {changer.isError && <Alert variante="erreur">{messageErreur(changer.error)}</Alert>}
          {succes && <Alert variante="succes">Mot de passe changé.</Alert>}
          <Button type="submit" disabled={changer.isPending}>
            Enregistrer le mot de passe
          </Button>
        </form>
      </CardContent>
    </Card>
  );

  return premiereConnexion ? (
    <main className="flex min-h-dvh items-center justify-center bg-fond p-4">{formulaire}</main>
  ) : (
    <div className="flex justify-center">{formulaire}</div>
  );
}
