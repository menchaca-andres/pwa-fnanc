import { Injectable } from '@nestjs/common';
import { PrismaServicio } from '../../../comun/prisma/prisma.servicio';
import { ACCIONES_AUDITORIA } from '../dominio/constantes';
import {
  mapearPerfilUsuario,
  type RepositorioAutenticacion,
  type ResultadoRotacionSesion,
  type TipoTokenDominio,
  type TokenVerificacionRegistro,
  type UsuarioAuthRegistro,
} from '../dominio/autenticacion.repositorio';

interface FilaSesionBloqueada {
  id: string;
  usuario_id: string;
  familia_id: string;
  expira_en: Date;
  usada_en: Date | null;
  revocada_en: Date | null;
}

@Injectable()
export class PrismaAutenticacionRepositorio implements RepositorioAutenticacion {
  constructor(private readonly prisma: PrismaServicio) {}

  async existeMoneda(codigo: string): Promise<boolean> {
    const moneda = await this.prisma.moneda.findUnique({
      where: { codigo },
      select: { codigo: true },
    });
    return moneda !== null;
  }

  async buscarUsuarioPorCorreo(correo: string): Promise<UsuarioAuthRegistro | null> {
    const filas = await this.prisma.$queryRaw<
      Array<{
        id: string;
        nombres: string;
        apellidos: string;
        correo: string;
        contrasena_hash: string;
        moneda_codigo: string;
        correo_verificado_en: Date | null;
        creado_en: Date;
      }>
    >`
      SELECT id, nombres, apellidos, correo, contrasena_hash, moneda_codigo, correo_verificado_en, creado_en
      FROM usuarios
      WHERE lower(correo) = lower(${correo})
      LIMIT 1
    `;

    const fila = filas[0];
    if (!fila) {
      return null;
    }

    return {
      id: fila.id,
      nombres: fila.nombres,
      apellidos: fila.apellidos,
      correo: fila.correo,
      contrasenaHash: fila.contrasena_hash,
      monedaCodigo: fila.moneda_codigo,
      correoVerificadoEn: fila.correo_verificado_en,
      creadoEn: fila.creado_en,
    };
  }

  async obtenerCantidadMovimientos(usuarioId: string): Promise<number> {
    return this.prisma.movimiento.count({ where: { usuarioId } });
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
    return this.prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.create({
        data: {
          nombres: datos.nombres,
          apellidos: datos.apellidos,
          correo: datos.correo,
          contrasenaHash: datos.contrasenaHash,
          monedaCodigo: datos.monedaCodigo,
        },
        select: {
          id: true,
          nombres: true,
          apellidos: true,
          correo: true,
          contrasenaHash: true,
          monedaCodigo: true,
          correoVerificadoEn: true,
          creadoEn: true,
        },
      });

      await tx.tokenVerificacion.create({
        data: {
          usuarioId: usuario.id,
          tipo: 'VERIFICAR_CORREO',
          tokenHash: datos.tokenHash,
          expiraEn: datos.expiraEn,
        },
      });

      await tx.eventoAuditoria.create({
        data: {
          usuarioId: usuario.id,
          accion: ACCIONES_AUDITORIA.REGISTRO,
          ip: datos.ip,
        },
      });

      return usuario;
    });
  }

  async obtenerUltimoTokenCreadoEn(
    usuarioId: string,
    tipo: TipoTokenDominio,
  ): Promise<Date | null> {
    const token = await this.prisma.tokenVerificacion.findFirst({
      where: { usuarioId, tipo },
      orderBy: { creadoEn: 'desc' },
      select: { creadoEn: true },
    });
    return token?.creadoEn ?? null;
  }

  async reemplazarToken(datos: {
    usuarioId: string;
    tipo: TipoTokenDominio;
    tokenHash: string;
    expiraEn: Date;
    accionAuditoria?: string;
    ip: string | null;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.tokenVerificacion.updateMany({
        where: {
          usuarioId: datos.usuarioId,
          tipo: datos.tipo,
          usadoEn: null,
        },
        data: { usadoEn: new Date() },
      });

      await tx.tokenVerificacion.create({
        data: {
          usuarioId: datos.usuarioId,
          tipo: datos.tipo,
          tokenHash: datos.tokenHash,
          expiraEn: datos.expiraEn,
        },
      });

      if (datos.accionAuditoria) {
        await tx.eventoAuditoria.create({
          data: {
            usuarioId: datos.usuarioId,
            accion: datos.accionAuditoria,
            ip: datos.ip,
          },
        });
      }
    });
  }

  async buscarTokenVigente(
    tokenHash: string,
    tipo: TipoTokenDominio,
    ahora: Date,
  ): Promise<TokenVerificacionRegistro | null> {
    const token = await this.prisma.tokenVerificacion.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        usuarioId: true,
        tipo: true,
        tokenHash: true,
        expiraEn: true,
        usadoEn: true,
        creadoEn: true,
        usuario: {
          select: {
            id: true,
            nombres: true,
            apellidos: true,
            correo: true,
            contrasenaHash: true,
            monedaCodigo: true,
            correoVerificadoEn: true,
            creadoEn: true,
          },
        },
      },
    });

    if (!token || token.tipo !== tipo || token.usadoEn !== null || token.expiraEn <= ahora) {
      return null;
    }

    return token;
  }

  async contarEventosAuditoriaDesde(
    usuarioId: string,
    accion: string,
    desde: Date,
  ): Promise<number> {
    return this.prisma.eventoAuditoria.count({
      where: {
        usuarioId,
        accion,
        creadoEn: { gte: desde },
      },
    });
  }

  async registrarEventoAuditoria(datos: {
    usuarioId: string | null;
    accion: string;
    ip: string | null;
  }): Promise<void> {
    await this.prisma.eventoAuditoria.create({
      data: {
        usuarioId: datos.usuarioId,
        accion: datos.accion,
        ip: datos.ip,
      },
    });
  }

  async invalidarToken(tokenId: string): Promise<void> {
    await this.prisma.tokenVerificacion.update({
      where: { id: tokenId },
      data: { usadoEn: new Date() },
    });
  }

  async completarVerificacionCorreo(datos: {
    tokenId: string;
    usuarioId: string;
    ip: string | null;
  }): Promise<void> {
    const ahora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.tokenVerificacion.update({
        where: { id: datos.tokenId },
        data: { usadoEn: ahora },
      });

      await tx.usuario.update({
        where: { id: datos.usuarioId },
        data: {
          correoVerificadoEn: ahora,
          actualizadoEn: ahora,
        },
      });

      await tx.eventoAuditoria.create({
        data: {
          usuarioId: datos.usuarioId,
          accion: ACCIONES_AUDITORIA.CORREO_VERIFICADO,
          ip: datos.ip,
        },
      });
    });
  }

  async crearSesion(datos: {
    usuarioId: string;
    familiaId: string;
    tokenHash: string;
    expiraEn: Date;
    ip: string | null;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.sesion.create({
        data: {
          usuarioId: datos.usuarioId,
          familiaId: datos.familiaId,
          tokenHash: datos.tokenHash,
          expiraEn: datos.expiraEn,
        },
      });

      await tx.eventoAuditoria.create({
        data: {
          usuarioId: datos.usuarioId,
          accion: ACCIONES_AUDITORIA.INGRESO_EXITOSO,
          ip: datos.ip,
        },
      });
    });
  }

  async rotarSesionPorTokenHash(datos: {
    tokenHashActual: string;
    nuevoTokenHash: string;
    nuevaExpiraEn: Date;
    ahora: Date;
    ip: string | null;
  }): Promise<ResultadoRotacionSesion> {
    return this.prisma.$transaction(async (tx) => {
      const filas = await tx.$queryRaw<FilaSesionBloqueada[]>`
        SELECT id, usuario_id, familia_id, expira_en, usada_en, revocada_en
        FROM sesiones
        WHERE token_hash = ${datos.tokenHashActual}
        FOR UPDATE
      `;

      const sesion = filas[0];
      if (!sesion) {
        return { estado: 'INVALIDA' };
      }

      if (sesion.revocada_en !== null || sesion.expira_en <= datos.ahora) {
        return { estado: 'INVALIDA' };
      }

      if (sesion.usada_en !== null) {
        await tx.sesion.updateMany({
          where: {
            familiaId: sesion.familia_id,
            revocadaEn: null,
          },
          data: { revocadaEn: datos.ahora },
        });

        await tx.eventoAuditoria.create({
          data: {
            usuarioId: sesion.usuario_id,
            accion: ACCIONES_AUDITORIA.SESION_REUTILIZADA,
            ip: datos.ip,
          },
        });

        return { estado: 'REUTILIZADA', usuarioId: sesion.usuario_id };
      }

      await tx.sesion.update({
        where: { id: sesion.id },
        data: { usadaEn: datos.ahora },
      });

      await tx.sesion.create({
        data: {
          usuarioId: sesion.usuario_id,
          familiaId: sesion.familia_id,
          tokenHash: datos.nuevoTokenHash,
          expiraEn: datos.nuevaExpiraEn,
        },
      });

      await tx.eventoAuditoria.create({
        data: {
          usuarioId: sesion.usuario_id,
          accion: ACCIONES_AUDITORIA.SESION_RENOVADA,
          ip: datos.ip,
        },
      });

      const usuario = await tx.usuario.findUnique({
        where: { id: sesion.usuario_id },
        select: {
          id: true,
          nombres: true,
          apellidos: true,
          correo: true,
          contrasenaHash: true,
          monedaCodigo: true,
          correoVerificadoEn: true,
          creadoEn: true,
        },
      });

      if (!usuario || usuario.correoVerificadoEn === null) {
        return { estado: 'INVALIDA' };
      }

      const cantidadMovimientos = await tx.movimiento.count({
        where: { usuarioId: usuario.id },
      });

      return {
        estado: 'ROTADA',
        usuario: mapearPerfilUsuario(usuario, cantidadMovimientos),
        familiaId: sesion.familia_id,
      };
    });
  }

  async revocarFamiliaPorTokenHash(tokenHash: string, ip: string | null): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const sesion = await tx.sesion.findUnique({
        where: { tokenHash },
        select: { usuarioId: true, familiaId: true },
      });

      if (!sesion) {
        return;
      }

      await tx.sesion.updateMany({
        where: {
          familiaId: sesion.familiaId,
          revocadaEn: null,
        },
        data: { revocadaEn: new Date() },
      });

      await tx.eventoAuditoria.create({
        data: {
          usuarioId: sesion.usuarioId,
          accion: ACCIONES_AUDITORIA.SALIDA,
          ip,
        },
      });
    });
  }

  async restablecerContrasenaYVerificar(datos: {
    tokenId: string;
    usuarioId: string;
    nuevoContrasenaHash: string;
    ip: string | null;
  }): Promise<void> {
    const ahora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.tokenVerificacion.update({
        where: { id: datos.tokenId },
        data: { usadoEn: ahora },
      });

      await tx.usuario.update({
        where: { id: datos.usuarioId },
        data: {
          contrasenaHash: datos.nuevoContrasenaHash,
          correoVerificadoEn: undefined,
          actualizadoEn: ahora,
        },
      });

      await tx.$executeRaw`
        UPDATE usuarios
        SET correo_verificado_en = COALESCE(correo_verificado_en, ${ahora})
        WHERE id = ${datos.usuarioId}::uuid
      `;

      await tx.sesion.updateMany({
        where: {
          usuarioId: datos.usuarioId,
          revocadaEn: null,
        },
        data: { revocadaEn: ahora },
      });

      await tx.eventoAuditoria.create({
        data: {
          usuarioId: datos.usuarioId,
          accion: ACCIONES_AUDITORIA.CONTRASENA_RESTABLECIDA,
          ip: datos.ip,
        },
      });
    });
  }
}
