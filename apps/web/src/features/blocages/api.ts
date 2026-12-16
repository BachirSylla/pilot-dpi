import type { BlocageDetail, CreerBlocage, ModifierBlocage } from '@pilot-dpi/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi } from '../../lib/api.ts';

/** Blocages ouverts (pour rattacher un blocage transverse existant à un projet). */
export function useBlocagesOuverts(actif = true) {
  return useQuery({
    queryKey: ['blocages', 'ouverts'],
    queryFn: () => appelApi<BlocageDetail[]>('/blocages?statut=OUVERT'),
    enabled: actif,
  });
}

export function useBlocagesMutations() {
  const client = useQueryClient();
  const options = {
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['blocages'] });
      void client.invalidateQueries({ queryKey: ['projets'] });
      void client.invalidateQueries({ queryKey: ['historique'] });
    },
  };
  return {
    creer: useMutation({
      mutationFn: (b: CreerBlocage) =>
        appelApi<BlocageDetail>('/blocages', { methode: 'POST', corps: b }),
      ...options,
    }),
    modifier: useMutation({
      mutationFn: ({ id, ...b }: ModifierBlocage & { id: string }) =>
        appelApi<BlocageDetail>(`/blocages/${id}`, { methode: 'PATCH', corps: b }),
      ...options,
    }),
    lier: useMutation({
      mutationFn: ({ id, code }: { id: string; code: string }) =>
        appelApi<BlocageDetail>(`/blocages/${id}/projets/${code}`, { methode: 'PUT' }),
      ...options,
    }),
    delier: useMutation({
      mutationFn: ({ id, code }: { id: string; code: string }) =>
        appelApi<BlocageDetail>(`/blocages/${id}/projets/${code}`, { methode: 'DELETE' }),
      ...options,
    }),
    supprimer: useMutation({
      mutationFn: (id: string) => appelApi<void>(`/blocages/${id}`, { methode: 'DELETE' }),
      ...options,
    }),
  };
}
