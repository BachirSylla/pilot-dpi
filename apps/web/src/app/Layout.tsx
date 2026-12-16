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
    { vers: '/', libelle: 'Tableau de bord', icone: LayoutDashboard, fin: true },
    { vers: '/projets', libelle: 'Projets', icone: FolderKanban },
    { vers: '/reunions', libelle: 'Réunions', icone: CalendarDays },
    { vers: '/mes-actions', libelle: 'Mes actions', icone: ListChecks },
    ...(administrer
      ? [{ vers: '/administration', libelle: 'Administration', icone: Settings }]
      : []),
  ];

  const classeLien = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-3 rounded-m px-3 py-2 text-s transition-colors hover:bg-surface-2',
      isActive && 'bg-accent-doux font-medium text-accent',
    );

  return (
    <div className="flex min-h-dvh bg-fond text-texte">
      {/* Barre latérale (ordinateur) */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-bordure bg-surface p-4 md:flex">
        <p className="px-3 text-m font-semibold tracking-wide text-accent">PILOT DPI</p>
        <nav aria-label="Navigation principale" className="flex flex-col gap-1">
          {liens.map(({ vers, libelle, icone: Icone, fin }) => (
            <NavLink key={vers} to={vers} end={fin} className={classeLien}>
              <Icone className="size-4" aria-hidden />
              {libelle}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 border-t border-bordure pt-4">
          {moi && (
            <div className="px-3">
              <p className="text-s font-medium">{nomComplet(moi)}</p>
              <p className="text-xs text-texte-doux">{LIBELLES_ROLE[moi.role]}</p>
            </div>
          )}
          <div className="flex gap-1">
            <Button
              variante="discret"
              taille="icone"
              onClick={() => changerTheme(SUIVANT[theme])}
              title={LIBELLES_THEME[theme]}
              aria-label={`${LIBELLES_THEME[theme]} (changer)`}
            >
              <IconeTheme aria-hidden />
            </Button>
            <Button
              variante="discret"
              taille="icone"
              onClick={() => naviguer('/mot-de-passe')}
              title="Changer le mot de passe"
              aria-label="Changer le mot de passe"
            >
              <KeyRound aria-hidden />
            </Button>
            <Button
              variante="discret"
              taille="icone"
              onClick={() =>
                deconnexion.mutate(undefined, { onSettled: () => naviguer('/connexion') })
              }
              title="Se déconnecter"
              aria-label="Se déconnecter"
            >
              <LogOut aria-hidden />
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
        {/* En-tête (mobile) */}
        <header className="flex items-center justify-between border-b border-bordure bg-surface px-4 py-2 md:hidden">
          <p className="font-semibold text-accent">PILOT DPI</p>
          <div className="flex">
            <Button
              variante="discret"
              taille="icone"
              onClick={() => changerTheme(SUIVANT[theme])}
              aria-label={`${LIBELLES_THEME[theme]} (changer)`}
            >
              <IconeTheme aria-hidden />
            </Button>
            <Button
              variante="discret"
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

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
          <Suspense fallback={<SqueletteListe />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Menu en bas d'écran (mobile) */}
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 flex justify-around border-t border-bordure bg-surface md:hidden"
      >
        {liens.map(({ vers, libelle, icone: Icone, fin }) => (
          <NavLink
            key={vers}
            to={vers}
            end={fin}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center gap-0.5 py-2 text-xs text-texte-doux',
                isActive && 'text-accent',
              )
            }
          >
            <Icone className="size-5" aria-hidden />
            <span className="truncate">{libelle}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
