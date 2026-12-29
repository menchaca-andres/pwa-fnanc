import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ActualizarPerfilEntrada, PerfilUsuario } from '@fnanc/contratos';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { REPOSITORIO_USUARIOS, type RepositorioUsuarios } from '../dominio/usuarios.repositorio';

@Injectable()
export class ActualizarPerfilCasoUso {
  constructor(
    @Inject(REPOSITORIO_USUARIOS)
    private readonly repositorio: RepositorioUsuarios,
  ) {}

  async ejecutar(usuarioId: string, entrada: ActualizarPerfilEntrada): Promise<PerfilUsuario> {
    const resultado = await this.repositorio.actualizarPerfil(usuarioId, entrada);

    if (resultado.estado === 'NO_ENCONTRADO') {
      throw new ErrorNegocioExcepcion(
        'NO_ENCONTRADO',
        'Usuario no encontrado.',
        HttpStatus.NOT_FOUND,
      );
    }
    if (resultado.estado === 'MONEDA_INVALIDA') {
      throw new ErrorNegocioExcepcion(
        'MONEDA_INVALIDA',
        'La moneda seleccionada no es valida.',
        HttpStatus.BAD_REQUEST,
      );
    }
    if (resultado.estado === 'MONEDA_BLOQUEADA') {
      throw new ErrorNegocioExcepcion(
        'MONEDA_BLOQUEADA',
        'No se puede cambiar la moneda una vez que existen movimientos.',
        HttpStatus.CONFLICT,
      );
    }

    return resultado.perfil;
  }
}
