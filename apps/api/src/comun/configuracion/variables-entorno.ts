import { z } from 'zod';

export const CONFIGURACION_ENTORNO = Symbol('CONFIGURACION_ENTORNO');

const variablesBaseEsquema = z.object({
  ENTORNO: z.enum(['desarrollo', 'pruebas', 'produccion']).default('desarrollo'),
  PUERTO: z.coerce.number().int().min(1).max(65535).default(3000),
  URL_BASE_DATOS: z.string().min(1),
  SECRETO_ACCESO: z.string().min(32),
  CLAVE_API_CORREO: z.string().min(1),
  CORREO_REMITENTE: z.email().default('no-reply@fnanc.local'),
  NOMBRE_REMITENTE: z.string().min(1).max(60).default('FNANC'),
  CLAVE_SECRETA_TURNSTILE: z.string().min(1),
  SECRETO_PROXY: z.string().min(16),
  ORIGEN_WEB: z.url(),
  HOST_SMTP_LOCAL: z.string().min(1).optional(),
  PUERTO_SMTP_LOCAL: z.coerce.number().int().min(1).max(65535).default(1025),
});

export type VariablesEntorno = {
  ENTORNO: 'desarrollo' | 'pruebas' | 'produccion';
  PUERTO: number;
  URL_BASE_DATOS: string;
  SECRETO_ACCESO: string;
  CLAVE_API_CORREO: string;
  CORREO_REMITENTE: string;
  NOMBRE_REMITENTE: string;
  CLAVE_SECRETA_TURNSTILE: string;
  SECRETO_PROXY: string;
  ORIGEN_WEB: string;
  HOST_SMTP_LOCAL?: string;
  PUERTO_SMTP_LOCAL: number;
};

export function validarVariablesEntorno(origen: NodeJS.ProcessEnv = process.env): VariablesEntorno {
  const resultado = variablesBaseEsquema.safeParse(origen);
  if (!resultado.success) {
    const campos = resultado.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Variables de entorno invalidas o faltantes: ${campos}`);
  }

  const datos = resultado.data;

  return {
    ENTORNO: datos.ENTORNO,
    PUERTO: datos.PUERTO,
    URL_BASE_DATOS: datos.URL_BASE_DATOS,
    SECRETO_ACCESO: datos.SECRETO_ACCESO,
    CLAVE_API_CORREO: datos.CLAVE_API_CORREO,
    CORREO_REMITENTE: datos.CORREO_REMITENTE,
    NOMBRE_REMITENTE: datos.NOMBRE_REMITENTE,
    CLAVE_SECRETA_TURNSTILE: datos.CLAVE_SECRETA_TURNSTILE,
    SECRETO_PROXY: datos.SECRETO_PROXY,
    ORIGEN_WEB: datos.ORIGEN_WEB.replace(/\/$/, ''),
    HOST_SMTP_LOCAL: datos.HOST_SMTP_LOCAL,
    PUERTO_SMTP_LOCAL: datos.PUERTO_SMTP_LOCAL,
  };
}
