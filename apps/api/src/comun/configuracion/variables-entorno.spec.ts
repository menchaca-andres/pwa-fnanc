import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { validarVariablesEntorno } from './variables-entorno';

describe('validarVariablesEntorno', () => {
  const entornoValido = (): NodeJS.ProcessEnv => ({
    ENTORNO: 'pruebas',
    PUERTO: '3000',
    URL_BASE_DATOS: 'postgresql://usuario:clave@127.0.0.1:5433/fnanc?schema=public',
    SECRETO_ACCESO: randomBytes(24).toString('hex'),
    SECRETO_PROXY: randomBytes(16).toString('hex'),
    CLAVE_API_CORREO: 'modo-local',
    CLAVE_SECRETA_TURNSTILE: 'modo-local',
    ORIGEN_WEB: 'https://fnanc.pages.dev/',
  });

  it('falla cuando faltan variables obligatorias incluso fuera de produccion', () => {
    expect(() => validarVariablesEntorno({})).toThrow(/Variables de entorno invalidas/);
  });

  it('rechaza secretos demasiado cortos', () => {
    expect(() =>
      validarVariablesEntorno({
        ...entornoValido(),
        SECRETO_ACCESO: 'muy-corto',
      }),
    ).toThrow(/SECRETO_ACCESO/);

    expect(() =>
      validarVariablesEntorno({
        ...entornoValido(),
        SECRETO_PROXY: 'corto',
      }),
    ).toThrow(/SECRETO_PROXY/);
  });

  it('acepta un conjunto valido y normaliza la barra final de ORIGEN_WEB', () => {
    const config = validarVariablesEntorno(entornoValido());
    expect(config.ENTORNO).toBe('pruebas');
    expect(config.PUERTO).toBe(3000);
    expect(config.ORIGEN_WEB).toBe('https://fnanc.pages.dev');
  });
});
