import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { CONFIGURATION, type Configuration } from '../../config/configuration.js';
import { CsrfGuard, JwtGuard, RolesGuard } from './guards.js';
import { HachageMotDePasse } from './hachage.js';

/** Guards appliqués à toutes les routes, dans cet ordre : CSRF, session, rôle. */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [CONFIGURATION],
      useFactory: (config: Configuration) => ({
        secret: config.JWT_SECRET,
        signOptions: { expiresIn: config.JWT_DUREE as `${number}h`, algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  providers: [
    HachageMotDePasse,
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: JwtGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [JwtModule, HachageMotDePasse],
})
export class AuthCommunModule {}
