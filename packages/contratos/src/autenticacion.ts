import { z } from 'zod';
import { codigoMonedaEsquema } from './monedas';

export const correoEsquema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const contrasenaEsquema = z.string().min(10).max(128);
export const tokenTurnstileEsquema = z.string().trim().min(1).max(2048);
export const nombrePersonaEsquema = z.string().trim().min(1).max(80);
export const tokenOpacoEsquema = z.string().trim().min(20).max(256);

export const registrarUsuarioEsquema = z
  .object({
    nombres: nombrePersonaEsquema,
    apellidos: nombrePersonaEsquema,
    correo: correoEsquema,
    contrasena: contrasenaEsquema,
    monedaCodigo: codigoMonedaEsquema,
    tokenTurnstile: tokenTurnstileEsquema,
  })
  .strict();

export const verificarCorreoEsquema = z
  .object({
    token: tokenOpacoEsquema,
    contrasena: contrasenaEsquema,
  })
  .strict();

export const reenviarVerificacionEsquema = z
  .object({
    correo: correoEsquema,
    tokenTurnstile: tokenTurnstileEsquema,
  })
  .strict();

export const iniciarSesionEsquema = z
  .object({
    correo: correoEsquema,
    contrasena: z.string().min(1).max(128),
  })
  .strict();

export const solicitarRecuperacionEsquema = z
  .object({
    correo: correoEsquema,
    tokenTurnstile: tokenTurnstileEsquema,
  })
  .strict();

export const restablecerContrasenaEsquema = z
  .object({
    token: tokenOpacoEsquema,
    nuevaContrasena: contrasenaEsquema,
  })
  .strict();

export const perfilUsuarioEsquema = z.object({
  id: z.uuid(),
  nombres: z.string().min(1).max(80),
  apellidos: z.string().min(1).max(80),
  correo: z.email().max(254),
  monedaCodigo: codigoMonedaEsquema,
  puedeCambiarMoneda: z.boolean(),
  creadoEn: z.iso.datetime(),
});

export const respuestaSesionEsquema = z.object({
  tokenAcceso: z.string().min(1),
  usuario: perfilUsuarioEsquema,
});

export const respuestaMensajeEsquema = z.object({
  mensaje: z.string().min(1),
});

export type RegistrarUsuarioEntrada = z.infer<typeof registrarUsuarioEsquema>;
export type VerificarCorreoEntrada = z.infer<typeof verificarCorreoEsquema>;
export type ReenviarVerificacionEntrada = z.infer<typeof reenviarVerificacionEsquema>;
export type IniciarSesionEntrada = z.infer<typeof iniciarSesionEsquema>;
export type SolicitarRecuperacionEntrada = z.infer<typeof solicitarRecuperacionEsquema>;
export type RestablecerContrasenaEntrada = z.infer<typeof restablecerContrasenaEsquema>;
export type PerfilUsuario = z.infer<typeof perfilUsuarioEsquema>;
export type RespuestaSesion = z.infer<typeof respuestaSesionEsquema>;
export type RespuestaMensaje = z.infer<typeof respuestaMensajeEsquema>;
