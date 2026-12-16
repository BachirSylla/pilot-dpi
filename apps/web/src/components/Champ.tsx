import type { ReactNode } from 'react';
import { Label } from './ui/label.tsx';

/**
 * Champ de formulaire : libellé, aide (par exemple la valeur de la dernière réunion)
 * et message d'erreur relié au champ pour les lecteurs d'écran.
 */
export function Champ({
  id,
  libelle,
  aide,
  erreur,
  children,
}: {
  id: string;
  libelle: string;
  aide?: ReactNode;
  erreur?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{libelle}</Label>
      {children}
      {aide && <span className="text-xs text-texte-doux">{aide}</span>}
      {erreur && (
        <p id={`${id}-erreur`} className="text-xs font-medium text-meteo-rouge-texte">
          {erreur}
        </p>
      )}
    </div>
  );
}
