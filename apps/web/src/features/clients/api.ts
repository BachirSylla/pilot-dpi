import type { ClientResume, CreerClient, ModifierClient } from '@pilot-dpi/contrats';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { appelApi } from '../../lib/api.ts';

/** La liste des clients (`useClients`) est lue dans `features/projets/api.ts`. */
export function useCreerClient() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (donnees: CreerClient) =>
      appelApi<ClientResume>('/clients', { methode: 'POST', corps: donnees }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['clients'] }),
  });
}

export function useModifierClient() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...donnees }: ModifierClient & { id: string }) =>
      appelApi<ClientResume>(`/clients/${id}`, { methode: 'PATCH', corps: donnees }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['clients'] });
      // Le nom du client apparaît dans la liste et les fiches des projets
      void client.invalidateQueries({ queryKey: ['projets'] });
    },
  });
}
