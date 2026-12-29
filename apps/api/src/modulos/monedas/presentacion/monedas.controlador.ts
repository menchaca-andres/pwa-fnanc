import { Controller, Get } from '@nestjs/common';
import type { RespuestaMonedas } from '@fnanc/contratos';
import { ListarMonedasCasoUso } from '../aplicacion/listar-monedas.caso-uso';

@Controller('monedas')
export class MonedasControlador {
  constructor(private readonly listarMonedas: ListarMonedasCasoUso) {}

  @Get()
  async listar(): Promise<RespuestaMonedas> {
    const monedas = await this.listarMonedas.ejecutar();
    return { monedas };
  }
}
