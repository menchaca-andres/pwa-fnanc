import { describe, expect, it } from 'vitest';
import { ContrasenaServicio } from './contrasena.servicio';

describe('ContrasenaServicio', () => {
  it('genera y verifica hashes Argon2id correctamente', async () => {
    const servicio = new ContrasenaServicio(2, 2);
    const clave = ['clave', 'valida', 'fnanc', '2026'].join('-');
    const hash = await servicio.generarHash(clave);

    expect(await servicio.verificarHash(hash, clave)).toBe(true);
    expect(await servicio.verificarHash(hash, 'otra-clave-incorrecta')).toBe(false);
  });

  it('rechaza con SERVICIO_SATURADO cuando se supera concurrencia y cola', async () => {
    const servicio = new ContrasenaServicio(1, 0);
    const p1 = servicio.generarHash('primera-clave-larga-1');
    const p2 = servicio.generarHash('segunda-clave-larga-2');

    await expect(p2).rejects.toMatchObject({
      codigo: 'SERVICIO_SATURADO',
      status: 503,
    });
    await expect(p1).resolves.toMatch(/^\$argon2id\$/);
  });
});
