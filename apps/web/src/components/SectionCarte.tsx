import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card.tsx';

/** Carte de la fiche projet : titre, action à droite, liste ou message vide. */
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
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle className="text-m">{titre}</CardTitle>
        {action}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {nombre === 0 && <p className="text-s text-texte-doux">{vide}</p>}
        {children}
      </CardContent>
    </Card>
  );
}
