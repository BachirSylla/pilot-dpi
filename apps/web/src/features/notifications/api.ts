import type {
  FileNotifications,
  NotificationResume,
  StatutNotification,
} from '@pilot-dpi/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appelApi, chaineRequete } from '../../lib/api.ts';

export function useFileNotifications(statut: StatutNotification | undefined) {
  return useQuery({
    queryKey: ['notifications', statut ?? 'toutes'],
    queryFn: () => appelApi<FileNotifications>(`/notifications${chaineRequete({ statut })}`),
    // La tâche d'envoi passe chaque minute
    refetchInterval: 30_000,
  });
}

export function useReessayerNotification() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      appelApi<NotificationResume>(`/notifications/${id}/reessai`, { methode: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
