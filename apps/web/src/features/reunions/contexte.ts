import { createContext, useContext } from 'react';
import type { FileEnregistrement } from './fileEnregistrement.ts';

/** File d'enregistrement de la séance, partagée par les zones de saisie. */
export const ContexteFile = createContext<FileEnregistrement | null>(null);

export function useFile(): FileEnregistrement {
  const file = useContext(ContexteFile);
  if (!file) throw new Error('useFile hors de l’écran de réunion');
  return file;
}

export const cheminNotes = (numero: number, code: string) => `/reunions/${numero}/projets/${code}`;
export const cheminPointDivers = (numero: number, id: string) =>
  `/reunions/${numero}/points-divers/${id}`;
