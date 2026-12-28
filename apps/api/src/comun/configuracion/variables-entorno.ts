import { z } from 'zod';

const variablesBaseEsquema = z.object({
  ENTORNO: z.enum(['desarrollo', 'pruebas', 'produccion']).default('desarrollo'),
  PUERTO: z.coerce.number().int().min(1).max(65535).default(3000),
  URL_BASE_DATOS: z.string().min(1).optional(),
  SECRETO_ACCESO: z.string().min(32).optional(),
  CLAVE_API_CORREO: z.string().min(1).optional(),
  CLAVE_SECRETA_TURNSTILE: z.string().min(1).optional(),
  SECRETO_PROXY: z.string().min(16).optional(),
  ORIGEN_WEB: z.string().url().default('http://localhost:4200'),
});

export type VariablesEntorno = {
  ENTORNO: 'desarrollo' | 'pruebas' | 'produccion';
  PUERTO: number;
  URL_BASE_DATOS: string;
  SECRETO_ACCESO: string;
  CLAVE_API_CORREO: string;
  CLAVE_SECRETA_TURNSTILE: string;
  SECRETO_PROXY: string;
  ORIGEN_WEB: string;
};

export function validarVariablesEntorno(origen: NodeJS.ProcessEnv = process.env): VariablesEntorno {
  const resultado = variablesBaseEsquema.safeParse(origen);
  if (!resultado.success) {
    throw new Error(`Variables de entorno invalidas: ${resultado.error.message}`);
  }

  const datos = resultado.data;

  if (datos.ENTORNO === 'produccion') {
    const faltantes: string[] = [];
    if (!datos.URL_BASE_DATOS) faltantes.push('URL_BASE_DATOS');
    if (!datos.SECRETO_ACCESO) faltantes.push('SECRETO_ACCESO');
    if (!datos.CLAVE_API_CORREO) faltantes.push('CLAVE_API_CORREO');
    if (!datos.CLAVE_SECRETA_TURNSTILE) faltantes.push('CLAVE_SECRETA_TURNSTILE');
    if (!datos.SECRETO_PROXY) faltantes.push('SECRETO_PROXY');

    if (faltantes.length > 0) {
      throw new Error(
        `Faltan variables de entorno obligatorias en produccion: ${faltantes.join(', ')}`,
      );
    }
  }

  return {
    ENTORNO: datos.ENTORNO,
    PUERTO: datos.PUERTO,
    URL_BASE_DATOS:
      datos.URL_BASE_DATOS ??
      'postgresql://fnanc_api:fnanc_api_local@localhost:5432/fnanc?schema=public',
    SECRETO_ACCESO: datos.SECRETO_ACCESO ?? 'secreto-desarrollo-solo-local-min-32-chars',
    CLAVE_API_CORREO: datos.CLAVE_API_CORREO ?? 'clave-correo-local',
    CLAVE_SECRETA_TURNSTILE: datos.CLAVE_SECRETA_TURNSTILE ?? 'clave-turnstile-local',
    SECRETO_PROXY: datos.SECRETO_PROXY ?? 'secreto-proxy-local-cambiar',
    ORIGEN_WEB: datos.ORIGEN_WEB,
  };
}
