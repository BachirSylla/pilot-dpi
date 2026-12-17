import type {
  AlerteResume,
  FiltresAlertes,
  IgnorerAlerte,
  ListeAlertes,
} from '@pilot-dpi/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi, chaineRequete } from '../../lib/api.ts';

export function useAlertes(filtres: FiltresAlertes) {
  return useQuery({
    queryKey: ['alertes', filtres],
    queryFn: () =>
      appelApi<ListeAlertes>(
        `/alertes${chaineRequete({ statut: filtres.statut, niveau: filtres.niveau, type: filtres.type, projet: filtres.projet })}`,
      ),
  });
}

export function useIgnorerAlerte() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...corps }: IgnorerAlerte & { id: string }) =>
      appelApi<AlerteResume>(`/alertes/${id}/ignorer`, { methode: 'POST', corps }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['alertes'] });
      void client.invalidateQueries({ queryKey: ['tableau-de-bord'] });
    },
  });
}
