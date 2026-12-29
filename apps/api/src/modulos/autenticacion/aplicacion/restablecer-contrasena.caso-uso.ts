import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { RespuestaMensaje, RestablecerContrasenaEntrada } from '@fnanc/contratos';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { ContrasenaServicio } from '../../../comun/seguridad/contrasena.servicio';
import { calcularHashToken } from '../../../comun/seguridad/token-opaco';
import {
  REPOSITORIO_AUTENTICACION,
  type RepositorioAutenticacion,
} from '../dominio/autenticacion.repositorio';

@Injectable()
export class RestablecerContrasenaCasoUso {
  constructor(
    @Inject(REPOSITORIO_AUTENTICACION)
    private readonly repositorio: RepositorioAutenticacion,
    private readonly contrasenaServicio: ContrasenaServicio,
  ) {}

  async ejecutar(
    entrada: RestablecerContrasenaEntrada,
    ip: string | null,
  ): Promise<RespuestaMensaje> {
    const tokenHash = calcularHashToken(entrada.token);
    const registro = await this.repositorio.buscarTokenVigente(
      tokenHash,
      'RESTABLECER_CONTRASENA',
      new Date(),
    );

    if (!registro) {
      throw new ErrorNegocioExcepcion(
        'TOKEN_INVALIDO',
        'El enlace de recuperacion no es valido o ya expiro.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const nuevoContrasenaHash = await this.contrasenaServicio.generarHash(entrada.nuevaContrasena);

    await this.repositorio.restablecerContrasenaYVerificar({
      tokenId: registro.id,
      usuarioId: registro.usuarioId,
      nuevoContrasenaHash,
      ip,
    });

    return { mensaje: 'Contraseña restablecida correctamente. Ya puedes iniciar sesion.' };
  }
}
