import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ReenviarVerificacionEntrada, RespuestaMensaje } from '@fnanc/contratos';
import { SERVICIO_CORREO, type ServicioCorreo } from '../../../comun/correo/correo.servicio';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { calcularHashToken, generarTokenOpaco } from '../../../comun/seguridad/token-opaco';
import {
  VERIFICADOR_TURNSTILE,
  type VerificadorTurnstile,
} from '../../../comun/seguridad/turnstile.servicio';
import {
  REPOSITORIO_AUTENTICACION,
  type RepositorioAutenticacion,
} from '../dominio/autenticacion.repositorio';
import {
  DURACION_TOKEN_VERIFICACION_MS,
  ENFRIAMIENTO_CORREO_MS,
  MENSAJE_GENERICO_REENVIO,
} from '../dominio/constantes';

@Injectable()
export class ReenviarVerificacionCasoUso {
  constructor(
    @Inject(REPOSITORIO_AUTENTICACION)
    private readonly repositorio: RepositorioAutenticacion,
    @Inject(VERIFICADOR_TURNSTILE)
    private readonly turnstile: VerificadorTurnstile,
    @Inject(SERVICIO_CORREO)
    private readonly correoServicio: ServicioCorreo,
  ) {}

  async ejecutar(
    entrada: ReenviarVerificacionEntrada,
    ip: string | null,
  ): Promise<RespuestaMensaje> {
    const turnstileValido = await this.turnstile.verificar(entrada.tokenTurnstile, ip);
    if (!turnstileValido) {
      throw new ErrorNegocioExcepcion(
        'TURNSTILE_INVALIDO',
        'No se pudo validar la verificacion anti-bots.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const usuario = await this.repositorio.buscarUsuarioPorCorreo(entrada.correo);
    if (!usuario || usuario.correoVerificadoEn !== null) {
      return { mensaje: MENSAJE_GENERICO_REENVIO };
    }

    const ahora = new Date();
    const ultimoToken = await this.repositorio.obtenerUltimoTokenCreadoEn(
      usuario.id,
      'VERIFICAR_CORREO',
    );
    if (ultimoToken && ahora.getTime() - ultimoToken.getTime() < ENFRIAMIENTO_CORREO_MS) {
      return { mensaje: MENSAJE_GENERICO_REENVIO };
    }

    const tokenPlano = generarTokenOpaco();
    await this.repositorio.reemplazarToken({
      usuarioId: usuario.id,
      tipo: 'VERIFICAR_CORREO',
      tokenHash: calcularHashToken(tokenPlano),
      expiraEn: new Date(ahora.getTime() + DURACION_TOKEN_VERIFICACION_MS),
      ip,
    });

    await this.correoServicio.enviarVerificacion({
      correo: usuario.correo,
      nombres: usuario.nombres,
      token: tokenPlano,
    });

    return { mensaje: MENSAJE_GENERICO_REENVIO };
  }
}
