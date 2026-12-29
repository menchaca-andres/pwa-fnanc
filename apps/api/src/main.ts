import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModulo } from './app.modulo';
import { validarVariablesEntorno } from './comun/configuracion/variables-entorno';
import { ExcepcionGlobalFiltro } from './comun/filtros/excepcion-global.filtro';

async function iniciar(): Promise<void> {
  const configuracion = validarVariablesEntorno();
  const aplicacion = await NestFactory.create(AppModulo, {
    logger: ['error', 'warn', 'log'],
  });

  aplicacion.setGlobalPrefix('api/v1');
  aplicacion.use(helmet());
  aplicacion.use(cookieParser());
  aplicacion.useGlobalFilters(new ExcepcionGlobalFiltro());
  aplicacion.enableShutdownHooks();

  await aplicacion.listen(configuracion.PUERTO, '0.0.0.0');
}

void iniciar();
