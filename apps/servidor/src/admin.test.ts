import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { crearAdmin } from './admin.js';

const CLAVE = 'una-clave-de-prueba';
let servidor: Server;
let reloj = 1_000_000;

async function abrir(clave: string | undefined): Promise<string> {
  const admin = crearAdmin(clave, () => ({ secreto: 42 }), () => reloj);
  servidor = createServer((req, res) => void admin(req, res).then((si) => si || res.writeHead(204).end()));
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  return `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/admin`;
}
const entrar = (base: string, clave: unknown, tipo = 'application/json') =>
  fetch(`${base}/entrar`, { method: 'POST', headers: { 'content-type': tipo }, body: JSON.stringify({ clave }) });
const galleta = (r: Response) => r.headers.get('set-cookie')!.split(';')[0]!;

afterEach(() => servidor.close());

describe('panel de administración', () => {
  it('sin clave configurada, o con una corta, no existe', async () => {
    for (const clave of [undefined, 'corta']) {
      const base = await abrir(clave);
      expect((await entrar(base, clave ?? '')).status).toBe(404);
      expect((await fetch(`${base}/datos`)).status).toBe(404);
      servidor.close();
    }
    await abrir(CLAVE);
  });

  it('no da nada sin sesión ni con una inventada', async () => {
    const base = await abrir(CLAVE);
    for (const cookie of ['', 'admin=inventada']) {
      const r = await fetch(`${base}/datos`, { headers: { cookie } });
      expect(r.status).toBe(401);
      expect(await r.text()).not.toContain('42');
    }
  });

  it('con la clave entra, y al salir la sesión deja de servir', async () => {
    const base = await abrir(CLAVE);
    const r = await entrar(base, CLAVE);
    expect(r.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Strict/);
    const cookie = galleta(r);
    expect(await (await fetch(`${base}/datos`, { headers: { cookie } })).json()).toEqual({ secreto: 42 });
    await fetch(`${base}/salir`, { method: 'POST', headers: { cookie } });
    expect((await fetch(`${base}/datos`, { headers: { cookie } })).status).toBe(401);
  });

  it('la sesión vence', async () => {
    const base = await abrir(CLAVE);
    const cookie = galleta(await entrar(base, CLAVE));
    reloj += 12 * 60 * 60_000 + 1;
    expect((await fetch(`${base}/datos`, { headers: { cookie } })).status).toBe(401);
  });

  it('rechaza cualquier otra cosa como clave', async () => {
    const base = await abrir(CLAVE);
    for (const c of ['', 'otra-clave-cualquiera', null, 7, ['x']]) expect((await entrar(base, c)).status).toBe(401);
    expect((await entrar(base, CLAVE, 'text/plain')).status).toBe(401);
    expect((await entrar(base, 'x'.repeat(5000))).status).toBe(401);
  });

  it('después de muchos fallos frena hasta a la clave buena, y se destraba solo', async () => {
    const base = await abrir(CLAVE);
    for (let i = 0; i < 10; i++) await entrar(base, 'mala');
    expect((await entrar(base, CLAVE)).status).toBe(429);
    reloj += 10 * 60_000 + 1;
    expect((await entrar(base, CLAVE)).status).toBe(200);
  });
});
