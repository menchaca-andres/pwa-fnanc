import { Inject, Injectable } from '@nestjs/common';
import { CONFIGURACION_ENTORNO, type VariablesEntorno } from '../configuracion/variables-entorno';

export const VERIFICADOR_TURNSTILE = Symbol('VERIFICADOR_TURNSTILE');

export interface VerificadorTurnstile {
  verificar(token: string, ip: string | null): Promise<boolean>;
}

const URL_TURNSTILE_VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIEMPO_LIMITE_MS = 5_000;

@Injectable()
export class CloudflareTurnstileServicio implements VerificadorTurnstile {
  constructor(
    @Inject(CONFIGURACION_ENTORNO)
    private readonly configuracion: VariablesEntorno,
  ) {}

  async verificar(token: string, ip: string | null): Promise<boolean> {
    if (
      (this.configuracion.ENTORNO === 'desarrollo' || this.configuracion.ENTORNO === 'pruebas') &&
      this.configuracion.CLAVE_SECRETA_TURNSTILE === 'modo-local'
    ) {
      return token.trim().length > 0;
    }

    if (!this.configuracion.CLAVE_SECRETA_TURNSTILE || !token.trim()) {
      return false;
    }

    const parametros = new URLSearchParams();
    parametros.set('secret', this.configuracion.CLAVE_SECRETA_TURNSTILE);
    parametros.set('response', token);
    if (ip) {
      parametros.set('remoteip', ip);
    }

    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), TIEMPO_LIMITE_MS);

    try {
      const respuesta = await fetch(URL_TURNSTILE_VERIFY, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: parametros.toString(),
        signal: controlador.signal,
      });

      if (!respuesta.ok) {
        return false;
      }

      const cuerpo = (await respuesta.json()) as { success?: boolean };
      return cuerpo.success === true;
    } catch {
      return false;
    } finally {
      clearTimeout(temporizador);
    }
  }
}
