import { Module } from '@nestjs/common';
import { SaludControlador } from './presentacion/salud.controlador';

@Module({
  controllers: [SaludControlador],
})
export class SaludModulo {}
