import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ErrorApi } from '@fnanc/contratos';
import type { Response } from 'express';

@Catch()
export class ExcepcionGlobalFiltro implements ExceptionFilter {
  private readonly registro = new Logger(ExcepcionGlobalFiltro.name);

  catch(excepcion: unknown, host: ArgumentsHost): void {
    const contexto = host.switchToHttp();
    const respuesta = contexto.getResponse<Response>();

    let estado = HttpStatus.INTERNAL_SERVER_ERROR;
    let cuerpo: ErrorApi = {
      codigo: 'ERROR_INTERNO',
      mensaje: 'Ocurrio un error inesperado.',
    };

    if (excepcion instanceof HttpException) {
      estado = excepcion.getStatus();
      const detalle = excepcion.getResponse();

      if (estado === HttpStatus.UNAUTHORIZED) {
        cuerpo = { codigo: 'NO_AUTORIZADO', mensaje: 'Acceso no autorizado.' };
      } else if (estado === HttpStatus.NOT_FOUND) {
        cuerpo = { codigo: 'NO_ENCONTRADO', mensaje: 'Recurso no encontrado.' };
      } else if (
        typeof detalle === 'object' &&
        detalle !== null &&
        'codigo' in detalle &&
        'mensaje' in detalle
      ) {
        cuerpo = detalle as ErrorApi;
      } else if (typeof detalle === 'string') {
        cuerpo = { codigo: 'ERROR_INTERNO', mensaje: detalle };
      }
    } else {
      this.registro.error(
        JSON.stringify({
          evento: 'excepcion_no_controlada',
          tipo: excepcion instanceof Error ? excepcion.name : 'desconocido',
        }),
      );
    }

    respuesta.status(estado).json(cuerpo);
  }
}
