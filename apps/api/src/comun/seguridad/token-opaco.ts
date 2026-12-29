import { randomBytes, createHash } from 'node:crypto';

export function generarTokenOpaco(): string {
  return randomBytes(32).toString('base64url');
}

export function calcularHashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
