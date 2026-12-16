import { Module } from '@nestjs/common';
import { AuthCommunModule } from './commun/auth/auth-commun.module.js';
import { PrismaModule } from './commun/prisma/prisma.module.js';
import { HorlogeModule } from './commun/temps/horloge.js';
import { ConfigurationModule } from './config/configuration.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { ClientsModule } from './modules/clients/clients.module.js';
import { ImportExportModule } from './modules/import-export/import-export.module.js';
import { ParametresModule } from './modules/parametres/parametres.module.js';
import { ProjetsModule } from './modules/projets/projets.module.js';
import { SanteModule } from './modules/sante/sante.module.js';
import { UtilisateursModule } from './modules/utilisateurs/utilisateurs.module.js';

@Module({
  imports: [
    // Transverse
    ConfigurationModule,
    PrismaModule,
    HorlogeModule,
    AuthCommunModule,
    // Domaines
    SanteModule,
    AuthModule,
    UtilisateursModule,
    ClientsModule,
    ParametresModule,
    ProjetsModule,
    ImportExportModule,
  ],
})
export class AppModule {}
