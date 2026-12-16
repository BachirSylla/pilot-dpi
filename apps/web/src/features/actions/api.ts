import type { ActionDetail, ModifierAction } from '@pilot-dpi/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi, chaineRequete } from '../../lib/api.ts';

export interface FiltresActionsWeb {
  responsable?: string;
  statut?: string;
  projet?: string;
  reunion?: number;
}

export function useActions(filtres: FiltresActionsWeb) {
  return useQuery({
    queryKey: ['actions', filtres],
    queryFn: () => appelApi<ActionDetail[]>(`/actions${chaineRequete({ ...filtres })}`),
  });
}

/** Statut, commentaire (chacun pour ses actions), échéance (coordinateur). */
export function useModifierAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...donnees }: ModifierAction & { id: string }) =>
      appelApi<ActionDetail>(`/actions/${id}`, { methode: 'PATCH', corps: donnees }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['actions'] });
      void client.invalidateQueries({ queryKey: ['reunions'] });
      void client.invalidateQueries({ queryKey: ['projets'] });
    },
  });
}
