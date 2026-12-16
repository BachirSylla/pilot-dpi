import type { ReactNode } from 'react';
import { Card } from './ui/card.tsx';

/**
 * Carte de la fiche projet : étiquette en capitales (« RISQUES · 2 »), action à droite,
 * contenu ou message vide qui dit quoi faire.
 */
export function SectionCarte({
  titre,
  action,
  vide,
  nombre,
  children,
}: {
  titre: string;
  action?: ReactNode;
  vide: string;
  nombre: number;
  children: ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h2 className="etiquette font-texte tracking-capitales">
          {titre}
          {nombre > 0 && ` · ${nombre}`}
        </h2>
        {action}
      </div>
      {nombre === 0 && <p className="text-s text-texte-doux">{vide}</p>}
      {children}
    </Card>
  );
}
