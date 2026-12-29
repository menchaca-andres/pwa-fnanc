import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { IniciarSesionEntrada, PerfilUsuario } from '@fnanc/contratos';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { ContrasenaServicio } from '../../../comun/seguridad/contrasena.servicio';
import { TokenJwtServicio } from '../../../comun/seguridad/token-jwt.servicio';
import { calcularHashToken, generarTokenOpaco } from '../../../comun/seguridad/token-opaco';
import {
  mapearPerfilUsuario,
  REPOSITORIO_AUTENTICACION,
  type RepositorioAutenticacion,
} from '../dominio/autenticacion.repositorio';
import {
  ACCIONES_AUDITORIA,
  DURACION_SESION_MS,
  MAX_INTENTOS_INGRESO,
  VENTANA_BLOQUEO_INGRESO_MS,
} from '../dominio/constantes';

export interface ResultadoSesionEmitida {
  tokenAcceso: string;
  tokenRenovacion: string;
  usuario: PerfilUsuario;
}

@Injectable()
export class IniciarSesionCasoUso {
  constructor(
    @Inject(REPOSITORIO_AUTENTICACION)
    private readonly repositorio: RepositorioAutenticacion,
    private readonly contrasenaServicio: ContrasenaServicio,
    private readonly tokenJwtServicio: TokenJwtServicio,
  ) {}

  async ejecutar(
    entrada: IniciarSesionEntrada,
    ip: string | null,
  ): Promise<ResultadoSesionEmitida> {
    const usuario = await this.repositorio.buscarUsuarioPorCorreo(entrada.correo);
    if (!usuario) {
      await this.contrasenaServicio.verificarDummy(entrada.contrasena);
      throw new ErrorNegocioExcepcion(
        'CREDENCIALES_INVALIDAS',
        'Correo o contraseña incorrectos.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const ahora = new Date();
    const desde = new Date(ahora.getTime() - VENTANA_BLOQUEO_INGRESO_MS);
    const fallosRecientes = await this.repositorio.contarEventosAuditoriaDesde(
      usuario.id,
      ACCIONES_AUDITORIA.INGRESO_FALLIDO,
      desde,
    );

    if (fallosRecientes >= MAX_INTENTOS_INGRESO) {
      throw new ErrorNegocioExcepcion(
        'INTENTOS_EXCEDIDOS',
        'Demasiados intentos fallidos. Intenta nuevamente en unos minutos.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const coincide = await this.contrasenaServicio.verificarHash(
      usuario.contrasenaHash,
      entrada.contrasena,
    );

    if (!coincide) {
      await this.repositorio.registrarEventoAuditoria({
        usuarioId: usuario.id,
        accion: ACCIONES_AUDITORIA.INGRESO_FALLIDO,
        ip,
      });
      throw new ErrorNegocioExcepcion(
        'CREDENCIALES_INVALIDAS',
        'Correo o contraseña incorrectos.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (usuario.correoVerificadoEn === null) {
      throw new ErrorNegocioExcepcion(
        'CORREO_NO_VERIFICADO',
        'Debes verificar tu correo antes de iniciar sesion.',
        HttpStatus.FORBIDDEN,
      );
    }

    const familiaId = randomUUID();
    const tokenRenovacion = generarTokenOpaco();

    await this.repositorio.crearSesion({
      usuarioId: usuario.id,
      familiaId,
      tokenHash: calcularHashToken(tokenRenovacion),
      expiraEn: new Date(ahora.getTime() + DURACION_SESION_MS),
      ip,
    });

    const cantidadMovimientos = await this.repositorio.obtenerCantidadMovimientos(usuario.id);
    const tokenAcceso = this.tokenJwtServicio.emitirTokenAcceso({
      usuarioId: usuario.id,
      familiaId,
    });

    return {
      tokenAcceso,
      tokenRenovacion,
      usuario: mapearPerfilUsuario(usuario, cantidadMovimientos),
    };
  }
}
