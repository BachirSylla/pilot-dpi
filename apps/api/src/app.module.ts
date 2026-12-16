import { Module } from '@nestjs/common';
import { SanteModule } from './modules/sante/sante.module.js';

@Module({
  imports: [SanteModule],
})
export class AppModule {}
