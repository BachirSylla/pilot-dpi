import { AlertTriangle, Inbox, RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { messageErreur } from '../lib/api.ts';
import { Button } from './ui/button.tsx';
import { Skeleton } from './ui/skeleton.tsx';

/** État vide : dit ce qui manque et l'action à faire. */
export function EtatVide({ titre, children }: { titre: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-l border border-dashed border-bordure p-8 text-center">
      <Inbox className="size-8 text-texte-doux" aria-hidden />
      <p className="font-medium">{titre}</p>
      {children && <div className="text-s text-texte-doux">{children}</div>}
    </div>
  );
}

/** État d'erreur : ce qui s'est passé et comment réessayer. */
export function EtatErreur({ erreur, reessayer }: { erreur: unknown; reessayer?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-l border border-bordure bg-meteo-rouge-fond p-6 text-center text-meteo-rouge-texte"
    >
      <AlertTriangle className="size-6" aria-hidden />
      <p>{messageErreur(erreur)}</p>
      {reessayer && (
        <Button variante="contour" taille="petite" onClick={reessayer}>
          <RotateCw aria-hidden /> Réessayer
        </Button>
      )}
    </div>
  );
}

/** Squelette de chargement d'une liste. */
export function SqueletteListe({ lignes = 8 }: { lignes?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-busy aria-label="Chargement">
      {Array.from({ length: lignes }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}
