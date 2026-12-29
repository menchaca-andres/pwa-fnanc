import { Injectable } from '@nestjs/common';
import type { ActualizarPerfilEntrada, PerfilUsuario } from '@fnanc/contratos';
import { PrismaServicio } from '../../../comun/prisma/prisma.servicio';
import { ACCIONES_AUDITORIA } from '../../autenticacion/dominio/constantes';
import type {
  RepositorioUsuarios,
  ResultadoActualizarPerfil,
  UsuarioConHash,
} from '../dominio/usuarios.repositorio';

@Injectable()
export class PrismaUsuariosRepositorio implements RepositorioUsuarios {
  constructor(private readonly prisma: PrismaServicio) {}

  async obtenerPerfil(usuarioId: string): Promise<PerfilUsuario | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        nombres: true,
        apellidos: true,
        correo: true,
        monedaCodigo: true,
        creadoEn: true,
      },
    });

    if (!usuario) {
      return null;
    }

    const cantidadMovimientos = await this.prisma.movimiento.count({ where: { usuarioId } });
    return {
      ...usuario,
      puedeCambiarMoneda: cantidadMovimientos === 0,
      creadoEn: usuario.creadoEn.toISOString(),
    };
  }

  async obtenerUsuarioConHash(usuarioId: string): Promise<UsuarioConHash | null> {
    return this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        nombres: true,
        apellidos: true,
        correo: true,
        monedaCodigo: true,
        contrasenaHash: true,
        creadoEn: true,
      },
    });
  }

  async actualizarPerfil(
    usuarioId: string,
    cambios: ActualizarPerfilEntrada,
  ): Promise<ResultadoActualizarPerfil> {
    return this.prisma.$transaction(async (tx) => {
      const filas = await tx.$queryRaw<Array<{ id: string; moneda_codigo: string }>>`
        SELECT id, moneda_codigo
        FROM usuarios
        WHERE id = ${usuarioId}::uuid
        FOR UPDATE
      `;

      const actual = filas[0];
      if (!actual) {
        return { estado: 'NO_ENCONTRADO' };
      }

      const cantidadMovimientos = await tx.movimiento.count({ where: { usuarioId } });

      if (cambios.monedaCodigo && cambios.monedaCodigo !== actual.moneda_codigo) {
        const moneda = await tx.moneda.findUnique({
          where: { codigo: cambios.monedaCodigo },
          select: { codigo: true },
        });
        if (!moneda) {
          return { estado: 'MONEDA_INVALIDA' };
        }
        if (cantidadMovimientos > 0) {
          return { estado: 'MONEDA_BLOQUEADA' };
        }
      }

      const actualizado = await tx.usuario.update({
        where: { id: usuarioId },
        data: {
          ...(cambios.nombres !== undefined ? { nombres: cambios.nombres } : {}),
          ...(cambios.apellidos !== undefined ? { apellidos: cambios.apellidos } : {}),
          ...(cambios.monedaCodigo !== undefined ? { monedaCodigo: cambios.monedaCodigo } : {}),
          actualizadoEn: new Date(),
        },
        select: {
          id: true,
          nombres: true,
          apellidos: true,
          correo: true,
          monedaCodigo: true,
          creadoEn: true,
        },
      });

      return {
        estado: 'ACTUALIZADO',
        perfil: {
          ...actualizado,
          puedeCambiarMoneda: cantidadMovimientos === 0,
          creadoEn: actualizado.creadoEn.toISOString(),
        },
      };
    });
  }

  async cambiarContrasenaYRevocarOtrasSesiones(datos: {
    usuarioId: string;
    familiaActualId: string;
    nuevoContrasenaHash: string;
    ip: string | null;
  }): Promise<void> {
    const ahora = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.usuario.update({
        where: { id: datos.usuarioId },
        data: {
          contrasenaHash: datos.nuevoContrasenaHash,
          actualizadoEn: ahora,
        },
      });

      await tx.sesion.updateMany({
        where: {
          usuarioId: datos.usuarioId,
          familiaId: { not: datos.familiaActualId },
          revocadaEn: null,
        },
        data: { revocadaEn: ahora },
      });

      await tx.eventoAuditoria.create({
        data: {
          usuarioId: datos.usuarioId,
          accion: ACCIONES_AUDITORIA.CONTRASENA_CAMBIADA,
          ip: datos.ip,
        },
      });
    });
  }
}
