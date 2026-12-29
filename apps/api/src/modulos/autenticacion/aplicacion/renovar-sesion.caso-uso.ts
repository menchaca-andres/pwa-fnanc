import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { TokenJwtServicio } from '../../../comun/seguridad/token-jwt.servicio';
import { calcularHashToken, generarTokenOpaco } from '../../../comun/seguridad/token-opaco';
import {
  REPOSITORIO_AUTENTICACION,
  type RepositorioAutenticacion,
} from '../dominio/autenticacion.repositorio';
import { DURACION_SESION_MS } from '../dominio/constantes';
import type { ResultadoSesionEmitida } from './iniciar-sesion.caso-uso';

@Injectable()
export class RenovarSesionCasoUso {
  constructor(
    @Inject(REPOSITORIO_AUTENTICACION)
    private readonly repositorio: RepositorioAutenticacion,
    private readonly tokenJwtServicio: TokenJwtServicio,
  ) {}

  async ejecutar(
    tokenRenovacionActual: string | undefined,
    ip: string | null,
  ): Promise<ResultadoSesionEmitida> {
    if (!tokenRenovacionActual) {
      throw new ErrorNegocioExcepcion(
        'NO_AUTORIZADO',
        'Sesion no valida.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const ahora = new Date();
    const nuevoTokenRenovacion = generarTokenOpaco();

    const resultado = await this.repositorio.rotarSesionPorTokenHash({
      tokenHashActual: calcularHashToken(tokenRenovacionActual),
      nuevoTokenHash: calcularHashToken(nuevoTokenRenovacion),
      nuevaExpiraEn: new Date(ahora.getTime() + DURACION_SESION_MS),
      ahora,
      ip,
    });

    if (resultado.estado !== 'ROTADA') {
      throw new ErrorNegocioExcepcion(
        'NO_AUTORIZADO',
        'Sesion no valida o revocada.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const tokenAcceso = this.tokenJwtServicio.emitirTokenAcceso({
      usuarioId: resultado.usuario.id,
      familiaId: resultado.familiaId,
    });

    return {
      tokenAcceso,
      tokenRenovacion: nuevoTokenRenovacion,
      usuario: resultado.usuario,
    };
  }
}
