import { z } from 'zod';

export const respuestaSaludEsquema = z.object({
  ok: z.literal(true),
  servicio: z.literal('fnanc-api'),
  marcaTiempo: z.iso.datetime(),
});

export type RespuestaSalud = z.infer<typeof respuestaSaludEsquema>;
