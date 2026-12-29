import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { PerfilUsuario } from '@fnanc/contratos';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { REPOSITORIO_USUARIOS, type RepositorioUsuarios } from '../dominio/usuarios.repositorio';

@Injectable()
export class ObtenerPerfilCasoUso {
  constructor(
    @Inject(REPOSITORIO_USUARIOS)
    private readonly repositorio: RepositorioUsuarios,
  ) {}

  async ejecutar(usuarioId: string): Promise<PerfilUsuario> {
    const perfil = await this.repositorio.obtenerPerfil(usuarioId);
    if (!perfil) {
      throw new ErrorNegocioExcepcion(
        'NO_ENCONTRADO',
        'Usuario no encontrado.',
        HttpStatus.NOT_FOUND,
      );
    }
    return perfil;
  }
}
