import { Global, Module } from '@nestjs/common';
import { CONFIGURACION_ENTORNO, validarVariablesEntorno } from './variables-entorno';

@Global()
@Module({
  providers: [
    {
      provide: CONFIGURACION_ENTORNO,
      useFactory: () => validarVariablesEntorno(),
    },
  ],
  exports: [CONFIGURACION_ENTORNO],
})
export class ConfiguracionModulo {}
