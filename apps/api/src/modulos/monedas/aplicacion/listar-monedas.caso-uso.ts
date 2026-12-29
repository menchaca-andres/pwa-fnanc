import { Injectable } from '@nestjs/common';
import type { MonedaDto } from '@fnanc/contratos';
import { PrismaServicio } from '../../../comun/prisma/prisma.servicio';

@Injectable()
export class ListarMonedasCasoUso {
  constructor(private readonly prisma: PrismaServicio) {}

  async ejecutar(): Promise<MonedaDto[]> {
    return this.prisma.moneda.findMany({
      orderBy: { codigo: 'asc' },
      select: {
        codigo: true,
        nombre: true,
        simbolo: true,
        decimales: true,
      },
    });
  }
}
