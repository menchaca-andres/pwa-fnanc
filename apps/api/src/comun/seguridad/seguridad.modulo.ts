import { Global, Module } from '@nestjs/common';
import { AutenticacionGuarda } from './autenticacion.guarda';
import {
  ContrasenaServicio,
  MAX_COLA_ARGON2,
  MAX_CONCURRENCIA_ARGON2,
} from './contrasena.servicio';
import { OrigenGuarda } from './origen.guarda';
import { TokenJwtServicio } from './token-jwt.servicio';
import { CloudflareTurnstileServicio, VERIFICADOR_TURNSTILE } from './turnstile.servicio';

@Global()
@Module({
  providers: [
    {
      provide: ContrasenaServicio,
      useFactory: () => new ContrasenaServicio(MAX_CONCURRENCIA_ARGON2, MAX_COLA_ARGON2),
    },
    TokenJwtServicio,
    AutenticacionGuarda,
    OrigenGuarda,
    {
      provide: VERIFICADOR_TURNSTILE,
      useClass: CloudflareTurnstileServicio,
    },
  ],
  exports: [
    ContrasenaServicio,
    TokenJwtServicio,
    AutenticacionGuarda,
    OrigenGuarda,
    VERIFICADOR_TURNSTILE,
  ],
})
export class SeguridadModulo {}
