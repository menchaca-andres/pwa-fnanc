import { randomBytes, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { Client } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModulo } from '../../src/app.modulo';
import { SERVICIO_CORREO, type ServicioCorreo } from '../../src/comun/correo/correo.servicio';
import { ExcepcionGlobalFiltro } from '../../src/comun/filtros/excepcion-global.filtro';
import {
  VERIFICADOR_TURNSTILE,
  type VerificadorTurnstile,
} from '../../src/comun/seguridad/turnstile.servicio';
import { NOMBRE_COOKIE_RENOVACION } from '../../src/modulos/autenticacion/dominio/constantes';

describe('Integracion autenticacion, usuarios y seguridad DB (rol restringido)', () => {
  const urlAdmin =
    process.env.URL_BASE_DATOS_MIGRACION ??
    'postgresql://postgres:postgres_local@127.0.0.1:5432/fnanc?schema=public';
  const urlApi =
    process.env.URL_BASE_DATOS ??
    'postgresql://fnanc_api:fnanc_api_local@127.0.0.1:5432/fnanc?schema=public';
  const claveProxy = randomBytes(16).toString('hex');
  const origenWeb = 'http://localhost:4200';

  let aplicacion: INestApplication;
  let adminDb: Client;
  let ultimoTokenVerificacion = '';
  let ultimoTokenRecuperacion = '';

  const correoMock: ServicioCorreo = {
    async enviarVerificacion(datos) {
      ultimoTokenVerificacion = datos.token;
    },
    async enviarRecuperacion(datos) {
      ultimoTokenRecuperacion = datos.token;
    },
  };

  const turnstileMock: VerificadorTurnstile = {
    async verificar(token) {
      return token === 'turnstile-valido';
    },
  };

  beforeAll(async () => {
    process.env.ENTORNO = 'pruebas';
    process.env.URL_BASE_DATOS = urlApi;
    process.env.SECRETO_PROXY = claveProxy;
    process.env.SECRETO_ACCESO = randomBytes(24).toString('hex');
    process.env.CLAVE_API_CORREO = 'modo-local';
    process.env.CLAVE_SECRETA_TURNSTILE = 'modo-local';
    process.env.ORIGEN_WEB = origenWeb;

    adminDb = new Client({ connectionString: urlAdmin });
    await adminDb.connect();

    const modulo = await Test.createTestingModule({
      imports: [AppModulo],
    })
      .overrideProvider(SERVICIO_CORREO)
      .useValue(correoMock)
      .overrideProvider(VERIFICADOR_TURNSTILE)
      .useValue(turnstileMock)
      .compile();

    aplicacion = modulo.createNestApplication();
    aplicacion.setGlobalPrefix('api/v1');
    aplicacion.use(cookieParser());
    aplicacion.useGlobalFilters(new ExcepcionGlobalFiltro());
    await aplicacion.init();
  });

  afterAll(async () => {
    await aplicacion.close();
    await adminDb.end();
  });

  it('cubre registro, verificacion, rotacion concurrente, reutilizacion, cambio de moneda y permisos DB', async () => {
    const servidor = aplicacion.getHttpServer();
    const correo = `prueba-${randomUUID()}@example.com`;
    const claveInicial = `clave-${randomBytes(8).toString('hex')}`;
    const claveNueva = `clave-${randomBytes(8).toString('hex')}`;

    // 1. Listar monedas requiere cabecera de proxy
    await request(servidor).get('/api/v1/monedas').expect(401);
    const monedasRes = await request(servidor)
      .get('/api/v1/monedas')
      .set('x-secreto-proxy', claveProxy)
      .expect(200);
    expect(monedasRes.body.monedas.length).toBe(3);

    // 2. Registro + verificacion con contrasena
    await request(servidor)
      .post('/api/v1/autenticacion/registro')
      .set('x-secreto-proxy', claveProxy)
      .set('x-ip-cliente', '198.51.100.10')
      .send({
        nombres: 'Elena',
        apellidos: 'Gomez',
        correo,
        contrasena: claveInicial,
        monedaCodigo: 'PEN',
        tokenTurnstile: 'turnstile-valido',
      })
      .expect(202);

    expect(ultimoTokenVerificacion.length).toBeGreaterThan(20);

    await request(servidor)
      .post('/api/v1/autenticacion/ingreso')
      .set('x-secreto-proxy', claveProxy)
      .send({ correo, contrasena: claveInicial })
      .expect(403);

    await request(servidor)
      .post('/api/v1/autenticacion/verificacion')
      .set('x-secreto-proxy', claveProxy)
      .send({ token: ultimoTokenVerificacion, contrasena: claveInicial })
      .expect(200);

    // 3. Inicio de sesion y validacion de atributos de cookie
    const ingresoRes = await request(servidor)
      .post('/api/v1/autenticacion/ingreso')
      .set('x-secreto-proxy', claveProxy)
      .send({ correo, contrasena: claveInicial })
      .expect(200);

    const cookiesIniciales = ingresoRes.headers['set-cookie'] as unknown as string[];
    expect(cookiesIniciales?.[0]).toContain(`${NOMBRE_COOKIE_RENOVACION}=`);
    expect(cookiesIniciales?.[0]).toContain('HttpOnly');
    expect(cookiesIniciales?.[0]).toContain('SameSite=Strict');
    expect(cookiesIniciales?.[0]).toContain('Path=/api/v1/autenticacion');

    const cookie1 = cookiesIniciales[0]!.split(';')[0]!;
    const tokenAcceso = ingresoRes.body.tokenAcceso as string;
    const usuarioId = ingresoRes.body.usuario.id as string;

    // 4. Perfil permite cambiar moneda sin movimientos y bloquea correo
    await request(servidor)
      .patch('/api/v1/usuarios/yo')
      .set('x-secreto-proxy', claveProxy)
      .set('authorization', `Bearer ${tokenAcceso}`)
      .send({ correo: 'otro@example.com' })
      .expect(400);

    const perfilActualizado = await request(servidor)
      .patch('/api/v1/usuarios/yo')
      .set('x-secreto-proxy', claveProxy)
      .set('authorization', `Bearer ${tokenAcceso}`)
      .send({ monedaCodigo: 'USD' })
      .expect(200);
    expect(perfilActualizado.body.monedaCodigo).toBe('USD');
    expect(perfilActualizado.body.puedeCambiarMoneda).toBe(true);

    // 5. CSRF: renovacion sin Origin debe fallar
    await request(servidor)
      .post('/api/v1/autenticacion/renovacion')
      .set('x-secreto-proxy', claveProxy)
      .set('cookie', cookie1)
      .expect(403);

    // 6. Dos renovaciones concurrentes con la misma cookie: solo una debe triunfar
    const [r1, r2] = await Promise.all([
      request(servidor)
        .post('/api/v1/autenticacion/renovacion')
        .set('x-secreto-proxy', claveProxy)
        .set('origin', origenWeb)
        .set('cookie', cookie1),
      request(servidor)
        .post('/api/v1/autenticacion/renovacion')
        .set('x-secreto-proxy', claveProxy)
        .set('origin', origenWeb)
        .set('cookie', cookie1),
    ]);

    const estados = [r1.status, r2.status].sort();
    expect(estados).toEqual([200, 401]);

    // 7. Nuevo inicio de sesion + bloqueo de cambio de moneda con movimiento + permisos de rol fnanc_api
    await adminDb.query(
      `INSERT INTO movimientos (
        usuario_id, tipo, monto_centimos, efecto_saldo, efecto_disponible,
        fecha_operacion, clave_idempotencia, hash_solicitud
      ) VALUES ($1, 'INGRESO', 10000, 10000, 0, CURRENT_DATE, $2, $3)`,
      [usuarioId, randomUUID(), 'a'.repeat(64)],
    );

    const apiDb = new Client({ connectionString: urlApi });
    await apiDb.connect();
    try {
      await expect(
        apiDb.query(`UPDATE movimientos SET nota = 'alterada' WHERE usuario_id = $1`, [usuarioId]),
      ).rejects.toMatchObject({ code: '42501' });

      await expect(
        apiDb.query(`DELETE FROM movimientos WHERE usuario_id = $1`, [usuarioId]),
      ).rejects.toMatchObject({ code: '42501' });
    } finally {
      await apiDb.end();
    }

    await request(servidor)
      .patch('/api/v1/usuarios/yo')
      .set('x-secreto-proxy', claveProxy)
      .set('authorization', `Bearer ${tokenAcceso}`)
      .send({ monedaCodigo: 'BOB' })
      .expect(409);

    // 8. Validar que trigger rechaza REVERSO invalido y que recuperacion restablece contrasena
    await expect(
      adminDb.query(
        `INSERT INTO movimientos (
          usuario_id, tipo, monto_centimos, efecto_saldo, efecto_disponible,
          fecha_operacion, clave_idempotencia, hash_solicitud, reversa_de_id
        ) VALUES ($1, 'REVERSO', 10000, 10000, 0, CURRENT_DATE, $2, $3,
          (SELECT id FROM movimientos WHERE usuario_id = $1 LIMIT 1))`,
        [usuarioId, randomUUID(), 'b'.repeat(64)],
      ),
    ).rejects.toMatchObject({ code: '23514' });

    await request(servidor)
      .post('/api/v1/autenticacion/recuperacion')
      .set('x-secreto-proxy', claveProxy)
      .send({ correo, tokenTurnstile: 'turnstile-valido' })
      .expect(202);

    await request(servidor)
      .post('/api/v1/autenticacion/restablecimiento')
      .set('x-secreto-proxy', claveProxy)
      .send({ token: ultimoTokenRecuperacion, nuevaContrasena: claveNueva })
      .expect(200);

    await request(servidor)
      .post('/api/v1/autenticacion/ingreso')
      .set('x-secreto-proxy', claveProxy)
      .send({ correo, contrasena: claveNueva })
      .expect(200);
  });
});
