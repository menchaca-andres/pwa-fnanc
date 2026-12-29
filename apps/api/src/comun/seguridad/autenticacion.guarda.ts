import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ErrorNegocioExcepcion } from '../errores/error-negocio.excepcion';
import { PayloadAcceso, TokenJwtServicio } from './token-jwt.servicio';

export interface SolicitudAutenticada extends Request {
  usuarioAutenticado?: PayloadAcceso;
}

@Injectable()
export class AutenticacionGuarda implements CanActivate {
  constructor(private readonly tokenJwtServicio: TokenJwtServicio) {}

  canActivate(contexto: ExecutionContext): boolean {
    const solicitud = contexto.switchToHttp().getRequest<SolicitudAutenticada>();
    const cabecera = solicitud.headers.authorization;

    if (!cabecera || !cabecera.startsWith('Bearer ')) {
      throw new ErrorNegocioExcepcion(
        'NO_AUTORIZADO',
        'Acceso no autorizado.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const token = cabecera.slice('Bearer '.length).trim();
    const payload = this.tokenJwtServicio.verificarTokenAcceso(token);

    if (!payload) {
      throw new ErrorNegocioExcepcion(
        'NO_AUTORIZADO',
        'Acceso no autorizado.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    solicitud.usuarioAutenticado = payload;
    return true;
  }
}
