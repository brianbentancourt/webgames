/**
 * La API del panel de administración. El sitio está en internet, así que acá no se
 * contesta nada sin sesión. Hay un solo administrador y su clave viene del entorno: sin
 * `ADMIN_CLAVE` el panel no existe.
 */

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const LARGO_MIN = 12;
const DURA_MS = 12 * 60 * 60_000;
/** Fallos permitidos, entre todos, en cada ventana. Por dirección no sirve: se puede fingir otra. */
const FALLOS_MAX = 10;
const VENTANA_MS = 10 * 60_000;
const CUERPO_MAX = 1024;

const huella = (texto: string): Buffer => createHash('sha256').update(texto).digest();

function responder(res: ServerResponse, codigo: number, cuerpo: object, cookie?: string): void {
  res.writeHead(codigo, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    ...(cookie !== undefined ? { 'set-cookie': cookie } : {}),
  });
  res.end(JSON.stringify(cuerpo));
}

async function leerCuerpo(req: IncomingMessage): Promise<string | null> {
  let texto = '';
  for await (const trozo of req) {
    texto += String(trozo);
    if (texto.length > CUERPO_MAX) return null;
  }
  return texto;
}

export function crearAdmin(clave: string | undefined, datos: () => object, ahora: () => number = Date.now) {
  if (clave !== undefined && clave.length < LARGO_MIN) {
    console.error(`[admin] ADMIN_CLAVE tiene menos de ${LARGO_MIN} caracteres: el panel queda apagado`);
    clave = undefined;
  }
  const esperada = clave === undefined ? null : huella(clave);
  /** Huella de cada sesión abierta y cuándo vence. Se pierden al reiniciar: hay que entrar de nuevo. */
  const sesiones = new Map<string, number>();
  let fallos: number[] = [];

  const sesionDe = (req: IncomingMessage): string | null => {
    const ficha = /(?:^|;\s*)admin=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
    if (ficha === undefined) return null;
    const id = huella(ficha).toString('hex');
    const vence = sesiones.get(id);
    if (vence === undefined || vence <= ahora()) {
      sesiones.delete(id);
      return null;
    }
    return id;
  };

  const cookie = (req: IncomingMessage, valor: string, segundos: number): string =>
    `admin=${valor}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=${segundos}` +
    // Por la red de casa se entra con http, y ahí una cookie segura no se guarda.
    (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '');

  /** `true` si la dirección era del panel. */
  return async function atender(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const ruta = (req.url ?? '').split('?')[0]!;
    if (!ruta.startsWith('/api/admin/')) return false;
    const pedido = `${req.method} ${ruta.slice('/api/admin/'.length)}`;

    if (esperada === null) {
      responder(res, 404, { error: 'apagado' });
      return true;
    }

    if (pedido === 'POST entrar') {
      fallos = fallos.filter((t) => t > ahora() - VENTANA_MS);
      if (fallos.length >= FALLOS_MAX) {
        responder(res, 429, { error: 'demasiados_intentos' });
        return true;
      }
      // Un formulario de otra página no puede mandar JSON sin que el navegador pregunte antes.
      const crudo = req.headers['content-type']?.startsWith('application/json') ? await leerCuerpo(req) : null;
      let probada: unknown;
      try {
        probada = (JSON.parse(crudo ?? '') as { clave?: unknown } | null)?.clave;
      } catch {
        probada = undefined;
      }
      if (typeof probada !== 'string' || !timingSafeEqual(huella(probada), esperada)) {
        fallos.push(ahora());
        console.log('[admin] clave rechazada');
        responder(res, 401, { error: 'clave_incorrecta' });
        return true;
      }
      for (const [id, vence] of sesiones) if (vence <= ahora()) sesiones.delete(id);
      const ficha = randomBytes(32).toString('base64url');
      sesiones.set(huella(ficha).toString('hex'), ahora() + DURA_MS);
      console.log('[admin] entra');
      responder(res, 200, { ok: true }, cookie(req, ficha, DURA_MS / 1000));
      return true;
    }

    const sesion = sesionDe(req);
    if (sesion === null) {
      responder(res, 401, { error: 'sin_sesion' });
    } else if (pedido === 'GET datos') {
      responder(res, 200, datos());
    } else if (pedido === 'POST salir') {
      sesiones.delete(sesion);
      responder(res, 200, { ok: true }, cookie(req, '', 0));
    } else {
      responder(res, 404, { error: 'no_existe' });
    }
    return true;
  };
}
