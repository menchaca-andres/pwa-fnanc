import { timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { CONFIGURACION_ENTORNO, type VariablesEntorno } from '../configuracion/variables-entorno';

export const CABECERA_SECRETO_PROXY = 'x-secreto-proxy';
export const RUTA_SALUD = '/api/v1/salud';

export function compararSecretoEnTiempoConstante(recibido: string, esperado: string): boolean {
  const bufferRecibido = Buffer.from(recibido, 'utf8');
  const bufferEsperado = Buffer.from(esperado, 'utf8');

  if (bufferRecibido.length !== bufferEsperado.length) {
    return false;
  }

  return timingSafeEqual(bufferRecibido, bufferEsperado);
}

@Injectable()
export class ProxyGuarda implements CanActivate {
  private readonly secretoEsperado: string;

  constructor(@Inject(CONFIGURACION_ENTORNO) configuracion: VariablesEntorno) {
    this.secretoEsperado = configuracion.SECRETO_PROXY;
  }

  canActivate(contexto: ExecutionContext): boolean {
    const solicitud = contexto.switchToHttp().getRequest<Request>();
    const ruta = (solicitud.path ?? solicitud.url ?? '').split('?')[0];

    if (ruta === RUTA_SALUD) {
      return true;
    }

    if (!this.secretoEsperado) {
      throw new UnauthorizedException();
    }

    const cabecera = solicitud.headers[CABECERA_SECRETO_PROXY];
    const valorRecibido = Array.isArray(cabecera) ? cabecera[0] : cabecera;

    if (!valorRecibido || !compararSecretoEnTiempoConstante(valorRecibido, this.secretoEsperado)) {
      throw new UnauthorizedException();
    }

    return true;
  }
}
