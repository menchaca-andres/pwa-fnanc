import { z } from 'zod';

export const codigoMonedaEsquema = z
  .string()
  .length(3)
  .regex(/^[A-Z]{3}$/);

export const monedaEsquema = z.object({
  codigo: codigoMonedaEsquema,
  nombre: z.string().min(1).max(40),
  simbolo: z.string().min(1).max(5),
  decimales: z.number().int().min(0).max(2),
});

export const respuestaMonedasEsquema = z.object({
  monedas: z.array(monedaEsquema),
});

export type CodigoMoneda = z.infer<typeof codigoMonedaEsquema>;
export type MonedaDto = z.infer<typeof monedaEsquema>;
export type RespuestaMonedas = z.infer<typeof respuestaMonedasEsquema>;
