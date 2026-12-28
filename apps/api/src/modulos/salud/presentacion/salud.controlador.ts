import { Controller, Get } from '@nestjs/common';
import { respuestaSaludEsquema, type RespuestaSalud } from '@fnanc/contratos';

@Controller('salud')
export class SaludControlador {
  @Get()
  comprobarSalud(): RespuestaSalud {
    return respuestaSaludEsquema.parse({
      ok: true,
      servicio: 'fnanc-api',
      marcaTiempo: new Date().toISOString(),
    });
  }
}
