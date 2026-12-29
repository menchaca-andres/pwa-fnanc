import { HttpStatus, Injectable, PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { ErrorNegocioExcepcion } from '../errores/error-negocio.excepcion';

@Injectable()
export class ValidacionZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly esquema: ZodType<T>) {}

  transform(valor: unknown): T {
    const resultado = this.esquema.safeParse(valor);
    if (!resultado.success) {
      throw new ErrorNegocioExcepcion(
        'VALIDACION_INVALIDA',
        'Los datos enviados no son validos.',
        HttpStatus.BAD_REQUEST,
      );
    }

    return resultado.data;
  }
}
