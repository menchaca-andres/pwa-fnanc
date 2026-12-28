import { describe, expect, it } from 'vitest';
import { errorApiEsquema, respuestaSaludEsquema } from './index';

describe('contratos de salud y errores', () => {
  it('valida una respuesta de salud correcta', () => {
    const resultado = respuestaSaludEsquema.safeParse({
      ok: true,
      servicio: 'fnanc-api',
      marcaTiempo: '2026-12-28T03:00:00.000Z',
    });

    expect(resultado.success).toBe(true);
  });

  it('rechaza una respuesta de salud con servicio invalido', () => {
    const resultado = respuestaSaludEsquema.safeParse({
      ok: true,
      servicio: 'otro-servicio',
      marcaTiempo: '2026-12-28T03:00:00.000Z',
    });

    expect(resultado.success).toBe(false);
  });

  it('valida un error de negocio en UPPER_SNAKE_CASE', () => {
    const resultado = errorApiEsquema.safeParse({
      codigo: 'DISPONIBLE_INSUFICIENTE',
      mensaje: 'No hay saldo disponible suficiente en la categoria.',
    });

    expect(resultado.success).toBe(true);
  });
});
