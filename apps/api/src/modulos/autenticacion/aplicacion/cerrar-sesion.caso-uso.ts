import { Inject, Injectable } from '@nestjs/common';
import type { RespuestaMensaje } from '@fnanc/contratos';
import { calcularHashToken } from '../../../comun/seguridad/token-opaco';
import {
  REPOSITORIO_AUTENTICACION,
  type RepositorioAutenticacion,
} from '../dominio/autenticacion.repositorio';

@Injectable()
export class CerrarSesionCasoUso {
  constructor(
    @Inject(REPOSITORIO_AUTENTICACION)
    private readonly repositorio: RepositorioAutenticacion,
  ) {}

  async ejecutar(
    tokenRenovacionActual: string | undefined,
    ip: string | null,
  ): Promise<RespuestaMensaje> {
    if (tokenRenovacionActual) {
      await this.repositorio.revocarFamiliaPorTokenHash(
        calcularHashToken(tokenRenovacionActual),
        ip,
      );
    }

    return { mensaje: 'Sesion cerrada correctamente.' };
  }
}
