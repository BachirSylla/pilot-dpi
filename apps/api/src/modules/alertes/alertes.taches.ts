import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AlertesService } from './alertes.service.js';

/** Calcul horaire des alertes (docs/04-regles-metier.md §4). Désactivé dans les tests. */
@Injectable()
export class TachesAlertes {
  private readonly journal = new Logger(TachesAlertes.name);

  constructor(private readonly alertes: AlertesService) {}

  @Cron(CronExpression.EVERY_HOUR, { name: 'calcul-alertes', timeZone: 'Africa/Dakar' })
  async calculer(): Promise<void> {
    try {
      const bilan = await this.alertes.recalculer();
      this.journal.log(
        `Alertes : ${bilan.actives} active(s), ${bilan.creees} nouvelle(s), ${bilan.resolues} résolue(s).`,
      );
    } catch (erreur) {
      this.journal.error(`Calcul des alertes : ${String(erreur)}`);
    }
  }
}
