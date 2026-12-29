import { describe, expect, it } from 'vitest';
import {
  actualizarPerfilEsquema,
  cambiarContrasenaEsquema,
  registrarUsuarioEsquema,
  verificarCorreoEsquema,
} from './index';

describe('contratos de autenticacion y usuarios', () => {
  it('normaliza el correo a minusculas y recorta espacios al registrar', () => {
    const resultado = registrarUsuarioEsquema.safeParse({
      nombres: ' Ana ',
      apellidos: ' Perez ',
      correo: '  ANA@EXAMPLE.COM ',
      contrasena: 'una-contrasena-segura',
      monedaCodigo: 'PEN',
      tokenTurnstile: 'token-turnstile-valido',
    });

    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data.correo).toBe('ana@example.com');
      expect(resultado.data.nombres).toBe('Ana');
      expect(resultado.data.apellidos).toBe('Perez');
    }
  });

  it('rechaza contrasenas cortas y campos extra en registro', () => {
    const resultado = registrarUsuarioEsquema.safeParse({
      nombres: 'Ana',
      apellidos: 'Perez',
      correo: 'ana@example.com',
      contrasena: 'corta',
      monedaCodigo: 'PEN',
      tokenTurnstile: 'token-turnstile-valido',
      rol: 'ADMIN',
    });

    expect(resultado.success).toBe(false);
  });

  it('rechaza actualizar correo o enviar objeto vacio en perfil', () => {
    expect(actualizarPerfilEsquema.safeParse({}).success).toBe(false);
    expect(actualizarPerfilEsquema.safeParse({ correo: 'nuevo@example.com' }).success).toBe(false);
    expect(actualizarPerfilEsquema.safeParse({ monedaCodigo: 'USD' }).success).toBe(true);
  });

  it('valida verificar correo y cambiar contrasena', () => {
    expect(
      verificarCorreoEsquema.safeParse({
        token: 'a'.repeat(32),
        contrasena: 'una-contrasena-segura',
      }).success,
    ).toBe(true);
    expect(
      cambiarContrasenaEsquema.safeParse({
        contrasenaActual: 'actual-123456',
        nuevaContrasena: 'nueva-contrasena-segura',
      }).success,
    ).toBe(true);
  });
});
