import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { RespuestaMensaje, VerificarCorreoEntrada } from '@fnanc/contratos';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { ContrasenaServicio } from '../../../comun/seguridad/contrasena.servicio';
import { calcularHashToken } from '../../../comun/seguridad/token-opaco';
import {
  REPOSITORIO_AUTENTICACION,
  type RepositorioAutenticacion,
} from '../dominio/autenticacion.repositorio';
import { ACCIONES_AUDITORIA, MAX_INTENTOS_VERIFICACION } from '../dominio/constantes';

@Injectable()
export class VerificarCorreoCasoUso {
  constructor(
    @Inject(REPOSITORIO_AUTENTICACION)
    private readonly repositorio: RepositorioAutenticacion,
    private readonly contrasenaServicio: ContrasenaServicio,
  ) {}

  async ejecutar(entrada: VerificarCorreoEntrada, ip: string | null): Promise<RespuestaMensaje> {
    const ahora = new Date();
    const tokenHash = calcularHashToken(entrada.token);

    // Validar el token antes de ejecutar Argon2id para evitar gasto innecesario de CPU/RAM
    const registro = await this.repositorio.buscarTokenVigente(
      tokenHash,
      'VERIFICAR_CORREO',
      ahora,
    );

    if (!registro) {
      throw new ErrorNegocioExcepcion(
        'TOKEN_INVALIDO',
        'El enlace de verificacion no es valido o ya expiro.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const intentosPrevios = await this.repositorio.contarEventosAuditoriaDesde(
      registro.usuarioId,
      ACCIONES_AUDITORIA.VERIFICACION_CONTRASENA_FALLIDA,
      registro.creadoEn,
    );

    if (intentosPrevios >= MAX_INTENTOS_VERIFICACION) {
      await this.repositorio.invalidarToken(registro.id);
      throw new ErrorNegocioExcepcion(
        'INTENTOS_EXCEDIDOS',
        'Se supero el limite de intentos para este enlace. Solicita uno nuevo.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const coincide = await this.contrasenaServicio.verificarHash(
      registro.usuario.contrasenaHash,
      entrada.contrasena,
    );

    if (!coincide) {
      await this.repositorio.registrarEventoAuditoria({
        usuarioId: registro.usuarioId,
        accion: ACCIONES_AUDITORIA.VERIFICACION_CONTRASENA_FALLIDA,
        ip,
      });

      if (intentosPrevios + 1 >= MAX_INTENTOS_VERIFICACION) {
        await this.repositorio.invalidarToken(registro.id);
      }

      throw new ErrorNegocioExcepcion(
        'CREDENCIALES_INVALIDAS',
        'La contraseña no coincide con la cuenta.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    await this.repositorio.completarVerificacionCorreo({
      tokenId: registro.id,
      usuarioId: registro.usuarioId,
      ip,
    });

    return { mensaje: 'Correo verificado correctamente. Ya puedes iniciar sesion.' };
  }
}
