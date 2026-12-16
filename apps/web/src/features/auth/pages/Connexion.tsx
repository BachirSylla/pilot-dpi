import { zodResolver } from '@hookform/resolvers/zod';
import { type Connexion as EntreeConnexion, ConnexionSchema } from '@pilot-dpi/contrats';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router';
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
import { useConnexion, useMoi } from '../api.ts';

export default function Connexion() {
  const { data: moi } = useMoi();
  const connexion = useConnexion();
  const naviguer = useNavigate();
  const origine = (useLocation().state as { depuis?: string } | null)?.depuis ?? '/';
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EntreeConnexion>({ resolver: zodResolver(ConnexionSchema) });

  if (moi)
    return <Navigate to={moi.doitChangerMotDePasse ? '/changer-mot-de-passe' : origine} replace />;

  const envoyer = handleSubmit((valeurs) =>
    connexion.mutate(valeurs, {
      onSuccess: (u) =>
        naviguer(u.doitChangerMotDePasse ? '/changer-mot-de-passe' : origine, { replace: true }),
    }),
  );

  return (
    <main className="flex min-h-dvh items-center justify-center bg-fond p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <p className="text-xs font-semibold tracking-wide text-accent">PILOT DPI</p>
          <CardTitle>
            <span className="text-xl">Connexion</span>
          </CardTitle>
          <CardDescription>Pilotage des projets et des réunions du DPI.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={envoyer} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Adresse e-mail</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                autoFocus
                aria-invalid={!!errors.email}
                {...register('email')}
              />
              {errors.email && <p className="text-xs text-meteo-rouge">{errors.email.message}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="motDePasse">Mot de passe</Label>
              <Input
                id="motDePasse"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.motDePasse}
                {...register('motDePasse')}
              />
              {errors.motDePasse && (
                <p className="text-xs text-meteo-rouge">{errors.motDePasse.message}</p>
              )}
            </div>
            {connexion.isError && <Alert variante="erreur">{messageErreur(connexion.error)}</Alert>}
            <Button type="submit" disabled={connexion.isPending}>
              {connexion.isPending ? 'Connexion…' : 'Se connecter'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
