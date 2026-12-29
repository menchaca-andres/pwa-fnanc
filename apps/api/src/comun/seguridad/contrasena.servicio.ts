import { HttpStatus, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { ErrorNegocioExcepcion } from '../errores/error-negocio.excepcion';

const PARAMETROS_ARGON2 = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export const MAX_CONCURRENCIA_ARGON2 = 2;
export const MAX_COLA_ARGON2 = 6;

@Injectable()
export class ContrasenaServicio {
  private activas = 0;
  private readonly cola: Array<() => void> = [];
  private hashDummyPromesa: Promise<string> | null = null;

  constructor(
    private readonly maxConcurrencia: number = MAX_CONCURRENCIA_ARGON2,
    private readonly maxCola: number = MAX_COLA_ARGON2,
  ) {}

  async generarHash(contrasena: string): Promise<string> {
    return this.ejecutarConSemaforo(() => argon2.hash(contrasena, PARAMETROS_ARGON2));
  }

  async verificarHash(hash: string, contrasena: string): Promise<boolean> {
    return this.ejecutarConSemaforo(() => argon2.verify(hash, contrasena));
  }

  async verificarDummy(contrasena: string): Promise<void> {
    if (!this.hashDummyPromesa) {
      this.hashDummyPromesa = this.generarHash('valor-dummy-fnanc-no-utilizable');
    }
    const hashDummy = await this.hashDummyPromesa;
    await this.verificarHash(hashDummy, contrasena).catch(() => undefined);
  }

  private async ejecutarConSemaforo<T>(operacion: () => Promise<T>): Promise<T> {
    if (this.activas >= this.maxConcurrencia) {
      if (this.cola.length >= this.maxCola) {
        throw new ErrorNegocioExcepcion(
          'SERVICIO_SATURADO',
          'El servicio esta ocupado. Intenta nuevamente en unos segundos.',
          HttpStatus.SERVICE_UNAVAILABLE,
        );
      }

      await new Promise<void>((resolve) => {
        this.cola.push(resolve);
      });
    }

    this.activas += 1;
    try {
      return await operacion();
    } finally {
      this.activas -= 1;
      const siguiente = this.cola.shift();
      if (siguiente) {
        siguiente();
      }
    }
  }
}
