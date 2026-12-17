import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthCommunModule } from './commun/auth/auth-commun.module.js';
import { FichiersModule } from './commun/fichiers/fichiers.module.js';
import { PrismaModule } from './commun/prisma/prisma.module.js';
import { HorlogeModule } from './commun/temps/horloge.js';
import { ConfigurationModule } from './config/configuration.module.js';
import { ActionsModule } from './modules/actions/actions.module.js';
import { AlertesModule } from './modules/alertes/alertes.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BlocagesModule } from './modules/blocages/blocages.module.js';
import { ClientsModule } from './modules/clients/clients.module.js';
import { ComptesRendusModule } from './modules/comptes-rendus/comptes-rendus.module.js';
import { HistoriqueModule } from './modules/historique/historique.module.js';
import { ImportExportModule } from './modules/import-export/import-export.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ParametresModule } from './modules/parametres/parametres.module.js';
import { ProjetsModule } from './modules/projets/projets.module.js';
import { ReunionsModule } from './modules/reunions/reunions.module.js';
import { SanteModule } from './modules/sante/sante.module.js';
import { TableauDeBordModule } from './modules/tableau-de-bord/tableau-de-bord.module.js';
import { UtilisateursModule } from './modules/utilisateurs/utilisateurs.module.js';

@Module({
  imports: [
    // Transverse
    ConfigurationModule,
    PrismaModule,
    HorlogeModule,
    AuthCommunModule,
    FichiersModule,
    // Événements internes entre modules ; un écouteur en erreur ne fait pas échouer l'émetteur
    EventEmitterModule.forRoot({ ignoreErrors: true }),
    // Tâches planifiées (envoi des notifications, rappels) ; les tests les appellent eux-mêmes
    ...(process.env.NODE_ENV === 'test' ? [] : [ScheduleModule.forRoot()]),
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
    AlertesModule,
    TableauDeBordModule,
    NotificationsModule,
    ComptesRendusModule,
  ],
})
export class AppModule {}
