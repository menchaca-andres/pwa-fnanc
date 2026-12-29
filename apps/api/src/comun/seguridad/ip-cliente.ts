import { isIP } from 'node:net';
import type { Request } from 'express';

export const CABECERA_IP_CLIENTE = 'x-ip-cliente';

export function extraerIpCliente(solicitud: Request): string | null {
  const cabecera = solicitud.headers[CABECERA_IP_CLIENTE];
  const candidata = (Array.isArray(cabecera) ? cabecera[0] : cabecera)?.trim();

  if (!candidata) {
    return null;
  }

  return isIP(candidata) === 0 ? null : candidata;
}
