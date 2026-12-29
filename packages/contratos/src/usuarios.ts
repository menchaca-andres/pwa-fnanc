import { z } from 'zod';
import { contrasenaEsquema, nombrePersonaEsquema } from './autenticacion';
import { codigoMonedaEsquema } from './monedas';

export const actualizarPerfilEsquema = z
  .object({
    nombres: nombrePersonaEsquema.optional(),
    apellidos: nombrePersonaEsquema.optional(),
    monedaCodigo: codigoMonedaEsquema.optional(),
  })
  .strict()
  .refine(
    (datos) =>
      datos.nombres !== undefined ||
      datos.apellidos !== undefined ||
      datos.monedaCodigo !== undefined,
    {
      message: 'Debe proporcionar al menos un campo para actualizar.',
    },
  );

export const cambiarContrasenaEsquema = z
  .object({
    contrasenaActual: z.string().min(1).max(128),
    nuevaContrasena: contrasenaEsquema,
  })
  .strict();

export type ActualizarPerfilEntrada = z.infer<typeof actualizarPerfilEsquema>;
export type CambiarContrasenaEntrada = z.infer<typeof cambiarContrasenaEsquema>;
