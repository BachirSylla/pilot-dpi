import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module.js';
import { ReunionsController } from './reunions.controller.js';
import { ReunionsService } from './reunions.service.js';

@Module({
  imports: [ActionsModule],
  controllers: [ReunionsController],
  providers: [ReunionsService],
  exports: [ReunionsService],
})
export class ReunionsModule {}
