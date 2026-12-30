/** La partida en la tele: dibuja el presente. Con el último cuadro sigue la misma cuenta que el servidor. */

import {
  ALTO_REJA, PULSOS, PULSO_MS, REGLAS, PARRILLA, TANQUES, TIEMPOS, VISTA, VUELTAS, avanzar, cara, chapaFirme, cuerpoDe, escenaDe, macetaEn, movilEn, palomaEn, pulsos, vaporEn, vueloEn,
  type Aviso, type Cuadro, type Cuentas, type Escena, type Mesa, type VistaTV,
} from '@asado/core';
import { H, U, W, deGusto, maceta, paloma, pintarCielo, pintarSuelo, py, retratar, tanques, type Retrato } from './dibujos.js';
import { Fuego } from './fuego.js';
import { ALTO, ANCHO, PIES, macaco } from './macaco.js';
import { T, caja, letrero, lienzo, trazo } from './pincel.js';

/** Si la red se traba, hasta acá se sigue solo. */
const ADIVINA_MAX = 7;
const CORREGIR_MS = 50;
const REGLAS_VUELVE = pulsos(REGLAS.paloma.vuelveMs);

const HTML = `<div class="marco"><canvas data-de="fondo"></canvas><div data-de="suelo"></div><canvas data-de="gente"></canvas>
<div data-de="arriba"><div data-de="fuego" class="pan"><canvas data-de="llama"></canvas><i></i><span data-de="seg"></span></div><div data-de="emp" class="pan">🥟<i><b></b></i><span data-de="cuantas"></span></div></div>
<div data-de="cartel"></div>
<div data-de="final"><h1 data-de="titulo"></h1><div data-de="est"></div><h2 data-de="detalle"></h2><div data-de="premios"></div><p data-de="voto"></p></div></div>`;

type Lugares = Map<number, { x: number; y: number }>;

export interface Pantalla {
  recibir(vista: VistaTV): void;
  cerrar(): void;
}

/** Va sin React: esto se repinta 60 veces por segundo. */
export function montar(raiz: HTMLElement): Pantalla {
  raiz.innerHTML = HTML;
  const marco = raiz.firstElementChild as HTMLElement;
  const partes = new Map([...raiz.querySelectorAll<HTMLElement>('[data-de]')].map((e) => [e.dataset['de']!, e]));
  const el = <E extends HTMLElement>(cual: string) => partes.get(cual) as E;
  const g = lienzo(el('gente'), W, H);
  const llama = lienzo(el('llama'), 60, 76);
  const fuego = new Fuego();
  const cuerpos = new Map<number, Retrato>();

  let mesa: Mesa | null = null;
  let cuadro: Cuadro | null = null;
  let cuentas: Cuentas = { quedan: [], guardadas: 0, tanque: -1 };
  let demoras: number[] = [];
  let demora = 0;
  /** Lo que falta corregir de cada uno, que se achica solo. La cámara es el -1. */
  const errores = new Map<number, { x: number; y: number; pasada: number }>();
  let empezo = 0;
  let novedad: { texto: string; hasta: number } | null = null;

  /** El pulso que se está dibujando: por ahí andan las palomas y los andamios. */
  let tickVisto = 0;

  /** Dónde está cada uno `hace` pulsos (con coma) después de ese cuadro. */
  function adelantar(c: Cuadro, hace: number): Lugares {
    const cs = c.j.map(cuerpoDe);
    const e = escenaDe(mesa!.escena, c);
    const quieto = mesa!.fase === 'gano' || mesa!.fase === 'perdio';
    const entero = Math.floor(hace);
    if (!quieto) for (let i = 0; i < entero; i++) avanzar(cs, e);
    const antes = cs.map(({ x, y }) => ({ x, y }));
    if (!quieto) avanzar(cs, e);
    const f = hace - entero;
    tickVisto = quieto ? c.tick : c.tick + hace;
    const lugares: Lugares = new Map(cs.map((b, i) => [b.n, { x: antes[i]!.x + (b.x - antes[i]!.x) * f, y: antes[i]!.y + (b.y - antes[i]!.y) * f }]));
    lugares.set(-1, { x: c.cam + (quieto ? 0 : (c.v * hace) / PULSOS), y: 0 });
    return lugares;
  }
  const hace = (k: number, ahora: number) => Math.max(0, Math.min(ADIVINA_MAX, (ahora - demora) / PULSO_MS - k));

  function llego(nuevo: Cuadro, ahora: number): void {
    if (mesa === null) return;
    const d = ahora - nuevo.k * PULSO_MS;
    if (demoras.length === 0 || Math.abs(d - Math.min(...demoras)) > 400) {
      demoras = [];
      demora = d;
    }
    demoras.push(d);
    if (demoras.length > 60) demoras.shift();
    const antes = cuadro === null ? null : adelantar(cuadro, hace(cuadro.k, ahora));
    const despues = adelantar(nuevo, hace(nuevo.k, ahora));
    for (const [n, b] of despues) {
      const pasada = nuevo.j.find((l) => l[0] === n)?.[10] ?? 0;
      const e = errores.get(n);
      const a = antes?.get(n);
      if (!e || !a || e.pasada !== pasada || Math.abs(a.x - b.x) > 3) errores.set(n, { x: 0, y: 0, pasada });
      else {
        e.x += a.x - b.x;
        e.y += a.y - b.y;
      }
    }
    cuadro = nuevo;
  }

  let tramoVisto = -1;
  /** Los tramos que no se ven no ocupan memoria de video. */
  function mostrarTramos(cam: number): void {
    const n = Math.floor(cam / VISTA.ancho);
    if (n === tramoVisto) return;
    tramoVisto = n;
    [...el('suelo').children].forEach((c, i) => ((c as HTMLElement).style.display = Math.abs(i - n) <= 1 ? '' : 'none'));
  }

  /** Cuánto está subida la reja, de 0 a 1. */
  let subida = 0;

  /** Lo que se mueve o se rompe, siempre en el mismo pulso que la gente. */
  function obstaculos(e: Escena, px: (x: number) => number, seVe: (x: number) => boolean, ahora: number): void {
    g.strokeStyle = T;
    for (const m of e.moviles) {
      const t = movilEn(m, tickVisto);
      if (!seVe(t.desde) && !seVe(t.hasta)) continue;
      const [x, y, w] = [px(t.desde), py(t.techo), (t.hasta - t.desde) * U];
      g.lineWidth = 5;
      trazo(g, [x + 14, 0, x + 14, y]);
      trazo(g, [x + w - 14, 0, x + w - 14, y]);
      g.lineWidth = 6;
      g.fillStyle = '#ffcb3d';
      g.fillRect(x, y, w, 30);
      g.strokeRect(x, y, w, 30);
      g.fillStyle = T;
      for (let i = 14; i + 20 < w; i += 44) g.fillRect(x + i, y + 4, 20, 22);
    }
    e.chapas.forEach((t, i) => {
      if (!seVe(t.desde)) return;
      const pisada = e.pisadas[i]!;
      const hace = pisada < 0 ? 0 : tickVisto - pisada;
      const firme = chapaFirme(pisada, tickVisto);
      const cae = firme ? 0 : hace * hace * 0.12;
      if (cae > H) return;
      const tiembla = pisada >= 0 && firme ? Math.sin(ahora / 12) * 4 : 0;
      const [x, y, w] = [px(t.desde) + tiembla, py(t.techo) + cae, (t.hasta - t.desde) * U];
      g.lineWidth = 5;
      g.fillStyle = pisada >= 0 ? '#ff8a5c' : '#b8c0d8';
      g.fillRect(x, y, w, 24);
      g.strokeRect(x, y, w, 24);
      g.lineWidth = 3;
      for (let a = 16; a < w; a += 18) trazo(g, [x + a, y + 4, x + a, y + 20]);
    });
    for (const m of e.muros) {
      const pared = e.terrazas[m.terraza]!;
      const piso = e.terrazas[m.terraza - 1]!.techo;
      if (m.soga && seVe(pared.desde)) {
        const x = px(pared.desde) - 12;
        for (const [ancho, color] of [[13, T], [6, '#ffcb3d']] as const) {
          g.lineWidth = ancho;
          g.strokeStyle = color;
          trazo(g, [x, py(pared.techo), x, py(piso + 0.2)]);
        }
        g.strokeStyle = T;
      }
      if (m.cajon.alto === 0 || !seVe(m.cajon.x)) continue;
      g.lineWidth = 6;
      for (let i = 0; i < m.cajon.alto; i++) {
        const [x, y] = [px(m.cajon.x - 0.5), py(piso + i + 1)];
        g.fillStyle = '#b9855a';
        g.fillRect(x, y, U, U);
        g.strokeRect(x, y, U, U);
        trazo(g, [x, y, x + U, y + U]);
      }
    }
    const { reja } = e;
    if (reja !== null) {
      const abierta = reja.queda > 0;
      subida += ((abierta ? 1 : 0) - subida) * 0.3;
      for (const b of reja.botones) {
        if (!seVe(b)) continue;
        const [x, y] = [px(b), py(reja.piso)];
        g.lineWidth = 6;
        g.fillStyle = abierta ? '#5fc45a' : '#ff5a4d';
        const alto = abierta ? 8 : 20;
        g.fillRect(x - 52, y - alto, 104, alto);
        g.strokeRect(x - 52, y - alto, 104, alto);
      }
      if (seVe(reja.x)) {
        const x = px(reja.x);
        const arriba = py(reja.piso + ALTO_REJA);
        const alto = ALTO_REJA * U * (1 - subida * 0.88);
        g.lineWidth = 9;
        for (const a of [-16, 0, 16]) trazo(g, [x + a, arriba, x + a, arriba + alto]);
        for (let b = 30; b < alto; b += 70) trazo(g, [x - 20, arriba + b, x + 20, arriba + b]);
        g.lineWidth = 6;
        g.fillStyle = abierta ? '#5fc45a' : '#ff5a4d';
        caja(g, x - 34, arriba - 34, 68, 40, 10);
      }
    }
    for (const v of e.vapores) {
      if (!seVe(v.x)) continue;
      const { avisa, sale } = vaporEn(v, tickVisto);
      const [x, y] = [px(v.x), py(v.y)];
      if (avisa > 0) {
        // Humito que avisa, y después el chorro entero.
        const alto = sale ? REGLAS.vapor.alto * U : 40 * avisa;
        for (let i = 0; i < (sale ? 7 : 2); i++) {
          const f = (ahora / 420 + i / 7) % 1;
          g.fillStyle = `rgba(245,250,255,${sale ? 0.85 - f * 0.5 : 0.5})`;
          g.beginPath();
          g.arc(x + Math.sin(ahora / 70 + i * 2) * (4 + f * 8), y - 26 - f * alto, sale ? 20 + f * 20 : 9, 0, 7);
          g.fill();
        }
      }
      g.lineWidth = 5;
      g.strokeStyle = T;
      g.fillStyle = avisa > 0 ? '#ff8a5c' : '#8b93ad';
      caja(g, x - 20, y - 24, 40, 24, 4);
      caja(g, x - 27, y - 34, 54, 13, 4);
    }
    for (const m of e.macetas) {
      if (!seVe(m.x)) continue;
      const { avisa, y } = macetaEn(m, tickVisto);
      if (avisa === 0) continue;
      g.fillStyle = `rgba(20,22,31,${0.25 + avisa * 0.4})`;
      g.beginPath();
      g.ellipse(px(m.x), py(m.y) + 6, 14 + avisa * 28, 9, 0, 0, 7);
      g.fill();
      letrero(g, '!', px(m.x), py(m.y) - 70, 44, '#ffcb3d');
      if (y !== null) g.drawImage(maceta, px(m.x) - 40, py(y) - 84);
    }
    e.palomas.forEach((p, i) => {
      const x = palomaEn(p, tickVisto);
      if (!seVe(x)) return;
      const falta = e.espantadas[i]! - tickVisto;
      // Espantada se va volando; vuelve un ratito antes de volver a molestar.
      const vuelo = falta > 0 ? Math.min(1, (REGLAS_VUELVE - falta) / 40, falta / 40) : 0;
      if (vuelo >= 1) return;
      const sentido = palomaEn(p, tickVisto + 1) >= x ? 1 : -1;
      g.save();
      g.translate(px(x), py(p.y) - vuelo * 700);
      g.scale(sentido, 1);
      g.drawImage(paloma[vuelo > 0 && Math.floor(ahora / 80) % 2 ? 1 : 0]!, -45, -74 + Math.abs(Math.sin(ahora / 110)) * -5);
      g.restore();
    });
  }

  let anterior = performance.now();
  let proximo = 0;
  /** Para medir desde afuera qué se dibujó. */
  const visto: Record<number, { x: number; y: number }> = {};
  (window as unknown as { visto: typeof visto }).visto = visto;

  function dibujar(): void {
    proximo = requestAnimationFrame(dibujar);
    const ahora = performance.now();
    const queda = Math.exp(-(ahora - anterior) / CORREGIR_MS);
    anterior = ahora;
    g.clearRect(0, 0, W, H);
    if (cuadro === null || mesa === null) return;
    demora += (Math.min(...demoras) - demora) * 0.1;
    const lugares = adelantar(cuadro, hace(cuadro.k, ahora));
    for (const [n, p] of lugares) {
      const e = errores.get(n);
      if (!e) continue;
      e.x *= queda;
      e.y *= queda;
      p.x += e.x;
      p.y += e.y;
    }
    const cam = lugares.get(-1)!.x;
    const px = (x: number) => (x - cam) * U;
    el('suelo').style.transform = `translate3d(${(-cam / VISTA.ancho) * 100}%,0,0)`;
    mostrarTramos(cam);
    const seVe = (x: number) => x > cam - 2 && x < cam + VISTA.ancho + 2;

    const escena = escenaDe(mesa.escena, cuadro);
    const seJuega = mesa.fase === 'jugando';
    if (seJuega || seVe(PARRILLA)) {
      const nuevo = fuego.avanzar(ahora, mesa.fase === 'perdio' ? 0 : cuadro.f / PULSOS / TIEMPOS.fuego);
      if (nuevo && seJuega) fuego.enMarcador(llama);
    }
    if (seVe(PARRILLA)) fuego.enParrilla(g, px(PARRILLA), py(escena.terrazas.at(-1)!.techo), ahora);
    TANQUES.forEach((x, i) => {
      if (!seVe(x)) return;
      const t = escena.terrazas.find((o) => o.desde < x && x < o.hasta)!;
      g.drawImage(tanques[i <= cuentas.tanque ? 1 : 0]!, px(x) - 75, py(t.techo) - 188);
    });
    // La última vuelta no es un tanque: solo marca desde dónde se sigue.
    const bandera = VUELTAS.at(-1)!;
    if (seVe(bandera)) {
      const [x, y] = [px(bandera), py(escena.terrazas.find((o) => o.desde < bandera && bandera < o.hasta)!.techo)];
      g.lineWidth = 8;
      g.strokeStyle = T;
      trazo(g, [x, y, x, y - 130]);
      g.lineWidth = 5;
      trazo(g, [x, y - 130, x + 62, y - 108, x, y - 86], cuentas.tanque >= VUELTAS.length - 1 ? '#5fc45a' : '#fff6e0');
    }
    obstaculos(escena, px, seVe, ahora);
    const flota = Math.sin(ahora / 300) * 4;
    for (const i of cuentas.quedan) {
      const p = mesa.empanadas[i];
      if (p && seVe(p.x)) g.drawImage(deGusto(i), px(p.x) - 28, py(p.y) - 22 + flota);
    }

    const vuelan = mesa.fase === 'gano' || mesa.fase === 'perdio' ? 0 : hace(cuadro.k, ahora) / PULSOS;
    for (const [id, x, y, vx, vy] of cuadro.t ?? []) {
      const p = vueloEn({ x, y, vx, vy }, vuelan);
      g.save();
      g.translate(px(p.x), py(p.y));
      g.rotate((ahora / 90 + id) * Math.sign(vx || 1));
      g.drawImage(deGusto(id), -28, -22);
      g.restore();
    }

    // Con mucha gente los nombres van solo donde hay que ponerse de acuerdo, y a tres alturas para que no se pisen.
    const juntarse = [...escena.muros.filter((m) => !m.soga).map((m) => escena.terrazas[m.terraza]!.desde), ...(escena.reja === null ? [] : [escena.reja.x + 5])];
    const enOrden = cuadro.j.filter((l) => juntarse.some((x) => l[1] < x && l[1] > x - 11)).sort((a, b) => a[1] - b[1]).map((l) => l[0]);
    const conNombre = mesa.gente.length <= 4 || mesa.fase !== 'jugando' || ahora - empezo < 3000;
    // De abajo para arriba: en una torre, el gorro queda detrás de los pies del que está parado encima.
    for (const l of [...cuadro.j].sort((a, b) => a[2] - b[2])) {
      const p = lugares.get(l[0])!;
      visto[l[0]] = p;
      const dibujo = cuerpos.get(l[0]);
      if (dibujo === undefined) continue;
      const [x, y] = [px(p.x), py(p.y)];
      if (l[12] === 1) {
        g.fillStyle = 'rgba(191,234,255,.3)';
        g.strokeStyle = '#dff5ff';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(x, y - 40, 62, 0, 7);
        g.fill();
        g.drawImage(dibujo.cuerpo, x - ANCHO * 0.425, y - 5 - PIES * 0.85, ANCHO * 0.85, ALTO * 0.85);
        g.stroke();
        g.drawImage(dibujo.nombre, x - 120, y - 146 - dibujo.gorro * 0.4);
        continue;
      }
      // Se estira al subir y se aplasta al caer: el salto se nota desde el primer cuadro.
      // Recién picoteado titila.
      if (l[14] > 0 && l[14] % 10 < 5 && mesa.fase === 'jugando') continue;
      const estira = l[6] === 1 ? 0 : Math.max(-0.08, Math.min(0.14, l[4] / 75));
      g.save();
      g.translate(x, y);
      g.transform(1 - estira, 0, -l[3] * 0.018, 1 + estira, 0, 0);
      g.drawImage(dibujo.cuerpo, -ANCHO / 2, -PIES);
      g.restore();
      const lleva = l[13];
      const tapado = cuadro.j.some((o) => o[11] === l[0]);
      let arriba = y - 84 - dibujo.gorro;
      if (lleva > 0 && tapado) letrero(g, `🥟${l[15]}`, x + 66, y - 30, 24, l[15] > lleva ? '#ffcb3d' : '#fff');
      else if (lleva > 0) {
        const pila = Math.min(lleva, 6);
        for (let i = 0; i < pila; i++) g.drawImage(deGusto(i), x - 22 + Math.sin(ahora / 160 + i) * i * 0.6, arriba - 26 - i * 13, 44, 34);
        arriba -= 18 + pila * 13;
        if (l[15] > lleva) letrero(g, `vale ${l[15]}`, x + 68, arriba + 26, 28, '#ffcb3d');
        else if (lleva > 6) letrero(g, String(lleva), x + 40, arriba + 24, 24);
      }
      if (l[16] > 0) {
        g.beginPath();
        g.arc(x, y - 44, 58, -Math.PI / 2, -Math.PI / 2 + (l[16] / 100) * 2 * Math.PI);
        for (const [ancho, color] of [[16, T], [9, '#5fc45a']] as const) {
          g.lineWidth = ancho;
          g.strokeStyle = color;
          g.stroke();
        }
      }
      const puesto = enOrden.indexOf(l[0]);
      if ((conNombre || puesto >= 0) && (!tapado || puesto >= 0)) {
        if (tapado) g.drawImage(dibujo.nombre, x - 190, y - 66);
        else g.drawImage(dibujo.nombre, x - 120, arriba - 40 - (conNombre ? 0 : (puesto % 3) * 32));
      }
    }
    // El que quedó atrás se marca en el borde.
    for (const l of cuadro.j) {
      const p = lugares.get(l[0])!;
      if (p.x > cam - 0.4 || l[12] === 1) continue;
      letrero(g, `◀ ${nombreDe(l[0])}`, 100, Math.max(230, py(p.y) - 40), 28, '#ffcb3d');
    }
    pintarTablero(ahora);
  }

  let tablero = '';
  function pintarTablero(ahora: number): void {
    const seg = Math.ceil(cuadro!.f / PULSOS);
    const cartel = queDecir(ahora);
    const clave = `${seg}|${cartel}|${cuentas.guardadas}|${mesa!.fase}|${mesa!.empanadas.length}`;
    if (clave === tablero) return;
    tablero = clave;
    el('fuego').style.setProperty('--q', String(seg / TIEMPOS.fuego));
    el('fuego').classList.toggle('poco', seg <= 15);
    el('seg').textContent = String(seg);
    const total = Math.max(1, mesa!.metas.at(-1)! * 1.08);
    el('emp').style.setProperty('--q', `${Math.min(100, (cuentas.guardadas / total) * 100)}%`);
    el('cuantas').textContent = String(cuentas.guardadas);
    const estrellas = mesa!.metas.slice(1).map((m) => {
      const s = document.createElement('s');
      s.textContent = '⭐';
      s.style.left = `${(m / total) * 100}%`;
      s.className = cuentas.guardadas >= m ? 'si' : '';
      return s;
    });
    el('emp').querySelector('i')!.replaceChildren(document.createElement('b'), ...estrellas);
    el('cartel').textContent = cartel;
  }

  const quienEs = (n: number) => mesa?.gente.find((f) => f.n === n);
  const nombreDe = (n: number) => quienEs(n)?.nombre ?? '';

  const FRENEN = 'Frenen en el tanque para guardar. Si siguen, valen más… si no se caen';

  /** Una sola indicación por vez: lo que más urge. */
  function queDecir(ahora: number): string {
    const { fase, gente } = mesa!;
    const escena = escenaDe(mesa!.escena, cuadro!);
    if (fase === 'gano' || fase === 'perdio') return '';
    if (fase === 'practica') return `Prueben los botones del celu. El fuego arranca en ${Math.ceil(cuadro!.arranca / PULSOS)}`;
    if (novedad !== null && ahora < novedad.hasta) return novedad.texto;
    if (cuadro!.f <= 15 * PULSOS) return '¡Se apaga el fuego!';
    const enPie = cuadro!.j.filter((l) => l[12] === 0);
    const flotando = cuadro!.j.filter((l) => l[12] === 1);
    const burbujas =
      flotando.length === 0 || enPie.length === 0 ? '' : flotando.length > 1 ? '¡Toquen las burbujas, o tírenles una empanada!' : `¡Toquen la burbuja de ${nombreDe(flotando[0]![0])}!`;
    const cerca = enPie.find((l) => l[13] > 0 && TANQUES.some((x) => l[1] > x - 6 && l[1] < x + 1));
    // Hasta que alguien guarde por primera vez, esto se explica antes que la torre.
    if (cerca !== undefined && cuentas.guardadas === 0) return FRENEN;
    for (const m of escena.muros) {
      const pared = escena.terrazas[m.terraza]!;
      const piso = escena.terrazas[m.terraza - 1]!;
      if (!enPie.some((l) => l[1] > pared.desde - 7 && l[1] < pared.desde && l[2] < pared.techo)) continue;
      if (m.soga) {
        if (burbujas !== '') continue;
        return 'Vayan contra la soga y trepan';
      }
      // Si no alcanzan para la torre, lo primero es rescatar.
      if (burbujas !== '' && enPie.length + m.cajon.alto < pared.techo - piso.techo - 1) return burbujas;
      if (m.cajon.alto > 0) return gente.length === 1 ? 'Empujá el cajón hasta la pared y subí' : 'Empujen el cajón y súbanse uno a otro';
      return pared.techo - piso.techo > 3 ? 'Hagan una torre: dos abajo y el tercero salta' : 'Uno abajo, y el otro salta desde su cabeza';
    }
    const { reja } = escena;
    if (reja !== null && (burbujas === '' || enPie.length > 1)) {
      const antes = enPie.filter((l) => l[1] > reja.x - 10 && l[1] < reja.x);
      const pasaron = enPie.filter((l) => l[1] > reja.x && l[1] < reja.x + 8);
      if (antes.length > 0 && pasaron.length > 0) return 'El que pasó pisa el otro botón, así pasa el resto';
      if (antes.length > 0) return gente.length === 1 ? 'Pisá el botón y corré antes de que baje la reja' : 'Uno pisa el botón y se queda: los demás pasan';
    }
    if (burbujas !== '') return burbujas;
    if (cerca !== undefined) return FRENEN;
    if (cuadro!.tick < 45 * PULSOS && escena.palomas.some((p, i) => escena.espantadas[i]! <= cuadro!.tick && enPie.some((l) => l[13] > 0 && palomaEn(p, cuadro!.tick) - l[1] > 0 && palomaEn(p, cuadro!.tick) - l[1] < 7)))
      return '¡Tírenle una empanada a la paloma!';
    if (escena.vapores.some((v) => enPie.some((l) => v.x - l[1] > 0 && v.x - l[1] < 4))) return 'El vapor sale a ratos: pasen cuando para';
    if (escena.macetas.some((m) => enPie.some((l) => m.x - l[1] > 0 && m.x - l[1] < 5))) return '¡Ojo arriba! Donde hay sombra cae una maceta';
    if (enPie.some((l) => l[1] > 32 && l[1] < 36)) return 'Las chapas se caen: ¡no se queden arriba!';
    if (ahora - empezo < 6000) return '¡A la parrilla antes de que se apague el fuego!';
    return '';
  }

  function paso(a: Aviso): void {
    const texto =
      a.t === 'todos_abajo' ? `¡Cayeron todos! El fuego pierde ${TIEMPOS.multa} segundos`
      : a.t === 'soga' && mesa!.gente.length > 1 ? `¡${nombreDe(a.n)} tiró la soga!`
      : a.t === 'llego' && mesa!.gente.length > 1 ? `¡${nombreDe(a.n)} llegó! El fuego sigue corriendo: tienen que llegar todos`
      : a.t === 'siguio' && a.vale >= 6 ? `¡${nombreDe(a.n)} no frenó! Lo que lleva vale ${a.vale}`
      : null;
    if (texto !== null) novedad = { texto, hasta: performance.now() + (a.t === 'siguio' ? 1600 : 2600) };
  }

  function pintarFinal(f: VistaTV['final']): void {
    const { fase, metas } = mesa!;
    const final = fase === 'gano' || fase === 'perdio';
    el('final').style.display = final ? 'flex' : 'none';
    marco.classList.toggle('practica', fase === 'practica');
    el('arriba').style.display = fase === 'jugando' ? 'flex' : 'none';
    if (!final || f === undefined) return;
    const { estrellas, faltaron, premios, quierenOtra, faltanVotar } = f;
    el('titulo').textContent = fase === 'gano' ? (faltaron.length > 0 ? 'Llegaron, pero no todos' : '¡Llegaron al asado!') : 'Se apagó el fuego';
    el('est').replaceChildren(...metas.map((_, i) => Object.assign(document.createElement('span'), { textContent: '⭐', className: i < estrellas ? 'si' : '' })));
    const meta = metas[estrellas];
    const faltan = meta === undefined ? ''
      : meta <= cuentas.guardadas ? ' · con todos en la parrilla era otra estrella'
      : ` · ${meta - cuentas.guardadas === 1 ? 'faltó 1' : `faltaron ${meta - cuentas.guardadas}`} para otra estrella`;
    el('detalle').textContent = fase === 'gano' ? `${cuentas.guardadas} empanadas guardadas${faltan}` : 'Esta vez no llegó nadie';
    el('premios').replaceChildren(
      ...premios.map((p) => {
        const d = document.createElement('div');
        const [b, e, s] = (['b', 'em', 'small'] as const).map((t) => document.createElement(t));
        b!.textContent = nombreDe(p.n);
        e!.textContent = `${p.icono} ${p.titulo}`;
        s!.textContent = p.detalle;
        const texto = document.createElement('span');
        texto.append(b!, e!, s!);
        const quien = quienEs(p.n);
        if (quien !== undefined) {
          d.style.setProperty('--c', cara(quien.aspecto).color);
          d.append(macaco(quien.aspecto));
        }
        d.append(texto);
        return d;
      }),
    );
    el('voto').textContent =
      quierenOtra.length === 0 ? 'Para jugar otra, tóquenlo en el celu'
      : `Quieren otra: ${quierenOtra.join(', ')}${faltanVotar > 0 ? ` · ${faltanVotar === 1 ? 'falta 1' : `faltan ${faltanVotar}`}` : ''}`;
  }

  let retrato = '';
  let suelo = '';
  function recibirMesa(m: Mesa): void {
    if (m.fase === 'jugando' && mesa?.fase !== 'jugando') {
      empezo = performance.now();
      novedad = null;
    }
    mesa = m;
    const caras = JSON.stringify(m.gente);
    if (caras !== retrato) {
      retrato = caras;
      cuerpos.clear();
      for (const { n, nombre, aspecto } of m.gente) cuerpos.set(n, retratar(aspecto, nombre));
    }
    const piso = JSON.stringify(m.escena.terrazas);
    if (piso !== suelo) {
      suelo = piso;
      pintarSuelo(el('suelo'), m.escena);
      tramoVisto = -1;
    }
  }

  pintarCielo(el('fondo'));
  dibujar();

  return {
    recibir(v) {
      if (v.mesa !== undefined) recibirMesa(v.mesa);
      if (v.cuentas !== undefined) cuentas = v.cuentas;
      if (mesa === null) return;
      if (v.mesa !== undefined) pintarFinal(v.final);
      for (const a of v.avisos ?? []) paso(a);
      llego(v.cuadro, performance.now());
    },
    cerrar() {
      cancelAnimationFrame(proximo);
      raiz.replaceChildren();
    },
  };
}
