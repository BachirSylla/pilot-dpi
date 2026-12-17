import { z } from 'zod';
import {
  STATUTS_NOTIFICATION,
  type CanalNotification,
  type StatutNotification,
  type TypeNotification,
} from './enums.js';

/** Nombre maximal de tentatives d'envoi (docs/04-regles-metier.md §5). */
export const TENTATIVES_MAX_NOTIFICATION = 3;
/** Délai avant la 2e puis la 3e tentative, en minutes. */
export const DELAIS_NOUVEL_ESSAI_MINUTES = [5, 30] as const;

/** Administration : la file des notifications et ses échecs. */
export interface NotificationResume {
  id: string;
  type: TypeNotification;
  canal: CanalNotification;
  statut: StatutNotification;
  sujet: string;
  destinataire: { id: string; prenom: string; nom: string; email: string };
  tentatives: number;
  erreur: string | null;
  planifieeAt: string;
  envoyeeAt: string | null;
  createdAt: string;
}

export const FiltresNotificationsSchema = z.object({
  statut: z.enum(STATUTS_NOTIFICATION).optional(),
});
export type FiltresNotifications = z.infer<typeof FiltresNotificationsSchema>;

export interface FileNotifications {
  compteurs: Record<StatutNotification, number>;
  /** Les 200 plus récentes du statut demandé (toutes si aucun) */
  notifications: NotificationResume[];
}

/** « Relancer les retardataires » : nombre de personnes à qui le rappel part. */
export interface ResultatRelanceFiches {
  personnes: number;
}
