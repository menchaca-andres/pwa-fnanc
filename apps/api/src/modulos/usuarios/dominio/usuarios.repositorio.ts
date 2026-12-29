import type { ActualizarPerfilEntrada, PerfilUsuario } from '@fnanc/contratos';

export const REPOSITORIO_USUARIOS = Symbol('REPOSITORIO_USUARIOS');

export interface UsuarioConHash {
  id: string;
  nombres: string;
  apellidos: string;
  correo: string;
  monedaCodigo: string;
  contrasenaHash: string;
  creadoEn: Date;
}

export type ResultadoActualizarPerfil =
  | { estado: 'NO_ENCONTRADO' }
  | { estado: 'MONEDA_INVALIDA' }
  | { estado: 'MONEDA_BLOQUEADA' }
  | { estado: 'ACTUALIZADO'; perfil: PerfilUsuario };

export interface RepositorioUsuarios {
  obtenerPerfil(usuarioId: string): Promise<PerfilUsuario | null>;
  obtenerUsuarioConHash(usuarioId: string): Promise<UsuarioConHash | null>;
  actualizarPerfil(
    usuarioId: string,
    cambios: ActualizarPerfilEntrada,
  ): Promise<ResultadoActualizarPerfil>;
  cambiarContrasenaYRevocarOtrasSesiones(datos: {
    usuarioId: string;
    familiaActualId: string;
    nuevoContrasenaHash: string;
    ip: string | null;
  }): Promise<void>;
}
