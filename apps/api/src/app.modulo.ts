import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModulo } from './comun/prisma/prisma.modulo';
import { ProxyGuarda } from './comun/seguridad/proxy.guarda';
import { SaludModulo } from './modulos/salud/salud.modulo';

@Module({
  imports: [PrismaModulo, SaludModulo],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ProxyGuarda,
    },
  ],
})
export class AppModulo {}
