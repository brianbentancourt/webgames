/**
 * La pista, dibujada en un canvas. Lo que no se mueve (piso y paredes) se pinta una
 * vez y se guarda; en cada cuadro solo se dibuja lo que cambia. Las medidas van en
 * casillas y se multiplican por `T`, el lado de una casilla en la pantalla.
 */

import {
  ALTO,
  ANCHO,
  NOMBRE_PODER,
  REGLAS,
  celda,
  personaje,
  type Mapa,
  type Suceso,
} from '@rebote/core';
import type { BalaVista, Cinta, TanqueVisto } from './cinta.js';
import { definicion } from './definicion.js';

interface Paleta {
  piso: [string, string];
  tope: string;
  frente: string;
  brillo: string;
}

/** Una por mapa: piso oscuro para que las balas se vean de lejos. */
const PALETAS: Paleta[] = [
  { piso: ['#23443c', '#274b42'], tope: '#7cc98a', frente: '#3b7a52', brillo: '#a5e2ad' },
  { piso: ['#2b3357', '#30395f'], tope: '#f2b84b', frente: '#a56f27', brillo: '#ffd88a' },
  { piso: ['#3b352f', '#423b34'], tope: '#b4bcc8', frente: '#69727f', brillo: '#dde3ea' },
  { piso: ['#363829', '#3d3f2e'], tope: '#c99f6d', frente: '#7c5937', brillo: '#e8c598' },
  { piso: ['#35243d', '#432e4c'], tope: '#e58cb2', frente: '#93446a', brillo: '#ffbdd6' },
  { piso: ['#1f3a4c', '#234256'], tope: '#6cc1de', frente: '#2c7796', brillo: '#a6e3f7' },
];

const LETRA = `ui-rounded, 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif`;
const EMOJI = `'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif`;
/** El tanque se dibuja un poco más grande que lo que choca: se ve mejor de lejos y perdona. */
const AUMENTO = 1.14;
/** La parte de abajo de la pared es la que mira para acá. */
const FRENTE = 0.28;

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Cuánto le queda, en segundos, y cuánto duraba. */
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

/** Siempre el mismo número para la misma casilla: el piso no cambia de lugar solo. */
const azarFijo = (x: number, y: number, n: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** `roundRect` no está en teles viejas. */
function redondo(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k);
  c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k);
  c.arcTo(x, y, x + w, y, k);
  c.closePath();
}

const lienzo = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.ceil(w));
  el.height = Math.max(1, Math.ceil(h));
  return [el, el.getContext('2d')!];
};

export interface OpcionesEscena {
  /** Cada cosa que pasa, en el momento en que se ve. */
  alPasar?: (s: Suceso) => void;
  /** Los nombres bien grandes, para que cada uno se encuentre. */
  presentar?: () => boolean;
  /** Sin nombres ni letreros: la muestra de la sala. */
  muestra?: boolean;
}

export function crearEscena(tela: HTMLCanvasElement, cinta: Cinta, opciones: OpcionesEscena): () => void {
  // Sin transparencia: el fondo tapa todo, y así la pantalla la mezcla más rápido.
  const c = tela.getContext('2d', { alpha: false })!;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Con qué parte de la definición se hizo la tela. */
  let parte = 0;
  let T = 0;
  let pedido = 0;
  let antes = performance.now();
  let corte = cinta.corte;

  let fondo: HTMLCanvasElement | null = null;
  let fondoDe: Mapa | null = null;
  let quemados = lienzo(1, 1);
  const sellos = new Map<string, HTMLCanvasElement>();

  let particulas: Particula[] = [];
  let letreros: Letrero[] = [];
  const estelas = new Map<number, { x: number; y: number }[]>();
  const ruedas = new Map<number, { x: number; y: number; n: number }>();
  let sacudon = 0;

  /* Medidas ---------------------------------------------------------------- */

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
    quemados = lienzo(tela.width, tela.height);
    fondo = null;
  };
  const vigia = new ResizeObserver(medir);
  vigia.observe(tela.parentElement!);
  medir();

  /* Lo que no se mueve ------------------------------------------------------ */

  const pared = (d: CanvasRenderingContext2D, mapa: Mapa, x: number, y: number, p: Paleta) => {
    const abajo = celda(mapa, x, y + 1) !== '#';
    d.fillStyle = p.tope;
    d.fillRect(x * T, y * T, T + 0.5, T + 0.5);
    // El brillo va solo en los bordes de afuera.
    d.fillStyle = p.brillo;
    const b = T * 0.07;
    if (celda(mapa, x, y - 1) !== '#') d.fillRect(x * T, y * T, T + 0.5, b);
    if (celda(mapa, x - 1, y) !== '#') d.fillRect(x * T, y * T, b, T + 0.5);
    if (abajo) {
      d.fillStyle = p.frente;
      d.fillRect(x * T, (y + 1 - FRENTE) * T, T + 0.5, FRENTE * T + 0.5);
      d.fillStyle = 'rgba(0,0,0,0.18)';
      d.fillRect(x * T, (y + 1 - 0.07) * T, T + 0.5, 0.07 * T + 0.5);
    }
  };

  const ladrillo = (d: CanvasRenderingContext2D, x: number, y: number) => {
    const m = T * 0.04;
    d.fillStyle = '#5b2a1c';
    d.fillRect(x * T + m, y * T + m, T - 2 * m, T - 2 * m);
    // Tres hiladas trabadas: que se note que esto se rompe.
    for (let f = 0; f < 3; f++) {
      const alto = (T - 2 * m) / 3;
      const cortes = f % 2 === 0 ? [0, 0.5, 1] : [0, 0.25, 0.75, 1];
      for (let i = 0; i + 1 < cortes.length; i++) {
        const w = (cortes[i + 1]! - cortes[i]!) * (T - 2 * m);
        d.fillStyle = ['#e07a4f', '#d56a41', '#ea8a5e'][(f + i + x + y) % 3]!;
        redondo(d, x * T + m + cortes[i]! * (T - 2 * m) + T * 0.02, y * T + m + f * alto + T * 0.02, w - T * 0.04, alto - T * 0.04, T * 0.04);
        d.fill();
      }
    }
  };

  const barril = (d: CanvasRenderingContext2D, x: number, y: number) => {
    const cx = (x + 0.5) * T;
    const cy = (y + 0.5) * T;
    const disco = (r: number, color: string, dy = 0) => {
      d.fillStyle = color;
      d.beginPath();
      d.arc(cx, cy + dy * T, r * T, 0, Math.PI * 2);
      d.fill();
    };
    disco(0.43, 'rgba(0,0,0,0.35)', 0.07);
    disco(0.42, '#8f1f17', 0.03);
    disco(0.4, '#e0392b');
    disco(0.3, '#b32a1f');
    disco(0.26, '#ffcb3d');
    estampar(d, '🔥', cx, cy, 0.34);
  };

  const pintarFondo = (mapa: Mapa, p: Paleta) => {
    const [el, d] = lienzo(tela.width, tela.height);
    for (let y = 0; y < ALTO; y++) {
      for (let x = 0; x < ANCHO; x++) {
        d.fillStyle = p.piso[(x + y) % 2]!;
        d.fillRect(x * T, y * T, T + 0.5, T + 0.5);
        if (azarFijo(x, y, 1) > 0.82) {
          d.fillStyle = 'rgba(255,255,255,0.05)';
          d.beginPath();
          d.arc((x + azarFijo(x, y, 2)) * T, (y + azarFijo(x, y, 3)) * T, T * (0.04 + azarFijo(x, y, 4) * 0.06), 0, Math.PI * 2);
          d.fill();
        }
      }
    }
    d.drawImage(quemados[0], 0, 0);
    // La sombra de todo lo que tiene altura cae para abajo y a la derecha.
    d.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 0; i < mapa.length; i++) {
      if (mapa[i] === '#' || mapa[i] === '+') d.fillRect(((i % ANCHO) + 0.1) * T, (Math.floor(i / ANCHO) + 0.16) * T, T, T);
    }
    for (let i = 0; i < mapa.length; i++) {
      const x = i % ANCHO;
      const y = Math.floor(i / ANCHO);
      if (mapa[i] === '#') pared(d, mapa, x, y, p);
      else if (mapa[i] === '+') ladrillo(d, x, y);
      else if (mapa[i] === 'o') barril(d, x, y);
    }
    fondo = el;
    fondoDe = mapa;
  };

  const quemar = (x: number, y: number, r: number) => {
    const d = quemados[1];
    const g = d.createRadialGradient(x * T, y * T, 0, x * T, y * T, r * T);
    g.addColorStop(0, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g;
    d.fillRect((x - r) * T, (y - r) * T, 2 * r * T, 2 * r * T);
    fondo = null;
  };

  /* Sellos: lo que se repite en cada cuadro se pinta una sola vez ------------- */

  const sello = (clave: string, lado: number, pintar: (d: CanvasRenderingContext2D, medio: number) => void): HTMLCanvasElement => {
    const hecho = sellos.get(clave);
    if (hecho) return hecho;
    const [el, d] = lienzo(lado * T, lado * T);
    pintar(d, el.width / 2);
    sellos.set(clave, el);
    return el;
  };

  /** Un emoji centrado de verdad: cada sistema los apoya a otra altura. */
  function estampar(d: CanvasRenderingContext2D, emoji: string, x: number, y: number, lado: number): void {
    const s = sello(`emoji:${emoji}:${lado}`, lado * 1.5, (e, m) => {
      e.font = `${lado * T}px ${EMOJI}`;
      e.textAlign = 'center';
      e.textBaseline = 'alphabetic';
      const caja = e.measureText(emoji);
      e.fillText(emoji, m, m + (caja.actualBoundingBoxAscent - caja.actualBoundingBoxDescent) / 2);
    });
    d.drawImage(s, x - s.width / 2, y - s.height / 2);
  }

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

  /* Tanques ------------------------------------------------------------------ */

  const casco = (asiento: number, poder: TanqueVisto['poder']) =>
    sello(`casco:${asiento}:${poder === 'triple' || poder === 'metralla' ? poder : ''}`, 1.7, (d, m) => {
      const { color } = personaje(asiento);
      d.translate(m, m);
      d.scale(AUMENTO, AUMENTO);
      const borde = '#14161f';
      const pieza = (x: number, y: number, w: number, h: number, r: number, relleno: string) => {
        redondo(d, x * T, y * T, w * T, h * T, r * T);
        d.lineWidth = T * 0.05;
        d.strokeStyle = borde;
        d.stroke();
        d.fillStyle = relleno;
        d.fill();
      };
      // Orugas.
      pieza(-0.38, -0.36, 0.76, 0.2, 0.08, '#3a3f4d');
      pieza(-0.38, 0.16, 0.76, 0.2, 0.08, '#3a3f4d');
      // Cañones: uno, tres abiertos o dos gordos.
      const angulos = poder === 'triple' ? [-0.38, 0.38, 0] : [0];
      for (const a of angulos) {
        d.save();
        d.rotate(a);
        if (poder === 'metralla') {
          pieza(0.1, -0.17, 0.44, 0.13, 0.03, '#ffcb3d');
          pieza(0.1, 0.04, 0.44, 0.13, 0.03, '#ffcb3d');
        } else {
          pieza(0.1, -0.08, 0.44, 0.16, 0.04, color);
          pieza(0.46, -0.11, 0.12, 0.22, 0.04, color);
        }
        d.restore();
      }
      pieza(-0.34, -0.24, 0.66, 0.48, 0.12, color);
      d.fillStyle = 'rgba(255,255,255,0.22)';
      redondo(d, -0.3 * T, -0.21 * T, 0.58 * T, 0.14 * T, 0.07 * T);
      d.fill();
    });

  const tanque = (t: TanqueVisto, ahora: number, nombre: string, corona: boolean) => {
    const px = t.x * T;
    const py = t.y * T;
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.beginPath();
    c.ellipse(px + 0.06 * T, py + 0.12 * T, 0.42 * T, 0.38 * T, 0, 0, Math.PI * 2);
    c.fill();

    // Titila mientras no le entra nada.
    c.globalAlpha = t.inmune && Math.floor(ahora / 110) % 2 === 0 ? 0.45 : 1;
    const dibujo = casco(t.asiento, t.poder);
    c.save();
    c.translate(px, py);
    c.rotate(t.a);
    c.drawImage(dibujo, -dibujo.width / 2, -dibujo.height / 2);
    c.scale(AUMENTO, AUMENTO);
    // Los dientes de las orugas corren con lo que anduvo.
    const r = ruedas.get(t.asiento) ?? { x: t.x, y: t.y, n: 0 };
    const anduvo = Math.hypot(t.x - r.x, t.y - r.y);
    if (anduvo < 1) r.n = (r.n + anduvo) % 0.15;
    r.x = t.x;
    r.y = t.y;
    ruedas.set(t.asiento, r);
    c.fillStyle = 'rgba(0,0,0,0.45)';
    for (let k = 0; k < 5; k++) {
      const x = (0.34 - k * 0.15 - r.n) * T;
      if (x < -0.36 * T) continue;
      c.fillRect(x, -0.35 * T, 0.045 * T, 0.18 * T);
      c.fillRect(x, 0.17 * T, 0.045 * T, 0.18 * T);
    }
    c.restore();

    // La torreta no gira: la cara siempre se lee.
    c.fillStyle = '#14161f';
    c.beginPath();
    c.arc(px, py, 0.33 * T, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff6e0';
    c.beginPath();
    c.arc(px, py, 0.29 * T, 0, Math.PI * 2);
    c.fill();
    estampar(c, personaje(t.asiento).emoji, px, py, 0.42);
    c.globalAlpha = 1;

    if (t.poder === 'escudo' || t.inmune) {
      const late = 0.58 + Math.sin(ahora / 130) * 0.02;
      c.lineWidth = T * 0.06;
      c.strokeStyle = t.poder === 'escudo' ? '#7ff0ff' : 'rgba(255,255,255,0.6)';
      c.beginPath();
      c.arc(px, py, late * T, 0, Math.PI * 2);
      c.stroke();
      if (t.poder === 'escudo') {
        c.fillStyle = 'rgba(127,240,255,0.18)';
        c.fill();
      }
    }
    if (t.poder === 'turbo' && anduvo > 0.002 && particulas.length < 260) {
      chispa(t.x - Math.cos(t.a) * 0.4, t.y - Math.sin(t.a) * 0.4, t.a + Math.PI, 1.6, 0.22, '#ffcb3d', 0.12);
    }

    if (!opciones.muestra) {
      const grande = opciones.presentar?.() ?? false;
      if (grande) {
        const salta = Math.abs(Math.sin(ahora / 260)) * 0.18;
        c.lineWidth = T * 0.07;
        c.strokeStyle = personaje(t.asiento).color;
        c.beginPath();
        c.arc(px, py, (0.68 + salta) * T, 0, Math.PI * 2);
        c.stroke();
        // Contra el borde de arriba, el nombre va abajo.
        const abajo = t.y < 1.9;
        escribir(nombre, t.x, abajo ? t.y + 1.05 + salta : t.y - 0.95 - salta, 0.6, personaje(t.asiento).color);
      } else {
        const arriba = t.y > 1;
        if (corona) estampar(c, '👑', px, py + (arriba ? -0.62 + Math.sin(ahora / 200) * 0.03 : 0.7) * T, 0.42);
        else escribir(nombre, t.x, arriba ? t.y - 0.7 : t.y + 0.74, 0.34, '#fff6e0');
      }
    }
  };

  /* Balas -------------------------------------------------------------------- */

  const bala = (b: BalaVista) => {
    const { color } = personaje(b.de);
    const cola = estelas.get(b.id) ?? [];
    cola.push({ x: b.x, y: b.y });
    if (cola.length > 12) cola.shift();
    estelas.set(b.id, cola);
    c.lineCap = 'round';
    c.strokeStyle = b.pico ? '#ff5a4d' : color;
    for (let i = 1; i < cola.length; i++) {
      c.globalAlpha = (i / cola.length) * 0.7;
      c.lineWidth = (i / cola.length) * 0.2 * T;
      c.beginPath();
      c.moveTo(cola[i - 1]!.x * T, cola[i - 1]!.y * T);
      c.lineTo(cola[i]!.x * T, cola[i]!.y * T);
      c.stroke();
    }
    c.globalAlpha = 1;
    // La que ya picó le pega a cualquiera, y se nota: se pone colorada.
    const dibujo = sello(`bala:${b.de}:${b.pico}`, 0.7, (d, m) => {
      const g = d.createRadialGradient(m, m, 0, m, m, m);
      g.addColorStop(0, b.pico ? 'rgba(255,90,77,0.85)' : `${color}cc`);
      g.addColorStop(1, `${b.pico ? '#ff5a4d' : color}00`);
      d.fillStyle = g;
      d.fillRect(0, 0, 2 * m, 2 * m);
      const disco = (r: number, relleno: string) => {
        d.fillStyle = relleno;
        d.beginPath();
        d.arc(m, m, r * T, 0, Math.PI * 2);
        d.fill();
      };
      disco(0.17, '#14161f');
      disco(0.135, b.pico ? '#ff5a4d' : color);
      disco(0.085, '#ffffff');
    });
    c.drawImage(dibujo, b.x * T - dibujo.width / 2, b.y * T - dibujo.height / 2);
  };

  /* Lo que salta ------------------------------------------------------------- */

  function chispa(x: number, y: number, a: number, v: number, dura: number, color: string, lado: number): void {
    particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, queda: dura, dura, color, lado });
  }

  const reventar = (x: number, y: number, cuantas: number, fuerza: number, colores: string[]) => {
    for (let i = 0; i < cuantas; i++) {
      const v = fuerza * (0.3 + Math.random() * 0.9);
      chispa(x, y, Math.random() * Math.PI * 2, v, 0.35 + Math.random() * 0.45, colores[i % colores.length]!, 0.08 + Math.random() * 0.16);
    }
  };
  const anillo = (x: number, y: number, hasta: number, color: string, dura = 0.4) =>
    particulas.push({ x, y, vx: 0, vy: 0, queda: dura, dura, color, lado: 0, anillo: hasta });
  const decir = (x: number, y: number, texto: string, color: string, dura = 1.3) =>
    letreros.push({ x, y, texto, color, queda: dura, dura });

  const pasar = (s: Suceso) => {
    switch (s.t) {
      case 'tiro':
        chispa(s.x, s.y, 0, 0, 0.08, '#fff3b0', 0.4);
        break;
      case 'pica':
        for (let i = 0; i < 5; i++) chispa(s.x, s.y, Math.random() * 6.3, 2.5, 0.2, '#fff3b0', 0.07);
        break;
      case 'choque':
        reventar(s.x, s.y, 7, 2.4, ['#fff6e0', '#ffcb3d']);
        break;
      case 'ladrillo':
        reventar(s.x, s.y, 12, 3, ['#e07a4f', '#b9532f', '#ea8a5e']);
        break;
      case 'barril':
        reventar(s.x, s.y, 34, 6.5, ['#ffcb3d', '#ff7a3c', '#e0392b', '#6b6f7a']);
        anillo(s.x, s.y, REGLAS.barril, '#ffcb3d', 0.45);
        chispa(s.x, s.y, 0, 0, 0.16, '#fff6e0', 2.4);
        quemar(s.x, s.y, 1.5);
        sacudon = Math.max(sacudon, 0.22);
        break;
      case 'escudo':
        anillo(s.x, s.y, 0.95, '#7ff0ff', 0.3);
        break;
      case 'caja':
        anillo(s.x, s.y, 0.8, '#ffcb3d', 0.35);
        decir(s.x, s.y - 0.7, `${NOMBRE_PODER[s.poder].emoji} ${NOMBRE_PODER[s.poder].nombre}`, '#ffcb3d', 1);
        break;
      case 'vuelve':
        anillo(s.x, s.y, 1, personaje(s.quien).color, 0.5);
        break;
      case 'roto': {
        const { color } = personaje(s.quien);
        reventar(s.x, s.y, 26, 5, [color, '#ff7a3c', '#ffcb3d', '#4a4f5c']);
        anillo(s.x, s.y, 1.2, color, 0.4);
        chispa(s.x, s.y, 0, 0, 0.12, '#fff6e0', 1.3);
        quemar(s.x, s.y, 0.8);
        sacudon = Math.max(sacudon, 0.1);
        const autor = personaje(s.de).color;
        if (s.quien === s.de) decir(s.x, s.y - 0.5, s.puntos < 0 ? `${s.puntos} ¡en contra!` : '¡en contra!', '#ff8a75', 1.6);
        else {
          const como = s.corona ? ' 👑' : s.como === 'rebote' ? ' ¡de rebote!' : s.como === 'barril' ? ' ¡bum!' : '';
          decir(s.x, s.y - 0.5, `+${s.puntos}${como}`, autor, como === '' ? 1.1 : 1.6);
        }
        break;
      }
    }
    if (particulas.length > 320) particulas = particulas.slice(-320);
    opciones.alPasar?.(s);
  };

  /* Cada cuadro --------------------------------------------------------------- */

  const cajas = (ahora: number) => {
    for (const [id, x, y, poder] of cinta.mesa!.cajas) {
      const px = (x / 100) * T;
      const py = (y / 100) * T;
      const sube = Math.sin(ahora / 240 + id) * 0.05;
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.beginPath();
      c.ellipse(px, py + 0.32 * T, (0.3 - sube) * T, 0.12 * T, 0, 0, Math.PI * 2);
      c.fill();
      const dibujo = sello(`caja:${poder}`, 1.2, (d, m) => {
        const l = 0.72 * T;
        redondo(d, m - l / 2, m - l / 2, l, l, 0.12 * T);
        d.lineWidth = T * 0.06;
        d.strokeStyle = '#14161f';
        d.stroke();
        d.fillStyle = '#ffcb3d';
        d.fill();
        // Oscura por dentro: los dibujos son casi todos amarillos.
        redondo(d, m - 0.42 * l, m - 0.42 * l, 0.84 * l, 0.84 * l, 0.08 * T);
        d.fillStyle = '#2b2350';
        d.fill();
        estampar(d, NOMBRE_PODER[poder].emoji, m, m, 0.42);
      });
      c.drawImage(dibujo, px - dibujo.width / 2, py - dibujo.height / 2 - (0.08 + sube) * T);
    }
  };

  const cuadro = (ahora: number) => {
    pedido = requestAnimationFrame(cuadro);
    const paso = ahora - antes;
    const dt = Math.min(0.05, Math.max(0, paso / 1000));
    antes = ahora;
    if (T === 0 || cinta.mesa === null) return;

    const { tanques, balas, sucesos } = cinta.en(ahora);
    // Se mide peleando: en la cuenta regresiva cualquier tele llega.
    if (balas.length > 0) definicion.paso(paso);
    if (parte !== definicion.parte) medir();
    if (corte !== cinta.corte) {
      corte = cinta.corte;
      quemados = lienzo(tela.width, tela.height);
      fondo = null;
      particulas = [];
      letreros = [];
      estelas.clear();
    }
    sucesos.forEach(pasar);

    const { mapa, numeroMapa, jugadores } = cinta.mesa;
    if (fondo === null || fondoDe !== mapa) pintarFondo(mapa, PALETAS[numeroMapa % PALETAS.length]!);

    c.setTransform(1, 0, 0, 1, 0, 0);
    if (sacudon > 0.005 && !quieto) {
      c.translate((Math.random() - 0.5) * 2 * sacudon * T, (Math.random() - 0.5) * 2 * sacudon * T);
      sacudon *= Math.exp(-dt * 9);
    }
    c.drawImage(fondo!, 0, 0);
    cajas(ahora);
    for (const t of [...tanques].sort((a, b) => a.y - b.y)) {
      const j = jugadores[t.asiento];
      tanque(t, ahora, j?.nombre ?? '', j?.corona ?? false);
    }

    const vivas = new Set(balas.map((b) => b.id));
    for (const id of estelas.keys()) if (!vivas.has(id)) estelas.delete(id);
    balas.forEach(bala);

    for (const p of particulas) {
      p.queda -= dt;
      const f = Math.max(0, p.queda / p.dura);
      if (p.anillo !== undefined) {
        c.globalAlpha = f;
        c.lineWidth = T * 0.14 * f;
        c.strokeStyle = p.color;
        c.beginPath();
        c.arc(p.x * T, p.y * T, p.anillo * T * (1 - f * f), 0, Math.PI * 2);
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
      c.arc(p.x * T, p.y * T, (p.lado / 2) * T * (0.4 + 0.6 * f), 0, Math.PI * 2);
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
        const alto = 0.62 * (va < 0.12 ? 0.6 + va * 5 : 1.05);
        escribir(l.texto, l.x, Math.max(0.5, l.y - va * 0.9), alto, l.color);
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
