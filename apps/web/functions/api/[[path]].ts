interface VariablesProxy {
  API_ORIGIN: string;
  SECRETO_PROXY: string;
}

interface ContextoFuncion {
  request: Request;
  env: VariablesProxy;
  params: {
    path?: string | string[];
  };
}

const TIEMPO_LIMITE_MS = 55_000;

export async function onRequest(contexto: ContextoFuncion): Promise<Response> {
  const { request, env, params } = contexto;
  const origenApi = env.API_ORIGIN?.replace(/\/$/, '');

  if (!origenApi || !env.SECRETO_PROXY) {
    return new Response(
      JSON.stringify({
        codigo: 'ERROR_INTERNO',
        mensaje: 'Configuracion del proxy incompleta.',
      }),
      {
        status: 500,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      },
    );
  }

  const segmentos = Array.isArray(params.path) ? params.path.join('/') : (params.path ?? '');
  const urlEntrada = new URL(request.url);
  const urlDestino = `${origenApi}/api/${segmentos}${urlEntrada.search}`;

  const cabeceras = new Headers(request.headers);
  cabeceras.delete('host');
  cabeceras.set('x-secreto-proxy', env.SECRETO_PROXY);

  const ipCliente = request.headers.get('CF-Connecting-IP');
  if (ipCliente) {
    cabeceras.set('x-ip-cliente', ipCliente);
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIEMPO_LIMITE_MS);

  try {
    const tieneCuerpo = request.method !== 'GET' && request.method !== 'HEAD';
    const respuestaOrigen = await fetch(urlDestino, {
      method: request.method,
      headers: cabeceras,
      body: tieneCuerpo ? request.body : undefined,
      redirect: 'manual',
      signal: controlador.signal,
    });

    const cabecerasRespuesta = new Headers(respuestaOrigen.headers);
    return new Response(respuestaOrigen.body, {
      status: respuestaOrigen.status,
      statusText: respuestaOrigen.statusText,
      headers: cabecerasRespuesta,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return new Response(
        JSON.stringify({
          codigo: 'ERROR_INTERNO',
          mensaje: 'La API esta tardando en iniciar. Intenta nuevamente en unos segundos.',
        }),
        {
          status: 504,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        },
      );
    }

    return new Response(
      JSON.stringify({
        codigo: 'ERROR_INTERNO',
        mensaje: 'No fue posible comunicarse con la API.',
      }),
      {
        status: 502,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      },
    );
  } finally {
    clearTimeout(temporizador);
  }
}
