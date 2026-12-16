import { Module } from '@nestjs/common';
import { ConfiguracionModule } from '../configuracion/configuracion.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { DesprendiblesNominaController } from './desprendibles-nomina.controller.js';
import { DesprendiblesNominaService } from './desprendibles-nomina.service.js';
import { SoportesDesprendibleService } from './soportes-desprendible.service.js';
import { NominaController } from './nomina.controller.js';
import { NominaService } from './nomina.service.js';

@Module({
  imports: [ConfiguracionModule, StorageModule],
  controllers: [NominaController, DesprendiblesNominaController],
  providers: [NominaService, DesprendiblesNominaService, SoportesDesprendibleService],
})
export class NominaModule {}
