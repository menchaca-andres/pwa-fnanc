import { Module } from '@nestjs/common';
import { CerrarSesionCasoUso } from './aplicacion/cerrar-sesion.caso-uso';
import { IniciarSesionCasoUso } from './aplicacion/iniciar-sesion.caso-uso';
import { ReenviarVerificacionCasoUso } from './aplicacion/reenviar-verificacion.caso-uso';
import { RegistrarUsuarioCasoUso } from './aplicacion/registrar-usuario.caso-uso';
import { RenovarSesionCasoUso } from './aplicacion/renovar-sesion.caso-uso';
import { RestablecerContrasenaCasoUso } from './aplicacion/restablecer-contrasena.caso-uso';
import { SolicitarRecuperacionCasoUso } from './aplicacion/solicitar-recuperacion.caso-uso';
import { VerificarCorreoCasoUso } from './aplicacion/verificar-correo.caso-uso';
import { REPOSITORIO_AUTENTICACION } from './dominio/autenticacion.repositorio';
import { PrismaAutenticacionRepositorio } from './infraestructura/prisma-autenticacion.repositorio';
import { AutenticacionControlador } from './presentacion/autenticacion.controlador';

@Module({
  controllers: [AutenticacionControlador],
  providers: [
    RegistrarUsuarioCasoUso,
    VerificarCorreoCasoUso,
    ReenviarVerificacionCasoUso,
    IniciarSesionCasoUso,
    RenovarSesionCasoUso,
    CerrarSesionCasoUso,
    SolicitarRecuperacionCasoUso,
    RestablecerContrasenaCasoUso,
    {
      provide: REPOSITORIO_AUTENTICACION,
      useClass: PrismaAutenticacionRepositorio,
    },
  ],
})
export class AutenticacionModulo {}
