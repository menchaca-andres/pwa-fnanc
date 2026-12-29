import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  iniciarSesionEsquema,
  reenviarVerificacionEsquema,
  registrarUsuarioEsquema,
  restablecerContrasenaEsquema,
  solicitarRecuperacionEsquema,
  verificarCorreoEsquema,
  type IniciarSesionEntrada,
  type ReenviarVerificacionEntrada,
  type RegistrarUsuarioEntrada,
  type RespuestaMensaje,
  type RespuestaSesion,
  type RestablecerContrasenaEntrada,
  type SolicitarRecuperacionEntrada,
  type VerificarCorreoEntrada,
} from '@fnanc/contratos';
import type { Request, Response } from 'express';
import {
  CONFIGURACION_ENTORNO,
  type VariablesEntorno,
} from '../../../comun/configuracion/variables-entorno';
import { ValidacionZodPipe } from '../../../comun/pipes/validacion-zod.pipe';
import { extraerIpCliente } from '../../../comun/seguridad/ip-cliente';
import { OrigenGuarda } from '../../../comun/seguridad/origen.guarda';
import { CerrarSesionCasoUso } from '../aplicacion/cerrar-sesion.caso-uso';
import { IniciarSesionCasoUso } from '../aplicacion/iniciar-sesion.caso-uso';
import { ReenviarVerificacionCasoUso } from '../aplicacion/reenviar-verificacion.caso-uso';
import { RegistrarUsuarioCasoUso } from '../aplicacion/registrar-usuario.caso-uso';
import { RenovarSesionCasoUso } from '../aplicacion/renovar-sesion.caso-uso';
import { RestablecerContrasenaCasoUso } from '../aplicacion/restablecer-contrasena.caso-uso';
import { SolicitarRecuperacionCasoUso } from '../aplicacion/solicitar-recuperacion.caso-uso';
import { VerificarCorreoCasoUso } from '../aplicacion/verificar-correo.caso-uso';
import {
  DURACION_SESION_MS,
  NOMBRE_COOKIE_RENOVACION,
  RUTA_COOKIE_RENOVACION,
} from '../dominio/constantes';

@Controller('autenticacion')
export class AutenticacionControlador {
  constructor(
    private readonly registrarUsuario: RegistrarUsuarioCasoUso,
    private readonly verificarCorreo: VerificarCorreoCasoUso,
    private readonly reenviarVerificacion: ReenviarVerificacionCasoUso,
    private readonly iniciarSesion: IniciarSesionCasoUso,
    private readonly renovarSesion: RenovarSesionCasoUso,
    private readonly cerrarSesion: CerrarSesionCasoUso,
    private readonly solicitarRecuperacion: SolicitarRecuperacionCasoUso,
    private readonly restablecerContrasena: RestablecerContrasenaCasoUso,
    @Inject(CONFIGURACION_ENTORNO)
    private readonly configuracion: VariablesEntorno,
  ) {}

  @Post('registro')
  @HttpCode(HttpStatus.ACCEPTED)
  async registrar(
    @Body(new ValidacionZodPipe(registrarUsuarioEsquema)) entrada: RegistrarUsuarioEntrada,
    @Req() solicitud: Request,
  ): Promise<RespuestaMensaje> {
    return this.registrarUsuario.ejecutar(entrada, extraerIpCliente(solicitud));
  }

  @Post('verificacion')
  @HttpCode(HttpStatus.OK)
  async verificar(
    @Body(new ValidacionZodPipe(verificarCorreoEsquema)) entrada: VerificarCorreoEntrada,
    @Req() solicitud: Request,
  ): Promise<RespuestaMensaje> {
    return this.verificarCorreo.ejecutar(entrada, extraerIpCliente(solicitud));
  }

  @Post('verificacion/reenvio')
  @HttpCode(HttpStatus.ACCEPTED)
  async reenviar(
    @Body(new ValidacionZodPipe(reenviarVerificacionEsquema)) entrada: ReenviarVerificacionEntrada,
    @Req() solicitud: Request,
  ): Promise<RespuestaMensaje> {
    return this.reenviarVerificacion.ejecutar(entrada, extraerIpCliente(solicitud));
  }

  @Post('ingreso')
  @HttpCode(HttpStatus.OK)
  async ingresar(
    @Body(new ValidacionZodPipe(iniciarSesionEsquema)) entrada: IniciarSesionEntrada,
    @Req() solicitud: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<RespuestaSesion> {
    const sesion = await this.iniciarSesion.ejecutar(entrada, extraerIpCliente(solicitud));
    this.establecerCookieRenovacion(respuesta, sesion.tokenRenovacion);
    return { tokenAcceso: sesion.tokenAcceso, usuario: sesion.usuario };
  }

  @Post('renovacion')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OrigenGuarda)
  async renovar(
    @Req() solicitud: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<RespuestaSesion> {
    const tokenActual = obtenerCookieRenovacion(solicitud);
    try {
      const sesion = await this.renovarSesion.ejecutar(tokenActual, extraerIpCliente(solicitud));
      this.establecerCookieRenovacion(respuesta, sesion.tokenRenovacion);
      return { tokenAcceso: sesion.tokenAcceso, usuario: sesion.usuario };
    } catch (error) {
      this.limpiarCookieRenovacion(respuesta);
      throw error;
    }
  }

  @Post('salida')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OrigenGuarda)
  async salir(
    @Req() solicitud: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<RespuestaMensaje> {
    const tokenActual = obtenerCookieRenovacion(solicitud);
    const resultado = await this.cerrarSesion.ejecutar(tokenActual, extraerIpCliente(solicitud));
    this.limpiarCookieRenovacion(respuesta);
    return resultado;
  }

  @Post('recuperacion')
  @HttpCode(HttpStatus.ACCEPTED)
  async recuperar(
    @Body(new ValidacionZodPipe(solicitarRecuperacionEsquema))
    entrada: SolicitarRecuperacionEntrada,
    @Req() solicitud: Request,
  ): Promise<RespuestaMensaje> {
    return this.solicitarRecuperacion.ejecutar(entrada, extraerIpCliente(solicitud));
  }

  @Post('restablecimiento')
  @HttpCode(HttpStatus.OK)
  async restablecer(
    @Body(new ValidacionZodPipe(restablecerContrasenaEsquema))
    entrada: RestablecerContrasenaEntrada,
    @Req() solicitud: Request,
  ): Promise<RespuestaMensaje> {
    return this.restablecerContrasena.ejecutar(entrada, extraerIpCliente(solicitud));
  }

  private opcionesBaseCookie() {
    return {
      httpOnly: true,
      secure: this.configuracion.ENTORNO === 'produccion',
      sameSite: 'strict' as const,
      path: RUTA_COOKIE_RENOVACION,
    };
  }

  private establecerCookieRenovacion(respuesta: Response, token: string): void {
    respuesta.cookie(NOMBRE_COOKIE_RENOVACION, token, {
      ...this.opcionesBaseCookie(),
      maxAge: DURACION_SESION_MS,
    });
  }

  private limpiarCookieRenovacion(respuesta: Response): void {
    respuesta.clearCookie(NOMBRE_COOKIE_RENOVACION, this.opcionesBaseCookie());
  }
}

function obtenerCookieRenovacion(solicitud: Request): string | undefined {
  const cookies = solicitud.cookies as Record<string, unknown> | undefined;
  const valor = cookies?.[NOMBRE_COOKIE_RENOVACION];
  return typeof valor === 'string' && valor.length > 0 ? valor : undefined;
}
