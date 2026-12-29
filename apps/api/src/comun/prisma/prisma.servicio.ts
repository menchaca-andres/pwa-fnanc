import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client';
import { CONFIGURACION_ENTORNO, type VariablesEntorno } from '../configuracion/variables-entorno';

@Injectable()
export class PrismaServicio extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(CONFIGURACION_ENTORNO) configuracion: VariablesEntorno) {
    const adaptador = new PrismaPg({
      connectionString: configuracion.URL_BASE_DATOS,
    });

    super({ adapter: adaptador });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
