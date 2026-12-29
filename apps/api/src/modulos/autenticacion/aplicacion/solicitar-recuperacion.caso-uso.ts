import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { RespuestaMensaje, SolicitarRecuperacionEntrada } from '@fnanc/contratos';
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
  ACCIONES_AUDITORIA,
  DURACION_TOKEN_RECUPERACION_MS,
  ENFRIAMIENTO_CORREO_MS,
  MENSAJE_GENERICO_RECUPERACION,
} from '../dominio/constantes';

@Injectable()
export class SolicitarRecuperacionCasoUso {
  constructor(
    @Inject(REPOSITORIO_AUTENTICACION)
    private readonly repositorio: RepositorioAutenticacion,
    @Inject(VERIFICADOR_TURNSTILE)
    private readonly turnstile: VerificadorTurnstile,
    @Inject(SERVICIO_CORREO)
    private readonly correoServicio: ServicioCorreo,
  ) {}

  async ejecutar(
    entrada: SolicitarRecuperacionEntrada,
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

    // Se permite tambien para cuentas con correo_verificado_en NULL (ver FNANC_planificacion.md)
    const usuario = await this.repositorio.buscarUsuarioPorCorreo(entrada.correo);
    if (!usuario) {
      return { mensaje: MENSAJE_GENERICO_RECUPERACION };
    }

    const ahora = new Date();
    const ultimoToken = await this.repositorio.obtenerUltimoTokenCreadoEn(
      usuario.id,
      'RESTABLECER_CONTRASENA',
    );
    if (ultimoToken && ahora.getTime() - ultimoToken.getTime() < ENFRIAMIENTO_CORREO_MS) {
      return { mensaje: MENSAJE_GENERICO_RECUPERACION };
    }

    const tokenPlano = generarTokenOpaco();
    await this.repositorio.reemplazarToken({
      usuarioId: usuario.id,
      tipo: 'RESTABLECER_CONTRASENA',
      tokenHash: calcularHashToken(tokenPlano),
      expiraEn: new Date(ahora.getTime() + DURACION_TOKEN_RECUPERACION_MS),
      accionAuditoria: ACCIONES_AUDITORIA.RECUPERACION_SOLICITADA,
      ip,
    });

    await this.correoServicio.enviarRecuperacion({
      correo: usuario.correo,
      nombres: usuario.nombres,
      token: tokenPlano,
    });

    return { mensaje: MENSAJE_GENERICO_RECUPERACION };
  }
}
