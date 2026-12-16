import type { HistoriqueProjet } from '@pilot-dpi/contrats';
import { useQuery } from '@tanstack/react-query';
import { appelApi } from '../../lib/api.ts';

export function useHistorique(code: string) {
  return useQuery({
    queryKey: ['historique', code],
    queryFn: () => appelApi<HistoriqueProjet>(`/projets/${code}/historique`),
  });
}
