import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AuthCommunModule } from './commun/auth/auth-commun.module.js';
import { PrismaModule } from './commun/prisma/prisma.module.js';
import { HorlogeModule } from './commun/temps/horloge.js';
import { ConfigurationModule } from './config/configuration.module.js';
import { ActionsModule } from './modules/actions/actions.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BlocagesModule } from './modules/blocages/blocages.module.js';
import { ClientsModule } from './modules/clients/clients.module.js';
import { HistoriqueModule } from './modules/historique/historique.module.js';
import { ImportExportModule } from './modules/import-export/import-export.module.js';
import { ParametresModule } from './modules/parametres/parametres.module.js';
import { ProjetsModule } from './modules/projets/projets.module.js';
import { ReunionsModule } from './modules/reunions/reunions.module.js';
import { SanteModule } from './modules/sante/sante.module.js';
import { UtilisateursModule } from './modules/utilisateurs/utilisateurs.module.js';

@Module({
  imports: [
    // Transverse
    ConfigurationModule,
    PrismaModule,
    HorlogeModule,
    AuthCommunModule,
    // Événements internes entre modules ; un écouteur en erreur ne fait pas échouer l'émetteur
    EventEmitterModule.forRoot({ ignoreErrors: true }),
    // Domaines
    SanteModule,
    AuthModule,
    UtilisateursModule,
    ClientsModule,
    ParametresModule,
    ProjetsModule,
    ActionsModule,
    BlocagesModule,
    ReunionsModule,
    HistoriqueModule,
    ImportExportModule,
  ],
})
export class AppModule {}
