import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Req, UseGuards } from '@nestjs/common';
import {
  actualizarPerfilEsquema,
  cambiarContrasenaEsquema,
  type ActualizarPerfilEntrada,
  type CambiarContrasenaEntrada,
  type PerfilUsuario,
  type RespuestaMensaje,
} from '@fnanc/contratos';
import { ErrorNegocioExcepcion } from '../../../comun/errores/error-negocio.excepcion';
import { ValidacionZodPipe } from '../../../comun/pipes/validacion-zod.pipe';
import {
  AutenticacionGuarda,
  type SolicitudAutenticada,
} from '../../../comun/seguridad/autenticacion.guarda';
import { extraerIpCliente } from '../../../comun/seguridad/ip-cliente';
import { ActualizarPerfilCasoUso } from '../aplicacion/actualizar-perfil.caso-uso';
import { CambiarContrasenaCasoUso } from '../aplicacion/cambiar-contrasena.caso-uso';
import { ObtenerPerfilCasoUso } from '../aplicacion/obtener-perfil.caso-uso';

@Controller('usuarios')
@UseGuards(AutenticacionGuarda)
export class UsuariosControlador {
  constructor(
    private readonly obtenerPerfil: ObtenerPerfilCasoUso,
    private readonly actualizarPerfil: ActualizarPerfilCasoUso,
    private readonly cambiarContrasena: CambiarContrasenaCasoUso,
  ) {}

  @Get('yo')
  async obtener(@Req() solicitud: SolicitudAutenticada): Promise<PerfilUsuario> {
    const sesion = obtenerSesionRequerida(solicitud);
    return this.obtenerPerfil.ejecutar(sesion.usuarioId);
  }

  @Patch('yo')
  async actualizar(
    @Req() solicitud: SolicitudAutenticada,
    @Body(new ValidacionZodPipe(actualizarPerfilEsquema)) entrada: ActualizarPerfilEntrada,
  ): Promise<PerfilUsuario> {
    const sesion = obtenerSesionRequerida(solicitud);
    return this.actualizarPerfil.ejecutar(sesion.usuarioId, entrada);
  }

  @Patch('yo/contrasena')
  @HttpCode(HttpStatus.OK)
  async actualizarContrasena(
    @Req() solicitud: SolicitudAutenticada,
    @Body(new ValidacionZodPipe(cambiarContrasenaEsquema)) entrada: CambiarContrasenaEntrada,
  ): Promise<RespuestaMensaje> {
    const sesion = obtenerSesionRequerida(solicitud);
    return this.cambiarContrasena.ejecutar({
      usuarioId: sesion.usuarioId,
      familiaActualId: sesion.familiaId,
      entrada,
      ip: extraerIpCliente(solicitud),
    });
  }
}

function obtenerSesionRequerida(solicitud: SolicitudAutenticada): {
  usuarioId: string;
  familiaId: string;
} {
  if (!solicitud.usuarioAutenticado) {
    throw new ErrorNegocioExcepcion(
      'NO_AUTORIZADO',
      'Acceso no autorizado.',
      HttpStatus.UNAUTHORIZED,
    );
  }
  return solicitud.usuarioAutenticado;
}
