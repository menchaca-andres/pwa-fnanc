import { Module } from '@nestjs/common';
import { ListarMonedasCasoUso } from './aplicacion/listar-monedas.caso-uso';
import { MonedasControlador } from './presentacion/monedas.controlador';

@Module({
  controllers: [MonedasControlador],
  providers: [ListarMonedasCasoUso],
})
export class MonedasModulo {}
