import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as argon2 from 'argon2';
import request from 'supertest';
import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { AppModulo } from '../../../app.modulo';
import {
  compararSecretoEnTiempoConstante,
  ProxyGuarda,
} from '../../../comun/seguridad/proxy.guarda';
import type { ExecutionContext } from '@nestjs/common';

describe('SaludControlador y seguridad base', () => {
  let aplicacion: INestApplication;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModulo],
    }).compile();

    aplicacion = modulo.createNestApplication();
    aplicacion.setGlobalPrefix('api/v1');
    await aplicacion.init();
  });

  afterEach(async () => {
    await aplicacion.close();
  });

  it('responde 200 en GET /api/v1/salud sin cabecera de proxy', async () => {
    const respuesta = await request(aplicacion.getHttpServer()).get('/api/v1/salud').expect(200);

    expect(respuesta.body.ok).toBe(true);
    expect(respuesta.body.servicio).toBe('fnanc-api');
    expect(typeof respuesta.body.marcaTiempo).toBe('string');
  });

  it('compara secretos en tiempo constante', () => {
    expect(compararSecretoEnTiempoConstante('secreto-123456', 'secreto-123456')).toBe(true);
    expect(compararSecretoEnTiempoConstante('secreto-123456', 'secreto-654321')).toBe(false);
    expect(compararSecretoEnTiempoConstante('corto', 'secreto-mas-largo')).toBe(false);
  });

  it('rechaza rutas protegidas sin cabecera x-secreto-proxy valida', () => {
    process.env.SECRETO_PROXY = 'secreto-prueba-muy-seguro';
    const guarda = new ProxyGuarda();
    const contextoInvalido = {
      switchToHttp: () => ({
        getRequest: () => ({
          path: '/api/v1/movimientos',
          headers: { 'x-secreto-proxy': 'incorrecto' },
        }),
      }),
    } as unknown as ExecutionContext;

    expect(() => guarda.canActivate(contextoInvalido)).toThrow();
  });

  it('genera y verifica hashes Argon2id con parametros OWASP', async () => {
    const hash = await argon2.hash('clave-de-prueba', {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    expect(await argon2.verify(hash, 'clave-de-prueba')).toBe(true);
    expect(await argon2.verify(hash, 'otra-clave')).toBe(false);
  });
});
