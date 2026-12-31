/**
 * El minijuego, dibujado en un canvas. El piso se ve de arriba y los macacos van parados
 * encima, los de más abajo adelante. Lo que no se mueve se pinta una vez y se guarda. Las
 * medidas van en baldosas y se multiplican por `T`, el lado de una en la pantalla.
 */

import { ALTO, ANCHO, REGLAS, cara, centroDe, type Aspecto, type JugadorVista, type MinijuegoId, type Rect, type Suceso } from '@empujones/core';
import { ALTO as ALTO_MACACO, ANCHO as ANCHO_MACACO, PIES, altoGorro, macaco } from '../../../asado/tv/src/macaco.js';
import type { Cinta, Suelto, Visto } from './cinta.js';
import { definicion } from './definicion.js';

const LETRA = `ui-rounded, 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif`;
const EMOJI = `'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif`;
const TINTA = '#14161f';
/** Lo que mide el cuerpo de un macaco, en baldosas y en su dibujo. */
const CUERPO = 1.25;
const CUERPO_DIBUJO = 80;
/** A qué altura vuela una paloma. */
const VUELO = 0.95;
/** Los mapas de Rebote miden 26 por 12, y el de acá arranca una casilla antes. */
const MAPA = { ancho: 26, x: -1, y: 0.25 };
const BONDIS = ['#e0392b', '#2f86d6', '#2f9e55'];

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  queda: number;
  dura: number;
  lado: number;
  color: string;
  /** Un anillo que se abre en vez de un pedacito que vuela. */
  anillo?: number;
}
interface Letrero {
  x: number;
  y: number;
  texto: string;
  color: string;
  queda: number;
  dura: number;
}
/** El que se cae o explota: ya no viene en los cuadros, pero se lo ve irse. */
interface Caida {
  asiento: number;
  x: number;
  y: number;
  sube: boolean;
  va: number;
}

type Pincel = CanvasRenderingContext2D;

/** Siempre el mismo número para la misma baldosa: el piso no cambia solo. */
const azarFijo = (x: number, y: number, n: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** `roundRect` no está en teles viejas. */
function redondo(c: Pincel, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k);
  c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k);
  c.arcTo(x, y, x + w, y, k);
  c.closePath();
}
const lienzo = (w: number, h: number): [HTMLCanvasElement, Pincel] => {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.ceil(w));
  el.height = Math.max(1, Math.ceil(h));
  return [el, el.getContext('2d')!];
};

export interface OpcionesEscena {
  /** Cada cosa que pasa, en el momento en que se ve. */
  alPasar?: (s: Suceso) => void;
  /** Sin nombres ni letreros: la muestra de la sala. */
  muestra?: boolean;
}

export function crearEscena(tela: HTMLCanvasElement, cinta: Cinta, opciones: OpcionesEscena): () => void {
  const c = tela.getContext('2d', { alpha: false })!;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let parte = 0;
  let T = 0;
  let pedido = 0;
  let antes = performance.now();
  let corte = cinta.corte;

  let fondo: HTMLCanvasElement | null = null;
  let fondoDe = '';
  const sellos = new Map<string, HTMLCanvasElement>();

  let particulas: Particula[] = [];
  let letreros: Letrero[] = [];
  let caidas: Caida[] = [];
  let derrumbes: { borde: Rect; va: number }[] = [];
  let seVan: { rect: Rect; color: string; va: number }[] = [];
  const pasos = new Map<number, number>();
  /** Cuándo apareció cada charco y cada chorizo, para que entren creciendo. */
  const nacidos = new Map<number, number>();
  let sacudon = 0;

  const medir = () => {
    const caja = tela.parentElement!.getBoundingClientRect();
    const css = Math.floor(Math.min(caja.width / ANCHO, caja.height / ALTO) * 100) / 100;
    // Más de 1920 puntos de ancho no se nota desde el sillón, y la tele lo sufre.
    const puntos = Math.min(devicePixelRatio || 1, 1920 / Math.max(1, css * ANCHO));
    parte = definicion.parte;
    const nuevo = css * puntos * parte;
    if (Math.abs(nuevo - T) < 0.01) return;
    T = nuevo;
    definicion.asentar();
    tela.width = Math.round(T * ANCHO);
    tela.height = Math.round(T * ALTO);
    tela.style.width = `${css * ANCHO}px`;
    tela.style.height = `${css * ALTO}px`;
    sellos.clear();
    fondoDe = '';
  };
  const vigia = new ResizeObserver(medir);
  vigia.observe(tela.parentElement!);
  medir();

  /* El piso ------------------------------------------------------------------ */

  const baldosas = (d: Pincel, s: Rect, colores: readonly [string, string], junta: string) => {
    d.save();
    d.beginPath();
    d.rect(s.x0 * T, s.y0 * T, (s.x1 - s.x0) * T, (s.y1 - s.y0) * T);
    d.clip();
    for (let y = Math.floor(s.y0); y < s.y1; y++) {
      for (let x = Math.floor(s.x0); x < s.x1; x++) {
        d.fillStyle = colores[(x + y) % 2]!;
        d.fillRect(x * T, y * T, T + 0.5, T + 0.5);
        if (azarFijo(x, y, 1) > 0.8) {
          d.fillStyle = 'rgba(0,0,0,0.05)';
          d.fillRect(x * T, y * T, T + 0.5, T + 0.5);
        }
      }
    }
    d.strokeStyle = junta;
    d.lineWidth = T * 0.035;
    d.beginPath();
    for (let x = Math.ceil(s.x0); x < s.x1; x++) {
      d.moveTo(x * T, s.y0 * T);
      d.lineTo(x * T, s.y1 * T);
    }
    for (let y = Math.ceil(s.y0); y < s.y1; y++) {
      d.moveTo(s.x0 * T, y * T);
      d.lineTo(s.x1 * T, y * T);
    }
    d.stroke();
    d.restore();
  };

  /** La ciudad, allá abajo. */
  const ciudad = (d: Pincel) => {
    d.fillStyle = '#121a33';
    d.fillRect(0, 0, tela.width, tela.height);
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 8; x++) {
        const [w, h] = [1.7 + azarFijo(x, y, 5) * 0.9, 1.4 + azarFijo(x, y, 6) * 0.8];
        const [px, py] = [x * 3.1 + azarFijo(x, y, 7) * 0.6, y * 2.6 + azarFijo(x, y, 8) * 0.5];
        d.fillStyle = ['#1c2748', '#212d53', '#1a2342'][Math.floor(azarFijo(x, y, 9) * 3)]!;
        d.fillRect(px * T, py * T, w * T, h * T);
        d.fillStyle = 'rgba(255,214,120,0.55)';
        for (let k = 0; k < 5; k++) {
          if (azarFijo(x * 9 + k, y, 10) > 0.45) d.fillRect((px + 0.2 + azarFijo(x, y, 20 + k) * (w - 0.5)) * T, (py + 0.2 + azarFijo(x, y, 30 + k) * (h - 0.5)) * T, T * 0.11, T * 0.11);
        }
      }
    }
  };

  const terraza = (d: Pincel, s: Rect) => {
    ciudad(d);
    // El canto: lo que la separa del vacío.
    const [x, y, w, h] = [s.x0 * T, s.y0 * T, (s.x1 - s.x0) * T, (s.y1 - s.y0) * T];
    d.fillStyle = 'rgba(0,0,0,0.35)';
    d.fillRect(x + T * 0.35, y + T * 0.8, w, h);
    d.fillStyle = '#7c3b28';
    d.fillRect(x, y + h, w, T * 0.55);
    d.fillStyle = 'rgba(0,0,0,0.25)';
    d.fillRect(x, y + h + T * 0.35, w, T * 0.2);
    baldosas(d, s, ['#d98a5f', '#cf7d52'], 'rgba(90,40,20,0.35)');
    d.strokeStyle = '#ffe0b8';
    d.lineWidth = T * 0.09;
    d.strokeRect(x, y, w, h);
  };

  const cerco = (d: Pincel, s: Rect, color: string, claro: string) => {
    const g = 0.32;
    d.fillStyle = 'rgba(0,0,0,0.25)';
    d.fillRect(s.x0 * T, s.y0 * T, (s.x1 - s.x0) * T, T * 0.22);
    for (const [x, y, w, h] of [
      [s.x0 - g, s.y0 - g - 0.25, s.x1 - s.x0 + 2 * g, g + 0.25],
      [s.x0 - g, s.y0, g, s.y1 - s.y0],
      [s.x1, s.y0, g, s.y1 - s.y0],
      [s.x0 - g, s.y1, s.x1 - s.x0 + 2 * g, g + 0.25],
    ] as const) {
      d.fillStyle = color;
      d.fillRect(x * T, y * T, w * T, h * T);
      d.fillStyle = claro;
      d.fillRect(x * T, y * T, w * T, T * 0.12);
    }
  };

  const pasto = (d: Pincel) => {
    d.fillStyle = '#2f6b3c';
    d.fillRect(0, 0, tela.width, tela.height);
    for (let i = 0; i < 260; i++) {
      d.fillStyle = i % 2 ? '#387a46' : '#285f35';
      d.fillRect(azarFijo(i, 1, 1) * tela.width, azarFijo(i, 2, 1) * tela.height, T * 0.07, T * 0.22);
    }
  };

  const parrilla = (d: Pincel, s: Rect) => {
    const m = centroDe(s);
    const r = REGLAS.manotazo.parrilla;
    const disco = (radio: number, color: string, dy = 0) => {
      d.fillStyle = color;
      d.beginPath();
      d.arc(m.x * T, (m.y + dy) * T, radio * T, 0, 7);
      d.fill();
    };
    disco(r + 0.12, 'rgba(0,0,0,0.35)', 0.18);
    disco(r + 0.05, '#23262f');
    disco(r - 0.15, '#7a2413');
    for (let i = 0; i < 26; i++) {
      const [a, q] = [azarFijo(i, 3, 1) * 7, Math.sqrt(azarFijo(i, 4, 1)) * (r - 0.35)];
      d.fillStyle = i % 2 ? '#ff7a2f' : '#ffb23d';
      d.beginPath();
      d.arc((m.x + Math.cos(a) * q) * T, (m.y + Math.sin(a) * q) * T, T * (0.08 + azarFijo(i, 5, 1) * 0.1), 0, 7);
      d.fill();
    }
    d.strokeStyle = '#3d424f';
    d.lineWidth = T * 0.07;
    d.beginPath();
    for (let x = -r + 0.25; x < r; x += 0.28) {
      const h = Math.sqrt(Math.max(0, (r - 0.1) ** 2 - x * x));
      d.moveTo((m.x + x) * T, (m.y - h) * T);
      d.lineTo((m.x + x) * T, (m.y + h) * T);
    }
    d.stroke();
  };

  const paredes = (d: Pincel, mapa: string) => {
    const pared = (x: number, y: number) => mapa[y * MAPA.ancho + x] ?? '#';
    [...mapa].forEach((q, k) => {
      if (q === '.') return;
      const [cx, cy] = [k % MAPA.ancho, Math.floor(k / MAPA.ancho)];
      const [x, y] = [(cx + MAPA.x) * T, (cy + MAPA.y) * T];
      if (pared(cx, cy + 1) === '.') {
        d.fillStyle = 'rgba(0,0,0,0.3)';
        d.fillRect(x, y + T, T, T * 0.16);
      }
      d.fillStyle = q === '#' ? '#5b6787' : '#c46a45';
      d.fillRect(x, y, T + 0.5, T + 0.5);
      d.fillStyle = q === '#' ? '#7785a8' : '#de8a62';
      d.fillRect(x, y, T + 0.5, T * 0.72);
      if (q !== '+') return;
      d.fillStyle = 'rgba(90,35,15,0.55)';
      d.fillRect(x, y + T * 0.34, T, T * 0.05);
      d.fillRect(x + T * 0.48, y, T * 0.05, T * 0.34);
      d.fillRect(x + T * 0.22, y + T * 0.38, T * 0.05, T * 0.34);
      d.fillRect(x + T * 0.74, y + T * 0.38, T * 0.05, T * 0.34);
    });
  };

  const calle = (d: Pincel, s: Rect) => {
    baldosas(d, s, ['#5b616e', '#565c69'], 'rgba(0,0,0,0.12)');
    d.fillStyle = 'rgba(255,246,224,0.5)';
    const medio = (s.y0 + s.y1) / 2;
    for (let x = s.x0 + 0.5; x < s.x1 - 0.8; x += 1.8) d.fillRect(x * T, (medio - 0.06) * T, T, T * 0.12);
    cerco(d, s, '#b8bcc6', '#e3e6ec');
  };

  const pintarFondo = (m: MinijuegoId, s: Rect, mapa: string) => {
    const [el, d] = lienzo(tela.width, tela.height);
    if (m === 'sumo') terraza(d, s);
    else {
      pasto(d);
      if (m === 'papa') {
        baldosas(d, s, ['#8fb7c9', '#83abbe'], 'rgba(30,60,80,0.25)');
        cerco(d, s, '#e8e2d2', '#ffffff');
      } else if (m === 'pelotazo') {
        baldosas(d, { x0: 0, y0: 0, x1: ANCHO, y1: ALTO }, ['#a9b98f', '#a0b186'], 'rgba(40,60,20,0.2)');
        paredes(d, mapa);
        // De los otros tres lados la pared queda justo afuera: que se vea dónde termina.
        d.fillStyle = '#5b6787';
        d.fillRect(0, (ALTO - 0.25) * T, ANCHO * T, 0.25 * T);
        for (const x of [0, ANCHO - 0.12]) d.fillRect(x * T, 0, 0.12 * T, ALTO * T);
      } else if (m === 'bondi') calle(d, s);
      else if (m === 'carpincho') {
        baldosas(d, s, ['#7fb35f', '#77ab58'], 'rgba(30,70,20,0.18)');
        cerco(d, s, '#8a5a33', '#b57c4b');
      } else {
        baldosas(d, s, ['#c9a678', '#bf9a6b'], 'rgba(80,50,20,0.28)');
        cerco(d, s, '#9b5a38', '#c98257');
        parrilla(d, s);
      }
    }
    fondo = el;
  };

  /* Sellos: lo que se repite en cada cuadro se pinta una sola vez ------------- */

  const sello = (clave: string, lado: number, pintar: (d: Pincel, medio: number) => void): HTMLCanvasElement => {
    const hecho = sellos.get(clave);
    if (hecho) return hecho;
    const [el, d] = lienzo(lado * T, lado * T);
    pintar(d, el.width / 2);
    sellos.set(clave, el);
    return el;
  };
  /** Un emoji centrado de verdad: cada sistema los apoya a otra altura. */
  const estampar = (d: Pincel, emoji: string, x: number, y: number, lado: number, escala = 1) => {
    const s = sello(`emoji:${emoji}:${lado}`, lado * 1.5, (e, m) => {
      e.font = `${lado * T}px ${EMOJI}`;
      e.textAlign = 'center';
      e.textBaseline = 'alphabetic';
      e.fillStyle = '#000';
      const caja = e.measureText(emoji);
      e.fillText(emoji, m, m + (caja.actualBoundingBoxAscent - caja.actualBoundingBoxDescent) / 2);
    });
    d.drawImage(s, x - (s.width * escala) / 2, y - (s.height * escala) / 2, s.width * escala, s.height * escala);
  };
  const dibujoDe = (a: Aspecto): HTMLCanvasElement => {
    const clave = `macaco:${a.bicho}:${a.color}:${a.gorro}:${a.detalle}:${a.extra}`;
    const hecho = sellos.get(clave);
    if (hecho) return hecho;
    // Un poco más de puntos que los justos: el cabezón lo agranda.
    const el = macaco(a, Math.max(0.3, ((CUERPO * T) / CUERPO_DIBUJO) * 1.2));
    sellos.set(clave, el);
    return el;
  };

  const escribir = (texto: string, x: number, y: number, alto: number, color: string) => {
    c.font = `900 ${alto * T}px ${LETRA}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = alto * T * 0.26;
    c.strokeStyle = 'rgba(12,14,24,0.9)';
    // Que no se corte contra el borde de la pantalla.
    const medio = c.measureText(texto).width / 2 + alto * T * 0.2;
    const px = Math.max(medio, Math.min(tela.width - medio, x * T));
    c.strokeText(texto, px, y * T);
    c.fillStyle = color;
    c.fillText(texto, px, y * T);
  };
  const sombra = (x: number, y: number, r: number) => {
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(x * T, y * T, r * T, r * 0.5 * T, 0, 0, 7);
    c.fill();
  };

  /* La gente ------------------------------------------------------------------ */

  /** Parado con los pies en (x, y). */
  const parado = (a: Aspecto, x: number, y: number, escala: number, giro: number, ancho = 1, alto = 1) => {
    const el = dibujoDe(a);
    const k = ((CUERPO * T) / CUERPO_DIBUJO) * escala;
    c.save();
    c.translate(x * T, y * T);
    c.rotate(giro);
    c.scale(ancho, alto);
    c.drawImage(el, (-ANCHO_MACACO / 2) * k, -PIES * k, ANCHO_MACACO * k, ALTO_MACACO * k);
    c.restore();
  };

  const macacoVivo = (g: Visto, j: JugadorVista, ahora: number, grande: boolean) => {
    const { color } = cara(j.aspecto);
    const tam = j.maldad === 'cabezon' ? REGLAS.maldades.cabezon : 1;
    const rapido = Math.hypot(g.vx, g.vy);
    const paso = (pasos.get(g.asiento) ?? 0) + rapido * 0.05;
    pasos.set(g.asiento, paso);
    const pies = g.y + 0.35 * tam;
    sombra(g.x, pies, 0.5 * tam);

    // Para dónde mira, y si ya puede volver a empujar.
    c.save();
    c.translate(g.x * T, (g.y + 0.2) * T);
    c.globalAlpha = g.cargado ? 1 : 0.28;
    c.strokeStyle = g.papa ? '#ff5a4d' : color;
    c.lineWidth = T * 0.09;
    c.beginPath();
    c.ellipse(0, 0, 0.62 * tam * T, 0.44 * tam * T, 0, 0, 7);
    c.stroke();
    c.rotate(Math.atan2(Math.sin(g.a) * 0.72, Math.cos(g.a)));
    c.fillStyle = g.papa ? '#ff5a4d' : '#fff6e0';
    c.strokeStyle = TINTA;
    c.lineWidth = T * 0.05;
    c.beginPath();
    c.moveTo(0.98 * tam * T, 0);
    c.lineTo(0.68 * tam * T, -0.2 * T);
    c.lineTo(0.68 * tam * T, 0.2 * T);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();

    const camina = rapido > 0.6 && !g.aturdido && !g.patina;
    const salto = camina ? Math.abs(Math.sin(paso * 3)) * 0.12 : 0;
    const lado = Math.max(-1, Math.min(1, g.vx / 8));
    let giro = lado * 0.16 + (camina ? Math.sin(paso * 3) * 0.05 : 0);
    let [ancho, alto] = [1, 1];
    if (g.arranque) {
      giro = lado * 0.42;
      [ancho, alto] = [1.12, 0.9];
      if (particulas.length < 260) chispa(g.x, pies, Math.random() * 6.3, 0.8, 0.25, 'rgba(255,255,255,0.7)', 0.22);
    } else if (g.aturdido) giro = Math.sin(ahora / 45) * 0.32;
    else if (g.patina || j.maldad === 'jabon') giro += Math.sin(ahora / 90) * 0.2;
    if (j.maldad === 'fideo') [ancho, alto] = [0.72, 1.1];
    parado(j.aspecto, g.x, pies - salto, tam, giro, ancho, alto);

    let cabeza = pies - salto - (CUERPO + (altoGorro(j.aspecto) * CUERPO) / CUERPO_DIBUJO) * tam * alto;
    if (g.papa) {
      const m = cinta.mecha / 100;
      const late = 1 + Math.abs(Math.sin(ahora / (170 - m * 125))) * (0.12 + m * 0.3);
      c.fillStyle = `rgba(255,80,50,${0.25 + m * 0.35})`;
      c.beginPath();
      c.arc(g.x * T, (cabeza - 0.34) * T, 0.5 * late * T, 0, 7);
      c.fill();
      estampar(c, '🥔', g.x * T, (cabeza - 0.34) * T, 0.78, late);
      if (Math.random() < 0.3 + m * 0.5) chispa(g.x + 0.2, cabeza - 0.65, -1.57 + (Math.random() - 0.5) * 2, 2, 0.25, '#ffcb3d', 0.1);
      cabeza -= 0.85;
    }
    for (let k = 0; k < g.carga; k++) chorizo(c, g.x, cabeza - 0.1 - k * 0.24, k % 2 ? 0.12 : -0.12);
    if (g.carga > 0) cabeza -= 0.2 + g.carga * 0.24;
    if (cinta.vista!.mesa.carpinchos.includes(g.asiento)) {
      carpincho(g.x, cabeza + 0.12, Math.cos(g.a) < 0 ? -1 : 1, Math.sin(ahora / 90) * 0.08);
      cabeza -= 0.75;
    }
    if (g.aturdido) estampar(c, '💫', g.x * T, (cabeza - 0.1) * T, 0.5);
    if (j.maldad === 'pegame') estampar(c, '📌', (g.x + 0.42 * tam) * T, (pies - 0.75) * T, 0.5);
    if (opciones.muestra) return;
    // Los nombres solo hacen falta para encontrarse: después estorban.
    if (grande) escribir(j.nombre, g.x, cabeza - 0.35, 0.55, color);
    else escribir(j.nombre, g.x, Math.min(pies + 0.32, ALTO - 0.12), 0.3, '#fff6e0');
  };

  const paloma = (g: Visto, j: JugadorVista, ahora: number) => {
    const { color, emoji } = cara(j.aspecto);
    sombra(g.x, g.y, 0.28);
    const y = g.y - VUELO + Math.sin(ahora / 180 + g.asiento) * 0.08;
    const lado = Math.cos(g.a) >= 0 ? 1 : -1;
    const ala = Math.sin(ahora / 55 + g.asiento) * 0.5;
    c.save();
    c.translate(g.x * T, y * T);
    c.scale(lado * T, T);
    c.lineWidth = 0.05;
    c.strokeStyle = TINTA;
    const forma = (relleno: string, x: number, dy: number, rx: number, ry: number, giro = 0) => {
      c.fillStyle = relleno;
      c.beginPath();
      c.ellipse(x, dy, rx, ry, giro, 0, 7);
      c.fill();
      c.stroke();
    };
    forma('#8b94a8', -0.48, 0.04, 0.2, 0.08, -0.2);
    forma('#aab3c6', 0, 0, 0.42, 0.25);
    forma(color, -0.05, -0.12 - Math.abs(ala) * 0.2, 0.2, 0.32 * Math.max(0.3, Math.abs(ala) * 1.6), ala);
    forma('#c5ccda', 0.36, -0.17, 0.19, 0.18);
    c.fillStyle = '#ffb23d';
    c.beginPath();
    c.moveTo(0.52, -0.2);
    c.lineTo(0.72, -0.13);
    c.lineTo(0.52, -0.08);
    c.fill();
    c.fillStyle = TINTA;
    c.fillRect(0.39, -0.23, 0.06, 0.06);
    c.restore();
    estampar(c, emoji, g.x * T, (y - 0.55) * T, 0.36);
    if (g.cargado) estampar(c, '💩', (g.x - lado * 0.1) * T, (y + 0.38) * T, 0.26);
  };

  const chorizo = (d: Pincel, x: number, y: number, giro = 0, escala = 1) => {
    const s = sello('chorizo', 0.9, (e, m) => {
      e.lineCap = 'round';
      const curva = (ancho: number, color: string) => {
        e.lineWidth = ancho * T;
        e.strokeStyle = color;
        e.beginPath();
        e.moveTo(m - 0.24 * T, m - 0.02 * T);
        e.quadraticCurveTo(m, m + 0.12 * T, m + 0.24 * T, m - 0.02 * T);
        e.stroke();
      };
      curva(0.29, TINTA);
      curva(0.21, '#c2452d');
      e.translate(0, -0.04 * T);
      curva(0.05, '#f08a63');
    });
    d.save();
    d.translate(x * T, y * T);
    d.rotate(giro);
    d.scale(escala, escala);
    d.drawImage(s, -s.width / 2, -s.height / 2);
    d.restore();
  };

  /** El del Gran Premio, con los mismos trazos. Apoyado en (x, y). */
  const carpincho = (x: number, y: number, lado: number, giro = 0) => {
    const s = sello('carpincho', 2, (e, m) => {
      const k = (1.35 * T) / 124;
      e.translate(m - 67 * k, m - 47 * k);
      e.scale(k, k);
      const [claro, oscuro] = ['#b5763d', '#6d4220'];
      const forma = (d: string, color: string, alfa = 1) => {
        e.globalAlpha = alfa;
        e.fillStyle = color;
        e.fill(new Path2D(d));
        e.globalAlpha = 1;
      };
      const pata = (px: number, py: number) => forma(`M${px} ${py}h13v22h-13z`, oscuro);
      pata(24, 68);
      pata(66, 68);
      const cuerpo = 'M10 56C8 30 26 18 52 18C66 18 74 20 84 24L92 62C92 74 82 80 66 80L32 80C18 80 11 72 10 56Z';
      e.strokeStyle = TINTA;
      e.lineWidth = 6;
      e.stroke(new Path2D(cuerpo));
      forma(cuerpo, claro);
      forma('M11 62C20 74 30 75 46 75L70 75C80 75 88 71 92 62C93 75 82 80 66 80L32 80C20 80 12 74 11 62Z', oscuro, 0.6);
      pata(14, 70);
      pata(78, 70);
      const cabeza = 'M70 34C68 14 78 6 92 7L112 10C124 12 128 20 127 32C126 44 120 49 108 50L88 52C78 52 71 46 70 34Z';
      e.stroke(new Path2D(cabeza));
      forma(cabeza, claro);
      forma('M106 9.2C122 11 128 18 127 31C126 43 121 48 109 49.8C103 42 102 20 106 9.2Z', oscuro, 0.5);
      const bola = (bx: number, by: number, r: number, color: string) => {
        e.fillStyle = color;
        e.beginPath();
        e.arc(bx, by, r, 0, 7);
        e.fill();
      };
      bola(79, 9, 7.5, oscuro);
      bola(97, 21, 5.6, '#fff');
      bola(98.6, 22.4, 3, '#20140a');
      bola(122, 21, 3.3, '#20140a');
    });
    c.save();
    c.translate(x * T, (y - 0.5) * T);
    c.rotate(giro);
    c.scale(lado, 1);
    c.drawImage(s, -s.width / 2, -s.height / 2);
    c.restore();
  };

  const suelto = (b: Suelto, esPelota: boolean, gente: JugadorVista[], ahora: number) => {
    if (!esPelota) {
      const corre = Math.hypot(b.vx, b.vy) > 0.5;
      sombra(b.x, b.y + 0.3, 0.55);
      carpincho(b.x, b.y + 0.3 - (corre ? Math.abs(Math.sin(ahora / 70)) * 0.12 : 0), b.vx < 0 ? -1 : 1, corre ? Math.sin(ahora / 70) * 0.06 : 0);
      return;
    }
    const r = REGLAS.pelotazo.radio * 1.25;
    sombra(b.x, b.y + 0.32, r);
    c.fillStyle = cara(gente[b.de]!.aspecto).color;
    c.strokeStyle = '#fff6e0';
    c.lineWidth = T * 0.06;
    c.beginPath();
    c.arc(b.x * T, b.y * T, r * T, 0, 7);
    c.fill();
    c.stroke();
  };

  const bondi = (r: Rect, color: string, cartel: string, lleno: boolean, falta: number) => {
    const [x, y, w, h] = [r.x0 * T, r.y0 * T, (r.x1 - r.x0) * T, (r.y1 - r.y0) * T];
    c.fillStyle = 'rgba(0,0,0,0.3)';
    redondo(c, x + T * 0.1, y + T * 0.18, w, h, T * 0.35);
    c.fill();
    c.fillStyle = color;
    redondo(c, x, y, w, h, T * 0.35);
    c.fill();
    c.fillStyle = 'rgba(255,246,224,0.3)';
    redondo(c, x + T * 0.18, y + T * 0.18, w - T * 0.36, h - T * 0.36, T * 0.22);
    c.fill();
    c.strokeStyle = lleno ? '#ff5a4d' : '#fff6e0';
    c.lineWidth = T * 0.09;
    redondo(c, x, y, w, h, T * 0.35);
    c.stroke();
    // Lo que falta para que arranque.
    c.fillStyle = 'rgba(0,0,0,0.4)';
    c.fillRect(x + T * 0.3, y + h - T * 0.16, w - T * 0.6, T * 0.12);
    c.fillStyle = falta < 0.3 ? '#ff5a4d' : '#ffcb3d';
    c.fillRect(x + T * 0.3, y + h - T * 0.16, (w - T * 0.6) * falta, T * 0.12);
    escribir(cartel, (r.x0 + r.x1) / 2, r.y0 - 0.12, 0.5, lleno ? '#ff8a75' : '#fff6e0');
  };

  /* Lo que salta -------------------------------------------------------------- */

  function chispa(x: number, y: number, a: number, v: number, dura: number, color: string, lado: number): void {
    particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, queda: dura, dura, color, lado });
  }
  const reventar = (x: number, y: number, cuantas: number, fuerza: number, colores: string[]) => {
    for (let i = 0; i < cuantas; i++) chispa(x, y, Math.random() * 6.3, fuerza * (0.3 + Math.random() * 0.9), 0.35 + Math.random() * 0.45, colores[i % colores.length]!, 0.08 + Math.random() * 0.16);
  };
  const anillo = (x: number, y: number, hasta: number, color: string, dura = 0.4) =>
    particulas.push({ x, y, vx: 0, vy: 0, queda: dura, dura, color, lado: 0, anillo: hasta });
  const decir = (x: number, y: number, texto: string, color: string, dura = 1.3) => letreros.push({ x, y, texto, color, queda: dura, dura });

  const pasar = (s: Suceso, gente: JugadorVista[]) => {
    const color = (i: number) => cara(gente[i]!.aspecto).color;
    switch (s.t) {
      case 'golpe':
        reventar(s.x, s.y - 0.4, 12, 4.5, ['#fff6e0', '#ffcb3d', color(s.de)]);
        anillo(s.x, s.y - 0.3, 0.9, '#fff6e0', 0.25);
        if (s.pegame) decir(s.x, s.y - 1.4, `📌 +${REGLAS.maldades.pegame}`, color(s.de), 1.6);
        sacudon = Math.max(sacudon, 0.06);
        break;
      case 'cayo':
        caidas.push({ asiento: s.quien, x: s.x, y: s.y, sube: false, va: 0 });
        decir(s.x, s.y - 0.8, s.de === null ? '¡sin ayuda!' : `¡chau, ${gente[s.quien]!.nombre}!`, s.de === null ? '#ff8a75' : color(s.de), 1.6);
        break;
      case 'explota':
        caidas.push({ asiento: s.quien, x: s.x, y: s.y, sube: true, va: 0 });
        reventar(s.x, s.y - 0.6, 36, 6.5, ['#ffcb3d', '#ff7a3c', '#e0392b', '#f3dfa8']);
        anillo(s.x, s.y - 0.5, 1.9, '#ffcb3d', 0.45);
        chispa(s.x, s.y - 0.5, 0, 0, 0.16, '#fff6e0', 2.6);
        sacudon = Math.max(sacudon, 0.24);
        break;
      case 'derrumbe':
        derrumbes.push({ borde: s.borde, va: 0 });
        for (let i = 0; i < 16; i++) {
          const [x, y] = [s.borde.x0 + Math.random() * (s.borde.x1 - s.borde.x0), s.borde.y0 + Math.random() * (s.borde.y1 - s.borde.y0)];
          chispa(x, y, Math.random() * 6.3, 1.5, 0.6, '#e8b48c', 0.25);
        }
        sacudon = Math.max(sacudon, 0.16);
        break;
      case 'papa':
        anillo(s.x, s.y - 0.5, 1.1, '#ff5a4d', 0.35);
        break;
      case 'guarda':
        reventar(s.x, s.y, 10, 2.6, ['#ffcb3d', color(s.quien)]);
        decir(s.x, s.y - 0.5, `+${s.vale}`, '#ffcb3d', 1.1);
        break;
      case 'solto':
        reventar(s.x, s.y - 0.6, 8, 3.5, ['#c2452d', '#f08a63']);
        break;
      case 'charco':
        reventar(s.x, s.y, 6, 1.6, ['#f4f1e6', '#cfd6c4']);
        break;
      case 'resbala':
        decir(s.x, s.y - 1.3, '¡fiuuu!', '#cfe8ff', 0.9);
        break;
      case 'dorado':
        anillo(s.x, s.y, 3, '#ffcb3d', 0.7);
        decir(s.x, s.y - 1.8, `¡Choripán de oro! Vale ${REGLAS.manotazo.dorado.vale}`, '#ffcb3d', 2.4);
        break;
      case 'rompe':
        reventar(s.x, s.y, 14, 3.5, ['#c46a45', '#de8a62', '#8d4528']);
        break;
      case 'pica':
        anillo(s.x, s.y, 0.35, '#fff6e0', 0.2);
        break;
      case 'pelotazo':
        reventar(s.x, s.y - 0.4, 12, 4.5, ['#fff6e0', '#ffcb3d', color(s.de)]);
        if (s.vale !== 0) decir(s.x, s.y - 1.4, s.vale > 1 ? `¡de rebote! +${s.vale}` : s.vale > 0 ? `+${s.vale}` : String(s.vale), s.vale > 0 ? color(s.de) : '#ff8a75', 1.2);
        sacudon = Math.max(sacudon, 0.05);
        break;
      case 'viaja':
        decir(s.x, s.y - 1.3, `+${s.vale}`, '#ffcb3d', 1.2);
        break;
      case 'arranco':
        seVan.push({ rect: s.bondi, color: BONDIS[s.id % BONDIS.length]!, va: 0 });
        break;
      case 'carpincho':
        anillo(s.x, s.y - 0.4, 1.1, color(s.quien), 0.4);
        break;
      case 'escapa':
        decir(s.x, s.y - 1.3, '¡se escapó!', '#ffcb3d', 1);
        break;
      case 'vuelve':
        anillo(s.x, s.y - 0.4, 1, color(s.quien), 0.5);
        break;
      case 'dormido':
        decir(s.x, s.y - 1, '💤', '#fff6e0', 1.4);
        break;
      default:
        break;
    }
    if (particulas.length > 320) particulas = particulas.slice(-320);
    opciones.alPasar?.(s);
  };

  const crecio = (id: number, ahora: number) => {
    if (!nacidos.has(id)) nacidos.set(id, ahora);
    const v = Math.min(1, (ahora - nacidos.get(id)!) / 180);
    return v * (1 + Math.sin(v * Math.PI) * 0.35);
  };

  /* Cada cuadro ---------------------------------------------------------------- */

  const cuadro = (ahora: number) => {
    pedido = requestAnimationFrame(cuadro);
    const paso = ahora - antes;
    const dt = Math.min(0.05, Math.max(0, paso / 1000));
    antes = ahora;
    if (T === 0 || cinta.vista === null) return;

    const { gente, sueltos, sucesos } = cinta.en(ahora);
    const { minijuego, fase, mesa } = cinta.vista;
    if (fase === 'jugando') definicion.paso(paso);
    if (parte !== definicion.parte) medir();
    if (corte !== cinta.corte) {
      corte = cinta.corte;
      particulas = [];
      letreros = [];
      caidas = [];
      derrumbes = [];
      seVan = [];
      nacidos.clear();
    }
    for (const s of sucesos) pasar(s, mesa.jugadores);

    const s = mesa.suelo;
    const clave = `${minijuego}:${s.x0}:${s.y0}:${s.x1}:${s.y1}:${mesa.mapa}`;
    if (fondoDe !== clave) {
      pintarFondo(minijuego, s, mesa.mapa);
      fondoDe = clave;
    }

    c.setTransform(1, 0, 0, 1, 0, 0);
    if (sacudon > 0.005 && !quieto) {
      c.translate((Math.random() - 0.5) * 2 * sacudon * T, (Math.random() - 0.5) * 2 * sacudon * T);
      sacudon *= Math.exp(-dt * 9);
    }
    c.drawImage(fondo!, 0, 0);

    for (const d of derrumbes) {
      d.va += dt / 0.8;
      const [k, b] = [1 - d.va * 0.55, d.borde];
      const m = centroDe(b);
      c.globalAlpha = Math.max(0, 1 - d.va);
      c.fillStyle = '#b9683f';
      c.fillRect((m.x - ((b.x1 - b.x0) / 2) * k) * T, (m.y + d.va * 0.7 - ((b.y1 - b.y0) / 2) * k) * T, (b.x1 - b.x0) * k * T, (b.y1 - b.y0) * k * T);
    }
    c.globalAlpha = 1;
    derrumbes = derrumbes.filter((d) => d.va < 1);

    if (mesa.borde !== null) {
      const b = mesa.borde;
      const prende = Math.floor(ahora / 140) % 2 === 0;
      c.fillStyle = prende ? 'rgba(255,60,40,0.6)' : 'rgba(255,203,61,0.45)';
      c.fillRect(b.x0 * T, b.y0 * T, (b.x1 - b.x0) * T, (b.y1 - b.y0) * T);
    }

    if (mesa.bondis.length > 0) {
      const ultimo = mesa.viaje === REGLAS.bondi.viajes - 1;
      const falta = Math.max(0, mesa.salenMs - (ahora - cinta.mesaEn)) / (REGLAS.bondi.espera * 1000);
      for (const b of mesa.bondis) {
        const lleno = b.suben.length >= b.entran;
        bondi(b.rect, BONDIS[b.id % BONDIS.length]!, opciones.muestra ? '' : `${ultimo ? 'x2 · ' : ''}${lleno ? '¡lleno!' : `${b.suben.length} de ${b.entran}`}`, lleno, falta);
      }
      for (const g of gente) {
        if (!mesa.bondis.some((b) => b.suben.includes(g.asiento))) continue;
        c.fillStyle = 'rgba(120,255,140,0.55)';
        c.beginPath();
        c.ellipse(g.x * T, (g.y + 0.35) * T, 0.72 * T, 0.42 * T, 0, 0, 7);
        c.fill();
      }
    }
    for (const b of seVan) {
      b.va += dt / 0.9;
      const dx = b.va * b.va * 9;
      c.globalAlpha = Math.max(0, 1 - b.va);
      bondi({ ...b.rect, x0: b.rect.x0 + dx, x1: b.rect.x1 + dx }, b.color, '', false, 0);
      c.globalAlpha = 1;
    }
    seVan = seVan.filter((b) => b.va < 1);

    for (const [id, x, y] of mesa.charcos) {
      const k = crecio(id, ahora);
      const r = REGLAS.paloma.charco * k;
      for (const [dx, dy, q] of [[0, 0, 1], [0.55, 0.15, 0.4], [-0.5, 0.25, 0.45], [-0.2, -0.4, 0.35]] as const) {
        c.fillStyle = '#eef0e2';
        c.beginPath();
        c.ellipse((x / 100 + dx * r) * T, (y / 100 + dy * r) * T, r * q * T, r * q * 0.72 * T, 0, 0, 7);
        c.fill();
      }
      c.fillStyle = 'rgba(110,125,95,0.55)';
      c.beginPath();
      c.ellipse((x / 100 + 0.08) * T, (y / 100) * T, r * 0.35 * T, r * 0.22 * T, 0.4, 0, 7);
      c.fill();
    }

    mesa.platos.forEach((p, i) => {
      const j = mesa.jugadores[i]!;
      const { color, emoji } = cara(j.aspecto);
      const disco = (r: number, relleno: string, dy = 0) => {
        c.fillStyle = relleno;
        c.beginPath();
        c.arc(p.x * T, (p.y + dy) * T, r * T, 0, 7);
        c.fill();
      };
      c.globalAlpha = j.dormido ? 0.35 : 1;
      disco(0.72, 'rgba(0,0,0,0.3)', 0.08);
      disco(0.7, color);
      disco(0.55, '#fff6e0');
      c.globalAlpha *= 0.4;
      estampar(c, emoji, p.x * T, p.y * T, 0.6);
      c.globalAlpha = 1;
      if (!opciones.muestra) escribir(String(j.guardados), p.x, p.y, 0.62, '#fff6e0');
    });

    if (minijuego === 'manotazo') {
      const m = centroDe(s);
      if (Math.random() < 0.25) chispa(m.x + (Math.random() - 0.5) * 2, m.y + (Math.random() - 0.5) * 1.6, -1.57, 1.2, 0.7, 'rgba(210,210,220,0.35)', 0.4);
      for (const [id, x, y, vale] of mesa.chorizos) {
        const k = crecio(id, ahora);
        if (vale > 1) {
          c.fillStyle = `rgba(255,203,61,${0.45 + Math.sin(ahora / 120) * 0.2})`;
          c.beginPath();
          c.arc((x / 100) * T, (y / 100) * T, 0.72 * T, 0, 7);
          c.fill();
          estampar(c, '🌭', (x / 100) * T, (y / 100) * T, 0.95, k);
        } else {
          sombra(x / 100, y / 100 + 0.14, 0.3 * k);
          chorizo(c, x / 100, y / 100, (id % 7) * 0.4 - 1.2, k * 1.25);
        }
      }
    }

    for (const f of caidas) {
      const j = mesa.jugadores[f.asiento]!;
      f.va += dt / (f.sube ? 1 : 0.85);
      c.globalAlpha = Math.max(0, Math.min(1, (1 - f.va) * 2.5));
      if (f.sube) parado(j.aspecto, f.x + Math.sin(f.va * 4) * 0.6, f.y - f.va * 5.5, 1 + f.va * 0.5, f.va * 11);
      else parado(j.aspecto, f.x, f.y + 0.4 + f.va * 1.1, 1 - f.va * 0.8, f.va * 7);
    }
    c.globalAlpha = 1;
    caidas = caidas.filter((f) => f.va < 1);

    const grande = fase === 'listos';
    const orden = [...gente].sort((a, b) => a.y - b.y);
    for (const g of orden) if (!g.paloma) macacoVivo(g, mesa.jugadores[g.asiento]!, ahora, grande);
    for (const b of sueltos) suelto(b, minijuego === 'pelotazo', mesa.jugadores, ahora);
    for (const g of orden) if (g.paloma) paloma(g, mesa.jugadores[g.asiento]!, ahora);

    for (const p of particulas) {
      p.queda -= dt;
      const f = Math.max(0, p.queda / p.dura);
      if (p.anillo !== undefined) {
        c.globalAlpha = f;
        c.lineWidth = T * 0.14 * f;
        c.strokeStyle = p.color;
        c.beginPath();
        c.arc(p.x * T, p.y * T, p.anillo * T * (1 - f * f), 0, 7);
        c.stroke();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-dt * 3);
      p.vy *= Math.exp(-dt * 3);
      c.globalAlpha = Math.min(1, f * 1.6);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x * T, p.y * T, (p.lado / 2) * T * (0.4 + 0.6 * f), 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    particulas = particulas.filter((p) => p.queda > 0);

    if (!opciones.muestra) {
      for (const l of letreros) {
        l.queda -= dt;
        const va = 1 - l.queda / l.dura;
        c.globalAlpha = Math.max(0, Math.min(1, (1 - va) * 3));
        // Entra de golpe y después flota.
        escribir(l.texto, l.x, Math.max(0.5, l.y - va * 0.9), 0.6 * (va < 0.12 ? 0.6 + va * 5 : 1.05), l.color);
      }
      c.globalAlpha = 1;
    }
    letreros = letreros.filter((l) => l.queda > 0);
  };
  pedido = requestAnimationFrame(cuadro);

  return () => {
    cancelAnimationFrame(pedido);
    vigia.disconnect();
  };
}
