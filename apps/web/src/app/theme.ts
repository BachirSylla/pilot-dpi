import { useCallback, useEffect, useState } from 'react';

export type Theme = 'systeme' | 'clair' | 'sombre';
const CLE = 'pilot-dpi.theme';

function appliquer(theme: Theme): void {
  const racine = document.documentElement;
  if (theme === 'systeme') racine.removeAttribute('data-theme');
  else racine.setAttribute('data-theme', theme === 'sombre' ? 'dark' : 'light');
}

/** Thème clair, sombre ou système (par défaut), mémorisé sur le poste. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(CLE) as Theme | null) ?? 'systeme',
  );
  useEffect(() => appliquer(theme), [theme]);
  const changer = useCallback((t: Theme) => {
    localStorage.setItem(CLE, t);
    setTheme(t);
  }, []);
  return [theme, changer];
}
