import { LIBELLES_ROLE, nomComplet } from '@pilot-dpi/contrats';
import {
  CalendarDays,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { Suspense } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { SqueletteListe } from '../components/Etats.tsx';
import { Logo } from '../components/signature/Logo.tsx';
import { Button } from '../components/ui/button.tsx';
import { cn } from '../lib/utils.ts';
import { useDeconnexion, useMoi } from '../features/auth/api.ts';
import { usePeut } from '../features/auth/usePeut.ts';
import { type Theme, useTheme } from './theme.ts';

const ICONES_THEME: Record<Theme, typeof Sun> = { systeme: Monitor, clair: Sun, sombre: Moon };
const SUIVANT: Record<Theme, Theme> = { systeme: 'clair', clair: 'sombre', sombre: 'systeme' };
const LIBELLES_THEME: Record<Theme, string> = {
  systeme: 'Thème du système',
  clair: 'Thème clair',
  sombre: 'Thème sombre',
};

export function Layout() {
  const { data: moi } = useMoi();
  const administrer = usePeut('administrer');
  const deconnexion = useDeconnexion();
  const naviguer = useNavigate();
  const [theme, changerTheme] = useTheme();
  const IconeTheme = ICONES_THEME[theme];

  const liens = [
    { vers: '/', libelle: 'Tableau de bord', court: 'Accueil', icone: LayoutDashboard, fin: true },
    { vers: '/projets', libelle: 'Projets', icone: FolderKanban },
    { vers: '/reunions', libelle: 'Réunions', icone: CalendarDays },
    { vers: '/mes-actions', libelle: 'Mes actions', icone: ListChecks },
    ...(administrer
      ? [{ vers: '/administration', libelle: 'Administration', court: 'Admin', icone: Settings }]
      : []),
  ];

  const classeLien = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex min-h-11 items-center gap-3 rounded-m px-3 text-s text-navigation-texte transition-colors hover:bg-navigation-actif',
      isActive && 'bg-navigation-actif font-semibold',
    );
  const classeIconeNav =
    'inline-flex size-9 items-center justify-center rounded-m text-navigation-texte transition-colors hover:bg-navigation-actif [&_svg]:size-4';
  const initiales = moi ? `${moi.prenom[0] ?? ''}${moi.nom[0] ?? ''}`.toUpperCase() : '';

  return (
    <div className="flex min-h-dvh bg-fond text-texte">
      {/* Barre latérale (ordinateur) */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col gap-8 bg-navigation p-4 md:flex">
        <p className="flex items-center gap-3 px-2 pt-2 font-titre text-m font-semibold text-navigation-texte">
          <Logo surFondSombre />
          PILOT DPI
        </p>
        <nav aria-label="Navigation principale" className="flex flex-col gap-1">
          {liens.map(({ vers, libelle, icone: Icone, fin }) => (
            <NavLink key={vers} to={vers} end={fin} className={classeLien}>
              <Icone className="size-4" aria-hidden />
              {libelle}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3 border-t border-navigation-actif pt-4">
          {moi && (
            <div className="flex items-center gap-3 px-1">
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-texte"
              >
                {initiales}
              </span>
              <div className="min-w-0">
                <p className="truncate text-s font-semibold text-navigation-texte">
                  {nomComplet(moi)}
                </p>
                <p className="text-xs text-navigation-texte">{LIBELLES_ROLE[moi.role]}</p>
              </div>
            </div>
          )}
          <div className="flex gap-1">
            <button
              type="button"
              className={classeIconeNav}
              onClick={() => changerTheme(SUIVANT[theme])}
              title={LIBELLES_THEME[theme]}
              aria-label={`${LIBELLES_THEME[theme]} (changer)`}
            >
              <IconeTheme aria-hidden />
            </button>
            <button
              type="button"
              className={classeIconeNav}
              onClick={() => naviguer('/mot-de-passe')}
              title="Changer le mot de passe"
              aria-label="Changer le mot de passe"
            >
              <KeyRound aria-hidden />
            </button>
            <button
              type="button"
              className={classeIconeNav}
              onClick={() =>
                deconnexion.mutate(undefined, { onSettled: () => naviguer('/connexion') })
              }
              title="Se déconnecter"
              aria-label="Se déconnecter"
            >
              <LogOut aria-hidden />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
        {/* En-tête (mobile) */}
        <header className="flex items-center justify-between border-b border-bordure bg-surface px-4 py-2 md:hidden">
          <p className="flex items-center gap-2 font-titre font-semibold">
            <Logo className="size-6" />
            PILOT DPI
          </p>
          <div className="flex">
            <Button
              variante="fantome"
              taille="icone"
              onClick={() => changerTheme(SUIVANT[theme])}
              aria-label={`${LIBELLES_THEME[theme]} (changer)`}
            >
              <IconeTheme aria-hidden />
            </Button>
            <Button
              variante="fantome"
              taille="icone"
              onClick={() =>
                deconnexion.mutate(undefined, { onSettled: () => naviguer('/connexion') })
              }
              aria-label="Se déconnecter"
            >
              <LogOut aria-hidden />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:px-10 md:py-8">
          <Suspense fallback={<SqueletteListe />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Menu en bas d'écran (mobile) */}
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-bordure bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {liens.map(({ vers, libelle, court, icone: Icone, fin }) => (
          <NavLink
            key={vers}
            to={vers}
            end={fin}
            className={({ isActive }) =>
              cn(
                'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-legende text-texte-doux',
                isActive && 'font-semibold text-accent',
              )
            }
          >
            <Icone className="size-5" aria-hidden />
            <span className="truncate">{court ?? libelle}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
