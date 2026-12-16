import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { dateDuJour, Horloge } from '../../commun/temps/horloge.js';
import { NotificationsService } from './notifications.service.js';
import { PlanificationNotificationsService } from './planification.service.js';

/**
 * Tâches planifiées (@nestjs/schedule), heure de Dakar. Désactivées dans les tests
 * automatisés, qui appellent directement les services.
 */
@Injectable()
export class TachesNotifications {
  private readonly journal = new Logger(TachesNotifications.name);

  constructor(
    private readonly horloge: Horloge,
    private readonly notifications: NotificationsService,
    private readonly planification: PlanificationNotificationsService,
  ) {}

  /** Envoi de la file, toutes les minutes. */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'envoi-notifications' })
  async envoyer(): Promise<void> {
    try {
      await this.notifications.traiterFile();
    } catch (erreur) {
      this.journal.error(`Envoi des notifications : ${String(erreur)}`);
    }
  }

  /** Rappels de mise à jour et relances d'actions, chaque jour à 8 h. */
  @Cron('0 8 * * *', { name: 'rappels-et-relances', timeZone: 'Africa/Dakar' })
  async quotidien(): Promise<void> {
    const aujourdhui = dateDuJour(this.horloge.maintenant());
    for (const [nom, tache] of [
      ['Rappels de mise à jour', () => this.planification.planifierRappels(aujourdhui)],
      ['Relances d’actions', () => this.planification.planifierRelances(aujourdhui)],
    ] as const) {
      try {
        const n = await tache();
        this.journal.log(`${nom} : ${n} e-mail(s) planifié(s).`);
      } catch (erreur) {
        this.journal.error(`${nom} : ${String(erreur)}`);
      }
    }
  }
}
