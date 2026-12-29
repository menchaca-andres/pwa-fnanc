import { CanActivate, ExecutionContext, HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { CONFIGURACION_ENTORNO, type VariablesEntorno } from '../configuracion/variables-entorno';
import { ErrorNegocioExcepcion } from '../errores/error-negocio.excepcion';

@Injectable()
export class OrigenGuarda implements CanActivate {
  private readonly origenPermitido: string;

  constructor(@Inject(CONFIGURACION_ENTORNO) configuracion: VariablesEntorno) {
    this.origenPermitido = configuracion.ORIGEN_WEB;
  }

  canActivate(contexto: ExecutionContext): boolean {
    const solicitud = contexto.switchToHttp().getRequest<Request>();
    const origen = solicitud.headers.origin;

    if (!origen || origen.replace(/\/$/, '') !== this.origenPermitido) {
      throw new ErrorNegocioExcepcion(
        'ORIGEN_INVALIDO',
        'Origen de peticion no permitido.',
        HttpStatus.FORBIDDEN,
      );
    }

    return true;
  }
}
