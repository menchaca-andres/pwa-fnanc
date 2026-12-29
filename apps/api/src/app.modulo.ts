import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfiguracionModulo } from './comun/configuracion/configuracion.modulo';
import { CorreoModulo } from './comun/correo/correo.modulo';
import { PrismaModulo } from './comun/prisma/prisma.modulo';
import { ProxyGuarda } from './comun/seguridad/proxy.guarda';
import { SeguridadModulo } from './comun/seguridad/seguridad.modulo';
import { AutenticacionModulo } from './modulos/autenticacion/autenticacion.modulo';
import { MonedasModulo } from './modulos/monedas/monedas.modulo';
import { SaludModulo } from './modulos/salud/salud.modulo';
import { UsuariosModulo } from './modulos/usuarios/usuarios.modulo';

@Module({
  imports: [
    ConfiguracionModulo,
    PrismaModulo,
    SeguridadModulo,
    CorreoModulo,
    SaludModulo,
    MonedasModulo,
    AutenticacionModulo,
    UsuariosModulo,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ProxyGuarda,
    },
  ],
})
export class AppModulo {}
