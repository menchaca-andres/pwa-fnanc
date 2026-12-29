import { Global, Module } from '@nestjs/common';
import { BrevoCorreoServicio, SERVICIO_CORREO } from './correo.servicio';

@Global()
@Module({
  providers: [
    {
      provide: SERVICIO_CORREO,
      useClass: BrevoCorreoServicio,
    },
  ],
  exports: [SERVICIO_CORREO],
})
export class CorreoModulo {}
