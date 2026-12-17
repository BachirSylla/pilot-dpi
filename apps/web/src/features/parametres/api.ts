import type { CleParametre, ParametreResume } from '@pilot-dpi/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi } from '../../lib/api.ts';

export function useParametres() {
  return useQuery({
    queryKey: ['parametres'],
    queryFn: () => appelApi<ParametreResume[]>('/parametres'),
  });
}

export function useModifierParametre() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ cle, valeur }: { cle: CleParametre; valeur: number }) =>
      appelApi<ParametreResume>(`/parametres/${cle}`, { methode: 'PATCH', corps: { valeur } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['parametres'] });
      // Les seuils changent le calcul des alertes
      void client.invalidateQueries({ queryKey: ['alertes'] });
      void client.invalidateQueries({ queryKey: ['tableau-de-bord'] });
    },
  });
}
