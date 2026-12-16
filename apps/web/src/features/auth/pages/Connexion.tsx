import { zodResolver } from '@hookform/resolvers/zod';
import { type Connexion as EntreeConnexion, ConnexionSchema } from '@pilot-dpi/contrats';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Logo } from '../../../components/signature/Logo.tsx';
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
    <main className="grid min-h-dvh bg-fond md:grid-cols-2">
      {/* Panneau d'identité (ordinateur) */}
      <section
        aria-hidden
        className="hidden flex-col justify-between bg-navigation p-12 text-navigation-texte md:flex"
      >
        <p className="flex items-center gap-3 font-titre text-m font-semibold">
          <Logo surFondSombre className="size-8" />
          PILOT DPI
        </p>
        <div className="flex max-w-md flex-col gap-4">
          <p className="font-titre text-2xl leading-tight font-semibold tracking-titre">
            Ce qui a changé passe avant le reste.
          </p>
          <p className="text-s">
            Les projets du Département Production &amp; Ingénierie, d’une réunion à l’autre.
          </p>
        </div>
        <p className="text-xs">ODS · Département Production &amp; Ingénierie</p>
      </section>

      <div className="flex items-center justify-center p-6">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-2 font-titre font-semibold md:hidden">
              <Logo className="size-7" />
              PILOT DPI
            </p>
            <h1 className="text-2xl">Connexion</h1>
            <p className="text-s text-texte-doux">Pilotage des projets et des réunions du DPI.</p>
          </div>
          <form onSubmit={envoyer} noValidate className="flex flex-col gap-5">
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
              {errors.email && (
                <p className="text-xs font-medium text-meteo-rouge-texte">{errors.email.message}</p>
              )}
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
                <p className="text-xs font-medium text-meteo-rouge-texte">
                  {errors.motDePasse.message}
                </p>
              )}
            </div>
            {connexion.isError && <Alert variante="erreur">{messageErreur(connexion.error)}</Alert>}
            <Button type="submit" disabled={connexion.isPending}>
              {connexion.isPending ? 'Connexion…' : 'Se connecter'}
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
