import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { VariablesEntorno } from '../../comun/configuracion/variables-entorno';
import type { ServicioCorreo } from '../../comun/correo/correo.servicio';
import { ContrasenaServicio } from '../../comun/seguridad/contrasena.servicio';
import { TokenJwtServicio } from '../../comun/seguridad/token-jwt.servicio';
import { calcularHashToken } from '../../comun/seguridad/token-opaco';
import type { VerificadorTurnstile } from '../../comun/seguridad/turnstile.servicio';
import { CerrarSesionCasoUso } from './aplicacion/cerrar-sesion.caso-uso';
import { IniciarSesionCasoUso } from './aplicacion/iniciar-sesion.caso-uso';
import { ReenviarVerificacionCasoUso } from './aplicacion/reenviar-verificacion.caso-uso';
import { RegistrarUsuarioCasoUso } from './aplicacion/registrar-usuario.caso-uso';
import { RenovarSesionCasoUso } from './aplicacion/renovar-sesion.caso-uso';
import { RestablecerContrasenaCasoUso } from './aplicacion/restablecer-contrasena.caso-uso';
import { SolicitarRecuperacionCasoUso } from './aplicacion/solicitar-recuperacion.caso-uso';
import { VerificarCorreoCasoUso } from './aplicacion/verificar-correo.caso-uso';
import {
  mapearPerfilUsuario,
  type RepositorioAutenticacion,
  type ResultadoRotacionSesion,
  type TipoTokenDominio,
  type TokenVerificacionRegistro,
  type UsuarioAuthRegistro,
} from './dominio/autenticacion.repositorio';
import { ACCIONES_AUDITORIA, MAX_INTENTOS_VERIFICACION } from './dominio/constantes';

class RepositorioAuthEnMemoria implements RepositorioAutenticacion {
  usuarios: UsuarioAuthRegistro[] = [];
  tokens: Array<Omit<TokenVerificacionRegistro, 'usuario'>> = [];
  sesiones: Array<{
    id: string;
    usuarioId: string;
    familiaId: string;
    tokenHash: string;
    expiraEn: Date;
    usadaEn: Date | null;
    revocadaEn: Date | null;
  }> = [];
  eventos: Array<{ usuarioId: string | null; accion: string; creadoEn: Date }> = [];
  movimientosPorUsuario = new Map<string, number>();

  async existeMoneda(codigo: string): Promise<boolean> {
    return ['PEN', 'BOB', 'USD'].includes(codigo);
  }

  async buscarUsuarioPorCorreo(correo: string): Promise<UsuarioAuthRegistro | null> {
    return this.usuarios.find((u) => u.correo.toLowerCase() === correo.toLowerCase()) ?? null;
  }

  async obtenerCantidadMovimientos(usuarioId: string): Promise<number> {
    return this.movimientosPorUsuario.get(usuarioId) ?? 0;
  }

  async crearUsuarioYTokenVerificacion(datos: {
    nombres: string;
    apellidos: string;
    correo: string;
    contrasenaHash: string;
    monedaCodigo: string;
    tokenHash: string;
    expiraEn: Date;
    ip: string | null;
  }): Promise<UsuarioAuthRegistro> {
    const usuario: UsuarioAuthRegistro = {
      id: randomUUID(),
      nombres: datos.nombres,
      apellidos: datos.apellidos,
      correo: datos.correo,
      contrasenaHash: datos.contrasenaHash,
      monedaCodigo: datos.monedaCodigo,
      correoVerificadoEn: null,
      creadoEn: new Date(),
    };
    this.usuarios.push(usuario);
    this.tokens.push({
      id: randomUUID(),
      usuarioId: usuario.id,
      tipo: 'VERIFICAR_CORREO',
      tokenHash: datos.tokenHash,
      expiraEn: datos.expiraEn,
      usadoEn: null,
      creadoEn: new Date(),
    });
    this.eventos.push({
      usuarioId: usuario.id,
      accion: ACCIONES_AUDITORIA.REGISTRO,
      creadoEn: new Date(),
    });
    return usuario;
  }

  async obtenerUltimoTokenCreadoEn(
    usuarioId: string,
    tipo: TipoTokenDominio,
  ): Promise<Date | null> {
    const lista = this.tokens
      .filter((t) => t.usuarioId === usuarioId && t.tipo === tipo)
      .sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime());
    return lista[0]?.creadoEn ?? null;
  }

  async reemplazarToken(datos: {
    usuarioId: string;
    tipo: TipoTokenDominio;
    tokenHash: string;
    expiraEn: Date;
    accionAuditoria?: string;
    ip: string | null;
  }): Promise<void> {
    for (const token of this.tokens) {
      if (token.usuarioId === datos.usuarioId && token.tipo === datos.tipo && !token.usadoEn) {
        token.usadoEn = new Date();
      }
    }
    this.tokens.push({
      id: randomUUID(),
      usuarioId: datos.usuarioId,
      tipo: datos.tipo,
      tokenHash: datos.tokenHash,
      expiraEn: datos.expiraEn,
      usadoEn: null,
      creadoEn: new Date(),
    });
    if (datos.accionAuditoria) {
      this.eventos.push({
        usuarioId: datos.usuarioId,
        accion: datos.accionAuditoria,
        creadoEn: new Date(),
      });
    }
  }

  async buscarTokenVigente(
    tokenHash: string,
    tipo: TipoTokenDominio,
    ahora: Date,
  ): Promise<TokenVerificacionRegistro | null> {
    const token = this.tokens.find((t) => t.tokenHash === tokenHash);
    if (!token || token.tipo !== tipo || token.usadoEn !== null || token.expiraEn <= ahora) {
      return null;
    }
    const usuario = this.usuarios.find((u) => u.id === token.usuarioId);
    if (!usuario) return null;
    return { ...token, usuario };
  }

  async contarEventosAuditoriaDesde(
    usuarioId: string,
    accion: string,
    desde: Date,
  ): Promise<number> {
    return this.eventos.filter(
      (e) => e.usuarioId === usuarioId && e.accion === accion && e.creadoEn >= desde,
    ).length;
  }

  async registrarEventoAuditoria(datos: {
    usuarioId: string | null;
    accion: string;
    ip: string | null;
  }): Promise<void> {
    this.eventos.push({
      usuarioId: datos.usuarioId,
      accion: datos.accion,
      creadoEn: new Date(),
    });
  }

  async invalidarToken(tokenId: string): Promise<void> {
    const token = this.tokens.find((t) => t.id === tokenId);
    if (token) token.usadoEn = new Date();
  }

  async completarVerificacionCorreo(datos: {
    tokenId: string;
    usuarioId: string;
    ip: string | null;
  }): Promise<void> {
    const token = this.tokens.find((t) => t.id === datos.tokenId);
    if (token) token.usadoEn = new Date();
    const usuario = this.usuarios.find((u) => u.id === datos.usuarioId);
    if (usuario) usuario.correoVerificadoEn = new Date();
    this.eventos.push({
      usuarioId: datos.usuarioId,
      accion: ACCIONES_AUDITORIA.CORREO_VERIFICADO,
      creadoEn: new Date(),
    });
  }

  async crearSesion(datos: {
    usuarioId: string;
    familiaId: string;
    tokenHash: string;
    expiraEn: Date;
    ip: string | null;
  }): Promise<void> {
    this.sesiones.push({
      id: randomUUID(),
      usuarioId: datos.usuarioId,
      familiaId: datos.familiaId,
      tokenHash: datos.tokenHash,
      expiraEn: datos.expiraEn,
      usadaEn: null,
      revocadaEn: null,
    });
  }

  async rotarSesionPorTokenHash(datos: {
    tokenHashActual: string;
    nuevoTokenHash: string;
    nuevaExpiraEn: Date;
    ahora: Date;
    ip: string | null;
  }): Promise<ResultadoRotacionSesion> {
    const sesion = this.sesiones.find((s) => s.tokenHash === datos.tokenHashActual);
    if (!sesion || sesion.revocadaEn !== null || sesion.expiraEn <= datos.ahora) {
      return { estado: 'INVALIDA' };
    }
    if (sesion.usadaEn !== null) {
      for (const s of this.sesiones) {
        if (s.familiaId === sesion.familiaId && s.revocadaEn === null) {
          s.revocadaEn = datos.ahora;
        }
      }
      this.eventos.push({
        usuarioId: sesion.usuarioId,
        accion: ACCIONES_AUDITORIA.SESION_REUTILIZADA,
        creadoEn: datos.ahora,
      });
      return { estado: 'REUTILIZADA', usuarioId: sesion.usuarioId };
    }
    sesion.usadaEn = datos.ahora;
    this.sesiones.push({
      id: randomUUID(),
      usuarioId: sesion.usuarioId,
      familiaId: sesion.familiaId,
      tokenHash: datos.nuevoTokenHash,
      expiraEn: datos.nuevaExpiraEn,
      usadaEn: null,
      revocadaEn: null,
    });
    const usuario = this.usuarios.find((u) => u.id === sesion.usuarioId);
    if (!usuario || usuario.correoVerificadoEn === null) {
      return { estado: 'INVALIDA' };
    }
    return {
      estado: 'ROTADA',
      usuario: mapearPerfilUsuario(usuario, this.movimientosPorUsuario.get(usuario.id) ?? 0),
      familiaId: sesion.familiaId,
    };
  }

  async revocarFamiliaPorTokenHash(tokenHash: string): Promise<void> {
    const sesion = this.sesiones.find((s) => s.tokenHash === tokenHash);
    if (!sesion) return;
    for (const s of this.sesiones) {
      if (s.familiaId === sesion.familiaId && !s.revocadaEn) {
        s.revocadaEn = new Date();
      }
    }
  }

  async restablecerContrasenaYVerificar(datos: {
    tokenId: string;
    usuarioId: string;
    nuevoContrasenaHash: string;
  }): Promise<void> {
    const token = this.tokens.find((t) => t.id === datos.tokenId);
    if (token) token.usadoEn = new Date();
    const usuario = this.usuarios.find((u) => u.id === datos.usuarioId);
    if (usuario) {
      usuario.contrasenaHash = datos.nuevoContrasenaHash;
      usuario.correoVerificadoEn = usuario.correoVerificadoEn ?? new Date();
    }
    for (const s of this.sesiones) {
      if (s.usuarioId === datos.usuarioId && !s.revocadaEn) {
        s.revocadaEn = new Date();
      }
    }
  }
}

describe('Flujos de autenticacion (unitarios)', () => {
  const crearDependencias = () => {
    const configuracion: VariablesEntorno = {
      ENTORNO: 'pruebas',
      PUERTO: 3000,
      URL_BASE_DATOS: 'postgresql://prueba@127.0.0.1:5433/fnanc',
      SECRETO_ACCESO: randomBytes(24).toString('hex'),
      CLAVE_API_CORREO: 'modo-local',
      CORREO_REMITENTE: 'no-reply@fnanc.local',
      NOMBRE_REMITENTE: 'FNANC',
      CLAVE_SECRETA_TURNSTILE: 'modo-local',
      SECRETO_PROXY: randomBytes(16).toString('hex'),
      ORIGEN_WEB: 'http://localhost:4200',
      PUERTO_SMTP_LOCAL: 1025,
    };
    const repositorio = new RepositorioAuthEnMemoria();
    const contrasenaServicio = new ContrasenaServicio(2, 6);
    const tokenJwtServicio = new TokenJwtServicio(configuracion);
    const turnstile: VerificadorTurnstile = { verificar: vi.fn(async () => true) };
    const tokensEnviados: Array<{ tipo: string; token: string; correo: string }> = [];
    const correoServicio: ServicioCorreo = {
      enviarVerificacion: vi.fn(async (d) => {
        tokensEnviados.push({ tipo: 'verificacion', token: d.token, correo: d.correo });
      }),
      enviarRecuperacion: vi.fn(async (d) => {
        tokensEnviados.push({ tipo: 'recuperacion', token: d.token, correo: d.correo });
      }),
    };

    return {
      repositorio,
      contrasenaServicio,
      tokenJwtServicio,
      turnstile,
      correoServicio,
      tokensEnviados,
      registrar: new RegistrarUsuarioCasoUso(
        repositorio,
        contrasenaServicio,
        turnstile,
        correoServicio,
      ),
      verificar: new VerificarCorreoCasoUso(repositorio, contrasenaServicio),
      reenviar: new ReenviarVerificacionCasoUso(repositorio, turnstile, correoServicio),
      ingresar: new IniciarSesionCasoUso(repositorio, contrasenaServicio, tokenJwtServicio),
      renovar: new RenovarSesionCasoUso(repositorio, tokenJwtServicio),
      salir: new CerrarSesionCasoUso(repositorio),
      recuperar: new SolicitarRecuperacionCasoUso(repositorio, turnstile, correoServicio),
      restablecer: new RestablecerContrasenaCasoUso(repositorio, contrasenaServicio),
    };
  };

  it('valida token antes de ejecutar Argon2id y bloquea tras 5 intentos fallidos', async () => {
    const deps = crearDependencias();
    const espiaArgon = vi.spyOn(deps.contrasenaServicio, 'verificarHash');

    await expect(
      deps.verificar.ejecutar({ token: 'x'.repeat(32), contrasena: 'clave-cualquiera-123' }, null),
    ).rejects.toMatchObject({ codigo: 'TOKEN_INVALIDO', status: 400 });
    expect(espiaArgon).not.toHaveBeenCalled();

    await deps.registrar.ejecutar(
      {
        nombres: 'Ana',
        apellidos: 'Lopez',
        correo: 'ana@example.com',
        contrasena: 'clave-registro-segura',
        monedaCodigo: 'PEN',
        tokenTurnstile: 'ok',
      },
      null,
    );

    const tokenVerif = deps.tokensEnviados[0]!.token;
    for (let i = 0; i < MAX_INTENTOS_VERIFICACION; i += 1) {
      await expect(
        deps.verificar.ejecutar({ token: tokenVerif, contrasena: 'clave-equivocada' }, null),
      ).rejects.toMatchObject({ codigo: 'CREDENCIALES_INVALIDAS', status: 401 });
    }

    await expect(
      deps.verificar.ejecutar({ token: tokenVerif, contrasena: 'clave-registro-segura' }, null),
    ).rejects.toMatchObject({ codigo: 'TOKEN_INVALIDO', status: 400 });
  });

  it('no sobreescribe cuenta no verificada y permite recuperacion que verifica el correo', async () => {
    const deps = crearDependencias();

    await deps.registrar.ejecutar(
      {
        nombres: 'Luis',
        apellidos: 'Perez',
        correo: 'luis@example.com',
        contrasena: 'clave-inicial-segura',
        monedaCodigo: 'BOB',
        tokenTurnstile: 'ok',
      },
      null,
    );

    const original = deps.repositorio.usuarios[0]!;
    const hashInicial = original.contrasenaHash;

    await deps.registrar.ejecutar(
      {
        nombres: 'Atacante',
        apellidos: 'Falso',
        correo: 'luis@example.com',
        contrasena: 'clave-atacante-segura',
        monedaCodigo: 'USD',
        tokenTurnstile: 'ok',
      },
      null,
    );

    expect(original.nombres).toBe('Luis');
    expect(original.monedaCodigo).toBe('BOB');
    expect(original.contrasenaHash).toBe(hashInicial);

    await deps.recuperar.ejecutar({ correo: 'luis@example.com', tokenTurnstile: 'ok' }, null);
    const tokenRec = deps.tokensEnviados.find((t) => t.tipo === 'recuperacion')!.token;

    await deps.restablecer.ejecutar(
      { token: tokenRec, nuevaContrasena: 'nueva-clave-muy-segura' },
      null,
    );

    expect(original.correoVerificadoEn).not.toBeNull();
    const sesion = await deps.ingresar.ejecutar(
      { correo: 'luis@example.com', contrasena: 'nueva-clave-muy-segura' },
      null,
    );
    expect(sesion.usuario.correo).toBe('luis@example.com');
  });

  it('rota sesiones y revoca toda la familia al detectar reutilizacion', async () => {
    const deps = crearDependencias();
    await deps.registrar.ejecutar(
      {
        nombres: 'Marta',
        apellidos: 'Diaz',
        correo: 'marta@example.com',
        contrasena: 'clave-marta-segura-1',
        monedaCodigo: 'USD',
        tokenTurnstile: 'ok',
      },
      null,
    );

    const tokenVerif = deps.tokensEnviados[0]!.token;
    await deps.verificar.ejecutar({ token: tokenVerif, contrasena: 'clave-marta-segura-1' }, null);

    const sesion1 = await deps.ingresar.ejecutar(
      { correo: 'marta@example.com', contrasena: 'clave-marta-segura-1' },
      null,
    );

    const sesion2 = await deps.renovar.ejecutar(sesion1.tokenRenovacion, null);
    expect(sesion2.tokenRenovacion).not.toBe(sesion1.tokenRenovacion);

    // Reutilizar el token 1 debe revocar toda la familia (incluido el token 2)
    await expect(deps.renovar.ejecutar(sesion1.tokenRenovacion, null)).rejects.toMatchObject({
      codigo: 'NO_AUTORIZADO',
      status: 401,
    });

    await expect(deps.renovar.ejecutar(sesion2.tokenRenovacion, null)).rejects.toMatchObject({
      codigo: 'NO_AUTORIZADO',
      status: 401,
    });

    const sesionGuardada = deps.repositorio.sesiones.find(
      (s) => s.tokenHash === calcularHashToken(sesion2.tokenRenovacion),
    );
    expect(sesionGuardada?.revocadaEn).not.toBeNull();
  });
});
