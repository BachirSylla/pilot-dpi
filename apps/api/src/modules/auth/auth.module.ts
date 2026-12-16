import { Module } from '@nestjs/common';
import { UtilisateursModule } from '../utilisateurs/utilisateurs.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LimiteurConnexion } from './limiteur-connexion.js';

@Module({
  imports: [UtilisateursModule],
  controllers: [AuthController],
  providers: [AuthService, LimiteurConnexion],
})
export class AuthModule {}
