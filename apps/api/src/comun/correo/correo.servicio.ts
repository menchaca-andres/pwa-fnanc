import { Inject, Injectable, Logger } from '@nestjs/common';
import { createConnection } from 'node:net';
import { CONFIGURACION_ENTORNO, type VariablesEntorno } from '../configuracion/variables-entorno';

export const SERVICIO_CORREO = Symbol('SERVICIO_CORREO');

export interface DatosCorreoToken {
  correo: string;
  nombres: string;
  token: string;
}

export interface ServicioCorreo {
  enviarVerificacion(datos: DatosCorreoToken): Promise<void>;
  enviarRecuperacion(datos: DatosCorreoToken): Promise<void>;
}

const URL_BREVO_SMTP = 'https://api.brevo.com/v3/smtp/email';
const TIEMPO_LIMITE_BREVO_MS = 8_000;

@Injectable()
export class BrevoCorreoServicio implements ServicioCorreo {
  private readonly registro = new Logger(BrevoCorreoServicio.name);

  constructor(
    @Inject(CONFIGURACION_ENTORNO)
    private readonly configuracion: VariablesEntorno,
  ) {}

  async enviarVerificacion(datos: DatosCorreoToken): Promise<void> {
    const enlace = `${this.configuracion.ORIGEN_WEB}/verificar-correo?token=${encodeURIComponent(datos.token)}`;
    const asunto = 'Verifica tu correo en FNANC';
    const html = `<p>Hola ${escaparHtml(datos.nombres)},</p><p>Para activar tu cuenta, abre este enlace e ingresa la contraseña que elegiste al registrarte:</p><p><a href="${enlace}">Verificar correo</a></p><p>Si no creaste esta cuenta, puedes ignorar este mensaje.</p>`;

    await this.despachar(datos.correo, datos.nombres, asunto, html, 'verificacion');
  }

  async enviarRecuperacion(datos: DatosCorreoToken): Promise<void> {
    const enlace = `${this.configuracion.ORIGEN_WEB}/restablecer-contrasena?token=${encodeURIComponent(datos.token)}`;
    const asunto = 'Restablece tu contraseña en FNANC';
    const html = `<p>Hola ${escaparHtml(datos.nombres)},</p><p>Recibimos una solicitud para restablecer tu contraseña. Abre este enlace para continuar:</p><p><a href="${enlace}">Restablecer contraseña</a></p><p>Si no solicitaste este cambio, puedes ignorar este mensaje.</p>`;

    await this.despachar(datos.correo, datos.nombres, asunto, html, 'recuperacion');
  }

  private async despachar(
    destinatario: string,
    nombres: string,
    asunto: string,
    htmlContent: string,
    tipo: 'verificacion' | 'recuperacion',
  ): Promise<void> {
    const {
      ENTORNO,
      CORREO_REMITENTE,
      NOMBRE_REMITENTE,
      HOST_SMTP_LOCAL,
      PUERTO_SMTP_LOCAL,
      CLAVE_API_CORREO,
    } = this.configuracion;

    if (HOST_SMTP_LOCAL && (ENTORNO === 'desarrollo' || ENTORNO === 'pruebas')) {
      await enviarSmtpSimple(
        HOST_SMTP_LOCAL,
        PUERTO_SMTP_LOCAL,
        CORREO_REMITENTE,
        NOMBRE_REMITENTE,
        destinatario,
        asunto,
        htmlContent,
      );
      return;
    }

    if ((ENTORNO === 'desarrollo' || ENTORNO === 'pruebas') && CLAVE_API_CORREO === 'modo-local') {
      this.registro.log(JSON.stringify({ evento: 'correo_simulado', tipo }));
      return;
    }

    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), TIEMPO_LIMITE_BREVO_MS);

    try {
      const respuesta = await fetch(URL_BREVO_SMTP, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'api-key': CLAVE_API_CORREO,
        },
        body: JSON.stringify({
          sender: { name: NOMBRE_REMITENTE, email: CORREO_REMITENTE },
          to: [{ email: destinatario, name: nombres }],
          subject: asunto,
          htmlContent,
        }),
        signal: controlador.signal,
      });

      if (!respuesta.ok) {
        this.registro.error(
          JSON.stringify({ evento: 'error_envio_correo', tipo, estado: respuesta.status }),
        );
      }
    } catch {
      this.registro.error(JSON.stringify({ evento: 'error_red_correo', tipo }));
    } finally {
      clearTimeout(temporizador);
    }
  }
}

function escaparHtml(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function enviarSmtpSimple(
  host: string,
  puerto: number,
  remitente: string,
  nombreRemitente: string,
  destinatario: string,
  asunto: string,
  html: string,
): Promise<void> {
  const comandos = [
    'EHLO fnanc.local',
    `MAIL FROM:<${remitente}>`,
    `RCPT TO:<${destinatario}>`,
    'DATA',
    [
      `From: ${nombreRemitente} <${remitente}>`,
      `To: <${destinatario}>`,
      `Subject: ${asunto}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=utf-8',
      '',
      html,
      '.',
    ].join('\r\n'),
    'QUIT',
  ];

  return new Promise((resolve, reject) => {
    const socket = createConnection({ host, port: puerto });
    let indice = 0;

    socket.setTimeout(5_000);
    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error('Tiempo de espera agotado al conectar con SMTP local.'));
    });
    socket.on('error', reject);
    socket.on('data', () => {
      const comando = comandos[indice];
      if (comando === undefined) {
        socket.end();
        resolve();
        return;
      }
      indice += 1;
      socket.write(`${comando}\r\n`);
    });
  });
}
