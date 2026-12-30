/** El macaco de cada uno, dibujado. Lo usan la tele y el celu, así se ve igual en los dos. */

import { cara, type Aspecto } from '@asado/core';
import { T, caja, nuevoLienzo, trazo, type Pincel } from './pincel.js';

/** Lo que mide el dibujo, y a qué altura van los pies. */
export const [ANCHO, ALTO, PIES] = [116, 124, 120];

/** Cuánto sobresale cada gorro, en el orden de `GORROS`. */
const SOBRESALE = [0, 14, 22, 32, 14, 20, 34, 26];
export const altoGorro = (a: Aspecto): number => SOBRESALE[a.gorro]!;

const bola = (d: Pincel, x: number, y: number, rx: number, ry: number, color: string) => {
  d.fillStyle = color;
  d.beginPath();
  d.ellipse(x, y, rx, ry, 0, 0, 7);
  d.fill();
  d.stroke();
};

/** En el orden de `GORROS`. El borde de la cabeza está en -80. */
const PONER_GORRO: ((d: Pincel) => void)[] = [
  () => {},
  (d) => {
    bola(d, 3, -81, 33, 11, '#2b3a67');
    trazo(d, [3, -92, 6, -97]);
  },
  (d) => {
    d.fillStyle = '#3a2a22';
    caja(d, -20, -102, 40, 26, 9);
    d.fillStyle = '#c0392b';
    d.fillRect(-18, -86, 36, 7);
    bola(d, 0, -77, 43, 6, '#3a2a22');
  },
  (d) => {
    d.fillStyle = '#fff';
    for (const [x, y] of [[-15, -97], [15, -97], [0, -102]] as const) bola(d, x, y, 14, 12, '#fff');
    d.fillRect(-19, -99, 38, 14);
    d.fillStyle = '#f1f3f8';
    caja(d, -22, -89, 44, 15, 4);
  },
  (d) => {
    d.fillStyle = '#e23b3b';
    d.beginPath();
    d.arc(-2, -76, 26, Math.PI, 0);
    d.closePath();
    d.fill();
    d.stroke();
    d.fillStyle = '#b52626';
    caja(d, 6, -80, 38, 8, 4);
    bola(d, -2, -101, 3, 2, '#fff');
  },
  (d) => {
    trazo(d, [-24, -74, -28, -99, -13, -86, 0, -103, 13, -86, 28, -99, 24, -74], '#ffcb3d');
    d.lineWidth = 2;
    for (const [x, c] of [[-13, '#e0559b'], [0, '#3fa9f5'], [13, '#5fc45a']] as const) bola(d, x, -80, 3.5, 3.5, c);
  },
  (d) => {
    trazo(d, [-19, -76, 0, -110, 19, -76], '#a877f0');
    d.save();
    d.clip();
    d.strokeStyle = '#ffcb3d';
    d.lineWidth = 5;
    for (const y of [-76, -90, -104]) trazo(d, [-20, y, 20, y - 9]);
    d.restore();
    bola(d, 0, -111, 6, 5, '#ff5a4d');
  },
  (d) => {
    // Un morrón entero, encajado como si fuera un gorro.
    d.fillStyle = '#e23b3b';
    d.beginPath();
    d.moveTo(-27, -74);
    d.bezierCurveTo(-34, -102, -14, -102, 0, -95);
    d.bezierCurveTo(14, -102, 34, -102, 27, -74);
    d.closePath();
    d.fill();
    d.stroke();
    d.strokeStyle = '#ff9a8a';
    d.lineWidth = 3;
    trazo(d, [-20, -82, -19, -90]);
    for (const [ancho, color] of [[10, T], [5, '#4fae4a']] as const) {
      d.lineWidth = ancho;
      d.strokeStyle = color;
      trazo(d, [0, -96, 1, -101, 7, -104]);
    }
  },
];

/** En el orden de `EXTRAS`. Los que van `detras` se dibujan antes que el cuerpo. */
const PONER_EXTRA: { detras?: true; dibuja: (d: Pincel) => void }[] = [
  { dibuja: () => {} },
  {
    dibuja: (d) => {
      d.strokeStyle = T;
      d.lineWidth = 6;
      trazo(d, [38, -34, 47, -55]);
      d.strokeStyle = '#d5dbe8';
      d.lineWidth = 2.5;
      trazo(d, [38, -34, 47, -55]);
      d.strokeStyle = T;
      d.lineWidth = 4;
      bola(d, 36, -24, 13, 13, '#8a4b2a');
      bola(d, 36, -34, 9, 4, '#5fc45a');
    },
  },
  {
    dibuja: (d) => {
      d.lineWidth = 4;
      trazo(d, [38, -8, 38, -84]);
      d.lineWidth = 3;
      for (const [y, color] of [[-30, '#e23b3b'], [-42, '#ffd84a'], [-54, '#4fae4a'], [-66, '#f4efe2'], [-77, '#e23b3b']] as const) bola(d, 38, y, 9, 6.5, color);
    },
  },
  {
    detras: true,
    dibuja: (d) => {
      d.lineWidth = 2.5;
      trazo(d, [28, -28, 42, -52, 41, -74]);
      d.lineWidth = 4;
      trazo(d, [36, -69, 46, -69, 41, -77], '#ff5a4d');
      bola(d, 41, -94, 14, 18, '#ff5a4d');
      d.strokeStyle = '#ffc2bb';
      d.lineWidth = 3;
      trazo(d, [35, -97, 38, -104]);
    },
  },
  {
    detras: true,
    dibuja: (d) => {
      trazo(d, [-24, -66, -51, -8, -34, -13, -18, -5, 0, -11, 18, -5, 34, -13, 51, -8, 24, -66], '#c0392b');
    },
  },
  {
    dibuja: (d) => {
      d.translate(13, -20);
      d.rotate(-0.6);
      d.fillStyle = '#5a3420';
      d.fillRect(8, -4, 32, 8);
      d.strokeRect(8, -4, 32, 8);
      caja(d, 38, -6, 10, 12, 3);
      bola(d, 6, 0, 10, 10, '#d98b3a');
      bola(d, -8, 0, 13, 13, '#d98b3a');
      bola(d, -2, 0, 3, 3, T);
    },
  },
];

/** En el orden de `DETALLES`. */
const PONER_DETALLE: ((d: Pincel) => void)[] = [
  () => {},
  (d) => {
    d.lineWidth = 3;
    trazo(d, [-24, -55, 24, -55]);
    d.fillStyle = '#20243a';
    caja(d, -21, -58, 18, 14, 5);
    caja(d, 3, -58, 18, 14, 5);
    d.strokeStyle = '#9fd8ff';
    trazo(d, [-16, -48, -11, -54]);
    trazo(d, [8, -48, 13, -54]);
  },
  (d) => {
    d.fillStyle = '#2b1a12';
    d.strokeStyle = '#fff6e0';
    d.lineWidth = 2;
    d.beginPath();
    d.moveTo(0, -40);
    d.bezierCurveTo(8, -46, 14, -34, 25, -43);
    d.bezierCurveTo(22, -28, 6, -28, 0, -34);
    d.bezierCurveTo(-6, -28, -22, -28, -25, -43);
    d.bezierCurveTo(-14, -34, -8, -46, 0, -40);
    d.stroke();
    d.fill();
  },
  (d) => {
    d.lineWidth = 4;
    trazo(d, [-30, -29, 30, -29, 4, -9, -4, -9], '#e23b3b');
    d.fillStyle = '#fff';
    for (const [x, y] of [[-15, -24], [0, -24], [15, -24], [-7, -17], [7, -17]] as const) d.fillRect(x - 2, y - 2, 4, 4);
  },
  (d) => {
    d.lineWidth = 4;
    trazo(d, [0, -21, -19, -31, -19, -11], '#e0559b');
    trazo(d, [0, -21, 19, -31, 19, -11], '#e0559b');
    bola(d, 0, -21, 5, 5, '#ffcb3d');
  },
];

/** `nitido`: cuántos puntos por cada uno del dibujo, para verlo grande. */
export function macaco(aspecto: Aspecto, nitido = 1): HTMLCanvasElement {
  const { emoji, color } = cara(aspecto);
  const d = nuevoLienzo(ANCHO * nitido, ALTO * nitido);
  d.scale(nitido, nitido);
  d.translate(ANCHO / 2, PIES);
  d.lineJoin = 'round';
  d.strokeStyle = T;
  const extra = PONER_EXTRA[aspecto.extra]!;
  const agregar = (poner: (d: Pincel) => void) => {
    d.save();
    d.lineWidth = 4;
    poner(d);
    d.restore();
  };
  if (extra.detras) agregar(extra.dibuja);
  d.fillStyle = color;
  d.lineWidth = 5;
  caja(d, -24, -14, 19, 13, 5);
  caja(d, 5, -14, 19, 13, 5);
  caja(d, -31, -80, 62, 70, 22);
  d.textAlign = 'center';
  d.font = '42px sans-serif';
  // Sin esto el emoji sale transparente en algunos navegadores: hereda el color de relleno.
  d.fillStyle = '#000';
  d.fillText(emoji, 0, -32);
  agregar(PONER_DETALLE[aspecto.detalle]!);
  agregar(PONER_GORRO[aspecto.gorro]!);
  if (!extra.detras) agregar(extra.dibuja);
  return d.canvas;
}
