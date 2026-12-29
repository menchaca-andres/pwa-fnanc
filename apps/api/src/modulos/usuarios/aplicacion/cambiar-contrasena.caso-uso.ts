import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { CambiarContrasenaEntrada, RespuestaMensaje } from '@fnanc/contratos';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { ContrasenaServicio } from '../../../comun/seguridad/contrasena.servicio';
import { REPOSITORIO_USUARIOS, type RepositorioUsuarios } from '../dominio/usuarios.repositorio';

@Injectable()
export class CambiarContrasenaCasoUso {
  constructor(
    @Inject(REPOSITORIO_USUARIOS)
    private readonly repositorio: RepositorioUsuarios,
    private readonly contrasenaServicio: ContrasenaServicio,
  ) {}

  async ejecutar(datos: {
    usuarioId: string;
    familiaActualId: string;
    entrada: CambiarContrasenaEntrada;
    ip: string | null;
  }): Promise<RespuestaMensaje> {
    const usuario = await this.repositorio.obtenerUsuarioConHash(datos.usuarioId);
    if (!usuario) {
      throw new ErrorNegocioExcepcion(
        'NO_ENCONTRADO',
        'Usuario no encontrado.',
        HttpStatus.NOT_FOUND,
      );
    }

    const coincide = await this.contrasenaServicio.verificarHash(
      usuario.contrasenaHash,
      datos.entrada.contrasenaActual,
    );

    if (!coincide) {
      throw new ErrorNegocioExcepcion(
        'CREDENCIALES_INVALIDAS',
        'La contraseña actual no es correcta.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const nuevoContrasenaHash = await this.contrasenaServicio.generarHash(
      datos.entrada.nuevaContrasena,
    );

    await this.repositorio.cambiarContrasenaYRevocarOtrasSesiones({
      usuarioId: datos.usuarioId,
      familiaActualId: datos.familiaActualId,
      nuevoContrasenaHash,
      ip: datos.ip,
    });

    return { mensaje: 'Contraseña actualizada. Se cerraron las demas sesiones activas.' };
  }
}
