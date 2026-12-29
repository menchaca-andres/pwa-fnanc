import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { RegistrarUsuarioEntrada, RespuestaMensaje } from '@fnanc/contratos';
import { SERVICIO_CORREO, type ServicioCorreo } from '../../../comun/correo/correo.servicio';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { ContrasenaServicio } from '../../../comun/seguridad/contrasena.servicio';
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
  MENSAJE_GENERICO_REGISTRO,
} from '../dominio/constantes';

@Injectable()
export class RegistrarUsuarioCasoUso {
  constructor(
    @Inject(REPOSITORIO_AUTENTICACION)
    private readonly repositorio: RepositorioAutenticacion,
    private readonly contrasenaServicio: ContrasenaServicio,
    @Inject(VERIFICADOR_TURNSTILE)
    private readonly turnstile: VerificadorTurnstile,
    @Inject(SERVICIO_CORREO)
    private readonly correoServicio: ServicioCorreo,
  ) {}

  async ejecutar(entrada: RegistrarUsuarioEntrada, ip: string | null): Promise<RespuestaMensaje> {
    const turnstileValido = await this.turnstile.verificar(entrada.tokenTurnstile, ip);
    if (!turnstileValido) {
      throw new ErrorNegocioExcepcion(
        'TURNSTILE_INVALIDO',
        'No se pudo validar la verificacion anti-bots.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const monedaValida = await this.repositorio.existeMoneda(entrada.monedaCodigo);
    if (!monedaValida) {
      throw new ErrorNegocioExcepcion(
        'MONEDA_INVALIDA',
        'La moneda seleccionada no es valida.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const existente = await this.repositorio.buscarUsuarioPorCorreo(entrada.correo);
    const ahora = new Date();

    if (existente) {
      if (existente.correoVerificadoEn !== null) {
        return { mensaje: MENSAJE_GENERICO_REGISTRO };
      }

      const ultimoToken = await this.repositorio.obtenerUltimoTokenCreadoEn(
        existente.id,
        'VERIFICAR_CORREO',
      );
      if (ultimoToken && ahora.getTime() - ultimoToken.getTime() < ENFRIAMIENTO_CORREO_MS) {
        return { mensaje: MENSAJE_GENERICO_REGISTRO };
      }

      const tokenPlano = generarTokenOpaco();
      await this.repositorio.reemplazarToken({
        usuarioId: existente.id,
        tipo: 'VERIFICAR_CORREO',
        tokenHash: calcularHashToken(tokenPlano),
        expiraEn: new Date(ahora.getTime() + DURACION_TOKEN_VERIFICACION_MS),
        ip,
      });

      await this.correoServicio.enviarVerificacion({
        correo: existente.correo,
        nombres: existente.nombres,
        token: tokenPlano,
      });

      return { mensaje: MENSAJE_GENERICO_REGISTRO };
    }

    const contrasenaHash = await this.contrasenaServicio.generarHash(entrada.contrasena);
    const tokenPlano = generarTokenOpaco();

    const usuario = await this.repositorio.crearUsuarioYTokenVerificacion({
      nombres: entrada.nombres,
      apellidos: entrada.apellidos,
      correo: entrada.correo,
      contrasenaHash,
      monedaCodigo: entrada.monedaCodigo,
      tokenHash: calcularHashToken(tokenPlano),
      expiraEn: new Date(ahora.getTime() + DURACION_TOKEN_VERIFICACION_MS),
      ip,
    });

    await this.correoServicio.enviarVerificacion({
      correo: usuario.correo,
      nombres: usuario.nombres,
      token: tokenPlano,
    });

    return { mensaje: MENSAJE_GENERICO_REGISTRO };
  }
}
