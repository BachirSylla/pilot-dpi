import type { ReactNode } from 'react';
import { cn } from '../lib/utils.ts';

/**
 * Écran de réunion : TOUJOURS en thème sombre, quel que soit le thème choisi par
 * l'utilisateur (docs/design/README.md §5), pour être lisible à trois mètres en
 * projection. Les tokens sombres s'appliquent à tout ce qui est à l'intérieur.
 * L'écran de réunion (étape 3) s'affiche dans ce conteneur.
 */
export function ModeProjection({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div data-theme="dark" className={cn('min-h-dvh bg-fond text-texte', className)}>
      {children}
    </div>
  );
}
