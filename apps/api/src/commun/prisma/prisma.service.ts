import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { CONFIGURATION, type Configuration } from '../../config/configuration.js';
import { Prisma, PrismaClient } from '../../generated/prisma/client.js';

export type ClientTransaction = Prisma.TransactionClient;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(CONFIGURATION) config: Configuration) {
    super({ adapter: new PrismaPg({ connectionString: config.DATABASE_URL }) });
  }

  /**
   * Toute écriture métier passe par ici (règle d'or n° 5) : une transaction qui
   * positionne `app.utilisateur_id`, lu par le trigger d'historique pour l'auteur.
   * `null` : écriture du système (amorçage, tâches planifiées).
   */
  async executerEnTantQue<T>(
    utilisateurId: string | null,
    travail: (tx: ClientTransaction) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(
      async (tx) => {
        if (utilisateurId) {
          await tx.$executeRaw`SELECT set_config('app.utilisateur_id', ${utilisateurId}, true)`;
        }
        return travail(tx);
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
