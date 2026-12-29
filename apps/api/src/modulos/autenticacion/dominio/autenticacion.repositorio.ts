import type { PerfilUsuario } from '@fnanc/contratos';

export const REPOSITORIO_AUTENTICACION = Symbol('REPOSITORIO_AUTENTICACION');

export type TipoTokenDominio = 'VERIFICAR_CORREO' | 'RESTABLECER_CONTRASENA';

export interface UsuarioAuthRegistro {
  id: string;
  nombres: string;
  apellidos: string;
  correo: string;
  contrasenaHash: string;
  monedaCodigo: string;
  correoVerificadoEn: Date | null;
  creadoEn: Date;
}

export interface TokenVerificacionRegistro {
  id: string;
  usuarioId: string;
  tipo: TipoTokenDominio;
  tokenHash: string;
  expiraEn: Date;
  usadoEn: Date | null;
  creadoEn: Date;
  usuario: UsuarioAuthRegistro;
}

export type ResultadoRotacionSesion =
  | { estado: 'INVALIDA' }
  | { estado: 'REUTILIZADA'; usuarioId: string }
  | {
      estado: 'ROTADA';
      usuario: PerfilUsuario;
      familiaId: string;
    };

export interface RepositorioAutenticacion {
  existeMoneda(codigo: string): Promise<boolean>;
  buscarUsuarioPorCorreo(correo: string): Promise<UsuarioAuthRegistro | null>;
  obtenerCantidadMovimientos(usuarioId: string): Promise<number>;
  crearUsuarioYTokenVerificacion(datos: {
    nombres: string;
    apellidos: string;
    correo: string;
    contrasenaHash: string;
    monedaCodigo: string;
    tokenHash: string;
    expiraEn: Date;
    ip: string | null;
  }): Promise<UsuarioAuthRegistro>;
  obtenerUltimoTokenCreadoEn(usuarioId: string, tipo: TipoTokenDominio): Promise<Date | null>;
  reemplazarToken(datos: {
    usuarioId: string;
    tipo: TipoTokenDominio;
    tokenHash: string;
    expiraEn: Date;
    accionAuditoria?: string;
    ip: string | null;
  }): Promise<void>;
  buscarTokenVigente(
    tokenHash: string,
    tipo: TipoTokenDominio,
    ahora: Date,
  ): Promise<TokenVerificacionRegistro | null>;
  contarEventosAuditoriaDesde(usuarioId: string, accion: string, desde: Date): Promise<number>;
  registrarEventoAuditoria(datos: {
    usuarioId: string | null;
    accion: string;
    ip: string | null;
  }): Promise<void>;
  invalidarToken(tokenId: string): Promise<void>;
  completarVerificacionCorreo(datos: {
    tokenId: string;
    usuarioId: string;
    ip: string | null;
  }): Promise<void>;
  crearSesion(datos: {
    usuarioId: string;
    familiaId: string;
    tokenHash: string;
    expiraEn: Date;
    ip: string | null;
  }): Promise<void>;
  rotarSesionPorTokenHash(datos: {
    tokenHashActual: string;
    nuevoTokenHash: string;
    nuevaExpiraEn: Date;
    ahora: Date;
    ip: string | null;
  }): Promise<ResultadoRotacionSesion>;
  revocarFamiliaPorTokenHash(tokenHash: string, ip: string | null): Promise<void>;
  restablecerContrasenaYVerificar(datos: {
    tokenId: string;
    usuarioId: string;
    nuevoContrasenaHash: string;
    ip: string | null;
  }): Promise<void>;
}

export function mapearPerfilUsuario(
  usuario: UsuarioAuthRegistro,
  cantidadMovimientos: number,
): PerfilUsuario {
  return {
    id: usuario.id,
    nombres: usuario.nombres,
    apellidos: usuario.apellidos,
    correo: usuario.correo,
    monedaCodigo: usuario.monedaCodigo,
    puedeCambiarMoneda: cantidadMovimientos === 0,
    creadoEn: usuario.creadoEn.toISOString(),
  };
}
