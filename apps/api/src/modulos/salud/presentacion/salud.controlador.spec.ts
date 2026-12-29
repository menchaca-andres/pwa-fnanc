import { randomBytes } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppModulo } from '../../../app.modulo';
import type { VariablesEntorno } from '../../../comun/configuracion/variables-entorno';
import {
  compararSecretoEnTiempoConstante,
  ProxyGuarda,
} from '../../../comun/seguridad/proxy.guarda';

describe('SaludControlador y seguridad base', () => {
  let aplicacion: INestApplication;
  const secretoProxyPrueba = randomBytes(16).toString('hex');

  beforeEach(async () => {
    process.env.ENTORNO = 'pruebas';
    process.env.URL_BASE_DATOS = 'postgresql://prueba@127.0.0.1:5433/fnanc?schema=public';
    process.env.SECRETO_ACCESO = randomBytes(24).toString('hex');
    process.env.SECRETO_PROXY = secretoProxyPrueba;
    process.env.CLAVE_API_CORREO = 'modo-local';
    process.env.CLAVE_SECRETA_TURNSTILE = 'modo-local';
    process.env.ORIGEN_WEB = 'http://localhost:4200';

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
    const a = randomBytes(12).toString('hex');
    const b = randomBytes(12).toString('hex');
    expect(compararSecretoEnTiempoConstante(a, a)).toBe(true);
    expect(compararSecretoEnTiempoConstante(a, b)).toBe(false);
    expect(compararSecretoEnTiempoConstante('corto', a)).toBe(false);
  });

  it('rechaza rutas protegidas sin cabecera x-secreto-proxy valida', () => {
    const config: VariablesEntorno = {
      ENTORNO: 'pruebas',
      PUERTO: 3000,
      URL_BASE_DATOS: 'postgresql://prueba@127.0.0.1:5433/fnanc',
      SECRETO_ACCESO: randomBytes(24).toString('hex'),
      CLAVE_API_CORREO: 'modo-local',
      CORREO_REMITENTE: 'no-reply@fnanc.local',
      NOMBRE_REMITENTE: 'FNANC',
      CLAVE_SECRETA_TURNSTILE: 'modo-local',
      SECRETO_PROXY: secretoProxyPrueba,
      ORIGEN_WEB: 'http://localhost:4200',
      PUERTO_SMTP_LOCAL: 1025,
    };
    const guarda = new ProxyGuarda(config);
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
    const valor = randomBytes(8).toString('hex');
    const hash = await argon2.hash(valor, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    expect(await argon2.verify(hash, valor)).toBe(true);
    expect(await argon2.verify(hash, 'otra-clave')).toBe(false);
  });
});
