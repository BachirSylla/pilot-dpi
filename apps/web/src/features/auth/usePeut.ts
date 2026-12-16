import { peut, type Permission } from '@pilot-dpi/contrats';
import { useMoi } from './api.ts';

/** Confort d'affichage selon la matrice des droits : l'API reste juge. */
export function usePeut(permission: Permission): boolean {
  const { data: moi } = useMoi();
  return moi ? peut(moi.role, permission) : false;
}
