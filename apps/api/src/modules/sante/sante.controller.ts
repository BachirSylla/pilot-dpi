import { Controller, Get } from '@nestjs/common';
import type { ReponseSante } from '@pilot-dpi/contrats';

const VERSION = process.env.npm_package_version ?? '0.0.0';

/** Indique que l'API est démarrée. Sans authentification : sert aux sondes de supervision. */
@Controller('sante')
export class SanteController {
  @Get()
  verifier(): ReponseSante {
    return {
      statut: 'ok',
      application: 'pilot-dpi-api',
      version: VERSION,
      horodatage: new Date().toISOString(),
    };
  }
}
