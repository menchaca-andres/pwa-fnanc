export const DURACION_TOKEN_VERIFICACION_MS = 24 * 60 * 60 * 1000;
export const DURACION_TOKEN_RECUPERACION_MS = 60 * 60 * 1000;
export const DURACION_SESION_MS = 30 * 24 * 60 * 60 * 1000;
export const ENFRIAMIENTO_CORREO_MS = 60 * 1000;
export const MAX_INTENTOS_VERIFICACION = 5;
export const MAX_INTENTOS_INGRESO = 5;
export const VENTANA_BLOQUEO_INGRESO_MS = 15 * 60 * 1000;

export const ACCIONES_AUDITORIA = {
  REGISTRO: 'REGISTRO',
  CORREO_VERIFICADO: 'CORREO_VERIFICADO',
  VERIFICACION_CONTRASENA_FALLIDA: 'VERIFICACION_CONTRASENA_FALLIDA',
  INGRESO_EXITOSO: 'INGRESO_EXITOSO',
  INGRESO_FALLIDO: 'INGRESO_FALLIDO',
  SESION_RENOVADA: 'SESION_RENOVADA',
  SESION_REUTILIZADA: 'SESION_REUTILIZADA',
  SALIDA: 'SALIDA',
  RECUPERACION_SOLICITADA: 'RECUPERACION_SOLICITADA',
  CONTRASENA_RESTABLECIDA: 'CONTRASENA_RESTABLECIDA',
  CONTRASENA_CAMBIADA: 'CONTRASENA_CAMBIADA',
} as const;

export const MENSAJE_GENERICO_REGISTRO =
  'Si los datos son validos, recibiras un correo para continuar con la verificacion.';
export const MENSAJE_GENERICO_REENVIO =
  'Si el correo corresponde a una cuenta pendiente de verificacion, recibiras un enlace en breve.';
export const MENSAJE_GENERICO_RECUPERACION =
  'Si el correo esta registrado, recibiras un enlace para restablecer tu contraseña.';

export const NOMBRE_COOKIE_RENOVACION = 'fnanc_renovacion';
export const RUTA_COOKIE_RENOVACION = '/api/v1/autenticacion';
