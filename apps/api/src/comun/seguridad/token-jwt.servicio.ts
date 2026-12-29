import { Inject, Injectable } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { CONFIGURACION_ENTORNO, type VariablesEntorno } from '../configuracion/variables-entorno';

export interface PayloadAcceso {
  usuarioId: string;
  familiaId: string;
}

const DURACION_TOKEN_ACCESO = '15m';

@Injectable()
export class TokenJwtServicio {
  private readonly secreto: string;

  constructor(@Inject(CONFIGURACION_ENTORNO) configuracion: VariablesEntorno) {
    this.secreto = configuracion.SECRETO_ACCESO;
  }

  emitirTokenAcceso(payload: PayloadAcceso): string {
    return jwt.sign({ sub: payload.usuarioId, familiaId: payload.familiaId }, this.secreto, {
      algorithm: 'HS256',
      expiresIn: DURACION_TOKEN_ACCESO,
    });
  }

  verificarTokenAcceso(token: string): PayloadAcceso | null {
    try {
      const decodificado = jwt.verify(token, this.secreto, {
        algorithms: ['HS256'],
      });

      if (
        typeof decodificado !== 'object' ||
        decodificado === null ||
        typeof decodificado.sub !== 'string' ||
        typeof decodificado.familiaId !== 'string'
      ) {
        return null;
      }

      return {
        usuarioId: decodificado.sub,
        familiaId: decodificado.familiaId,
      };
    } catch {
      return null;
    }
  }
}
