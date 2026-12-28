import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client';

@Injectable()
export class PrismaServicio extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const urlBaseDatos =
      process.env.URL_BASE_DATOS ??
      'postgresql://fnanc_api:fnanc_api_local@localhost:5432/fnanc?schema=public';

    const adaptador = new PrismaPg({
      connectionString: urlBaseDatos,
    });

    super({ adapter: adaptador });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
