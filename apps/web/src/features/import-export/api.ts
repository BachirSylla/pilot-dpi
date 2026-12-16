import type { ApercuImport, DecisionsImport, ResultatImport } from '@pilot-dpi/contrats';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { appelApi } from '../../lib/api.ts';

function formulaire(fichier: File, decisions?: DecisionsImport): FormData {
  const donnees = new FormData();
  donnees.append('fichier', fichier);
  if (decisions) donnees.append('decisions', JSON.stringify(decisions));
  return donnees;
}

/** Aperçu de l'import : rien n'est écrit. */
export function useApercuImport() {
  return useMutation({
    mutationFn: (fichier: File) =>
      appelApi<ApercuImport>('/import/projets/apercu', {
        methode: 'POST',
        corps: formulaire(fichier),
      }),
  });
}

export function useConfirmerImport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ fichier, decisions }: { fichier: File; decisions: DecisionsImport }) =>
      appelApi<ResultatImport>('/import/projets/confirmer', {
        methode: 'POST',
        corps: formulaire(fichier, decisions),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['projets'] }),
  });
}
