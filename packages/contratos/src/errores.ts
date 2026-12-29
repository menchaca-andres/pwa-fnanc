import { z } from 'zod';

export const codigoErrorNegocioEsquema = z.enum([
  'DISPONIBLE_INSUFICIENTE',
  'CATEGORIA_ARCHIVADA',
  'CATEGORIA_NO_DISPONIBLE',
  'REVERSO_INVALIDO',
  'CLAVE_IDEMPOTENCIA_CONFLICTO',
  'CREDENCIALES_INVALIDAS',
  'CORREO_NO_VERIFICADO',
  'TOKEN_INVALIDO',
  'INTENTOS_EXCEDIDOS',
  'TURNSTILE_INVALIDO',
  'ORIGEN_INVALIDO',
  'MONEDA_BLOQUEADA',
  'MONEDA_INVALIDA',
  'VALIDACION_INVALIDA',
  'SERVICIO_SATURADO',
  'NO_AUTORIZADO',
  'NO_ENCONTRADO',
  'ERROR_INTERNO',
]);

export type CodigoErrorNegocio = z.infer<typeof codigoErrorNegocioEsquema>;

export const errorApiEsquema = z.object({
  codigo: codigoErrorNegocioEsquema,
  mensaje: z.string().min(1),
});

export type ErrorApi = z.infer<typeof errorApiEsquema>;
