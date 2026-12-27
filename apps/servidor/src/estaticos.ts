/**
 * Sirve los bundles de tv y control desde el mismo proceso que el WebSocket.
 *
 * No es por rendimiento: es para que todo viva en un solo origen. Un origen
 * significa un hostname, un túnel, un certificado y cero CORS — y significa que
 * el celular no puede quedar apuntando a un servidor distinto del que sirvió la
 * página, que es el bug de deploy más aburrido de diagnosticar que existe.
 *
 * En desarrollo esto no corre: cada cliente lo sirve su propio Vite.
 */

import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

/** Las fotos ya vienen comprimidas; el texto baja a un tercio. */
const COMPRIMIBLES = new Set(['.html', '.js', '.css', '.json', '.svg']);
const gzipear = promisify(gzip);
const brotli = promisify(brotliCompress);

/** Cada archivo se comprime una vez y queda en memoria: son pocos y chicos. */
const comprimidos = new Map<string, Promise<Buffer>>();

function comprimir(archivo: string, version: string, modo: 'br' | 'gzip'): Promise<Buffer> {
  const clave = `${modo}:${archivo}:${version}`;
  let hecho = comprimidos.get(clave);
  if (hecho === undefined) {
    hecho = readFile(archivo).then((crudo) =>
      modo === 'br' ? brotli(crudo, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }) : gzipear(crudo),
    );
    comprimidos.set(clave, hecho);
    hecho.catch(() => comprimidos.delete(clave));
  }
  return hecho;
}

export interface Montaje {
  /** Prefijo de URL, con barra final salvo la raíz: '/' o '/control/'. */
  prefijo: string;
  /** Carpeta `dist` del cliente. */
  raiz: string;
}

export function crearEstaticos(montajes: Montaje[]) {
  const ordenados = [...montajes].sort((a, b) => b.prefijo.length - a.prefijo.length);

  return async function servir(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false;

    const ruta = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
    const montaje = ordenados.find((m) => ruta === m.prefijo.slice(0, -1) || ruta.startsWith(m.prefijo));
    if (montaje === undefined) return false;

    const relativa = ruta.slice(montaje.prefijo.length) || 'index.html';
    const destino = resolve(montaje.raiz, relativa);

    // Un `..` en la URL no puede sacar el archivo de la carpeta del cliente.
    if (destino !== montaje.raiz && !destino.startsWith(montaje.raiz + sep)) {
      res.writeHead(403).end();
      return true;
    }

    let archivo = destino;
    let datos = await datosDe(archivo);
    if (datos === null) {
      archivo = join(montaje.raiz, 'index.html');
      datos = await datosDe(archivo);
    }
    if (datos === null) return false;

    const conHash = relativa.startsWith('assets/') && !archivo.endsWith('index.html');
    const version = `${datos.size.toString(36)}-${Math.round(datos.mtimeMs).toString(36)}`;
    const etag = `W/"${version}"`;
    const cabeceras: Record<string, string> = {
      'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream',
      // Con esto `no-cache` pregunta si cambió en vez de bajar todo de nuevo.
      etag,
      // Solo los assets de Vite llevan hash en el nombre. El índice y lo que sale
      // de `public/` (portadas, fondos) cambian sin cambiar de nombre.
      'cache-control': conHash ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    const comprimible = COMPRIMIBLES.has(extname(archivo));
    if (comprimible) cabeceras['vary'] = 'accept-encoding';

    if (req.headers['if-none-match']?.split(',').some((e) => e.trim() === etag)) {
      res.writeHead(304, cabeceras).end();
      return true;
    }

    const acepta = String(req.headers['accept-encoding'] ?? '');
    const modo = !comprimible ? null : /\bbr\b/.test(acepta) ? 'br' : /\bgzip\b/.test(acepta) ? 'gzip' : null;
    if (modo !== null) {
      const cuerpo = await comprimir(archivo, version, modo).catch(() => null);
      if (cuerpo !== null) {
        res.writeHead(200, { ...cabeceras, 'content-encoding': modo, 'content-length': cuerpo.length });
        res.end(req.method === 'HEAD' ? undefined : cuerpo);
        return true;
      }
    }

    res.writeHead(200, { ...cabeceras, 'content-length': datos.size });

    if (req.method === 'HEAD') {
      res.end();
      return true;
    }
    createReadStream(archivo).pipe(res);
    return true;
  };
}

async function datosDe(ruta: string): Promise<{ size: number; mtimeMs: number } | null> {
  try {
    const datos = await stat(ruta);
    return datos.isFile() ? datos : null;
  } catch {
    return null;
  }
}
