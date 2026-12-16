import { Module } from '@nestjs/common';
import { ProjetsModule } from '../projets/projets.module.js';
import { BlocagesController } from './blocages.controller.js';
import { BlocagesService } from './blocages.service.js';

@Module({
  imports: [ProjetsModule],
  controllers: [BlocagesController],
  providers: [BlocagesService],
})
export class BlocagesModule {}
