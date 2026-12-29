import { Module } from '@nestjs/common';
import { ActualizarPerfilCasoUso } from './aplicacion/actualizar-perfil.caso-uso';
import { CambiarContrasenaCasoUso } from './aplicacion/cambiar-contrasena.caso-uso';
import { ObtenerPerfilCasoUso } from './aplicacion/obtener-perfil.caso-uso';
import { REPOSITORIO_USUARIOS } from './dominio/usuarios.repositorio';
import { PrismaUsuariosRepositorio } from './infraestructura/prisma-usuarios.repositorio';
import { UsuariosControlador } from './presentacion/usuarios.controlador';

@Module({
  controllers: [UsuariosControlador],
  providers: [
    ObtenerPerfilCasoUso,
    ActualizarPerfilCasoUso,
    CambiarContrasenaCasoUso,
    {
      provide: REPOSITORIO_USUARIOS,
      useClass: PrismaUsuariosRepositorio,
    },
  ],
})
export class UsuariosModulo {}
