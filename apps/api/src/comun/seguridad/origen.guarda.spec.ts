import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { VariablesEntorno } from '../configuracion/variables-entorno';
import { OrigenGuarda } from './origen.guarda';

function crearContexto(origin?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        headers: origin !== undefined ? { origin } : {},
      }),
    }),
  } as unknown as ExecutionContext;
}

const configPrueba: VariablesEntorno = {
  ENTORNO: 'pruebas',
  PUERTO: 3000,
  URL_BASE_DATOS: 'postgresql://prueba@127.0.0.1:5433/fnanc',
  SECRETO_ACCESO: 'a'.repeat(48),
  CLAVE_API_CORREO: 'modo-local',
  CORREO_REMITENTE: 'no-reply@fnanc.local',
  NOMBRE_REMITENTE: 'FNANC',
  CLAVE_SECRETA_TURNSTILE: 'modo-local',
  SECRETO_PROXY: 'b'.repeat(32),
  ORIGEN_WEB: 'https://fnanc.pages.dev',
  PUERTO_SMTP_LOCAL: 1025,
};

describe('OrigenGuarda', () => {
  it('permite solicitudes cuyo Origin coincide con ORIGEN_WEB', () => {
    const guarda = new OrigenGuarda(configPrueba);

    expect(guarda.canActivate(crearContexto('https://fnanc.pages.dev'))).toBe(true);
    expect(guarda.canActivate(crearContexto('https://fnanc.pages.dev/'))).toBe(true);
  });

  it('rechaza solicitudes sin Origin o con Origin distinto', () => {
    const guarda = new OrigenGuarda(configPrueba);

    expect(() => guarda.canActivate(crearContexto())).toThrow();
    expect(() => guarda.canActivate(crearContexto('https://malicioso.example'))).toThrow();
  });
});
