import { HttpException, HttpStatus } from '@nestjs/common';
import type { CodigoErrorNegocio, ErrorApi } from '@fnanc/contratos';

export class ErrorNegocioExcepcion extends HttpException {
  constructor(
    public readonly codigo: CodigoErrorNegocio,
    mensaje: string,
    estado: HttpStatus = HttpStatus.BAD_REQUEST,
  ) {
    const cuerpo: ErrorApi = { codigo, mensaje };
    super(cuerpo, estado);
  }
}
