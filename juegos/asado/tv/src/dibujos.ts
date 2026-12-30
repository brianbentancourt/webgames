/** Los dibujos de la terraza. Lo que se repite se dibuja una sola vez: escribir emojis en cada cuadro es caro en una tele. */

import { PARRILLA, VISTA, type Aspecto, type Escena } from '@asado/core';
import { parrillero } from './fuego.js';
import { altoGorro, macaco } from './macaco.js';
import { T, caja, letrero, lienzo, nuevoLienzo, trazo } from './pincel.js';

export const [W, H, U] = [1920, 1080, 1920 / VISTA.ancho];
export const py = (y: number) => H - y * U;

export function pintarCielo(tela: HTMLCanvasElement): void {
  const d = lienzo(tela, W, H);
  const cielo = d.createLinearGradient(0, 0, 0, H);
  cielo.addColorStop(0, '#4b3a80');
  cielo.addColorStop(0.6, '#e0736a');
  cielo.addColorStop(1, '#ffc27a');
  d.fillStyle = cielo;
  d.fillRect(0, 0, W, H);
  d.fillStyle = '#6a3f73';
  for (let x = -30, i = 0; x < W; i++) {
    const w = 110 + ((i * 67) % 120);
    d.fillRect(x, 560 + ((i * 113) % 170), w, H);
    x += w + 6;
  }
}

/** Lo que no se mueve, dibujado una vez en tramos de una pantalla: un lienzo más grande no entra en algunas teles. */
export function pintarSuelo(suelo: HTMLElement, e: Escena): void {
  const tramos = Math.ceil(e.ancho / VISTA.ancho);
  const colores = ['#c96f5a', '#5b7fb0', '#7a9a63', '#8d6aa8'];
  suelo.replaceChildren(
    ...Array.from({ length: tramos }, (_, n) => {
      const d = nuevoLienzo(W, H);
      d.canvas.style.cssText = `left:${n * 100}%;width:calc(100% + 1px)`;
      d.translate(-n * W, 0);
      d.strokeStyle = T;
      e.terrazas.forEach((t, i) => {
        const [x, y, w] = [t.desde * U, py(t.techo), (t.hasta - t.desde) * U];
        d.lineWidth = 6;
        d.fillStyle = colores[i % 4]!;
        d.fillRect(x, y, w, H);
        d.strokeRect(x, y, w, H);
        for (let b = y + 75; b < H; b += 130) {
          for (let a = x + 40; a + 60 < x + w; a += 115) {
            d.fillStyle = Math.round(a * 7 + b) % 3 ? '#2a2547' : '#ffd479';
            d.fillRect(a, b, 56, 74);
            d.strokeRect(a, b, 56, 74);
          }
        }
        d.fillStyle = '#e8d3b0';
        d.fillRect(x, y, w, 26);
        d.strokeRect(x, y, w, 26);
      });
      for (const c of e.cornisas) {
        const [x, y, w] = [c.desde * U, py(c.techo), (c.hasta - c.desde) * U];
        d.lineWidth = 5;
        const n = Math.round(w / 28);
        for (let i = 0; i < n; i++) {
          d.fillStyle = i % 2 ? '#fff6e0' : '#ff5a4d';
          d.fillRect(x + (i * w) / n, y, w / n, 26);
        }
        d.strokeRect(x, y, w, 26);
      }
      parrillero(d, PARRILLA * U, py(e.terrazas.at(-1)!.techo));
      return d.canvas;
    }),
  );
}
export interface Retrato {
  cuerpo: HTMLCanvasElement;
  nombre: HTMLCanvasElement;
  /** Lo que sobresale el gorro: las empanadas y el nombre van más arriba. */
  gorro: number;
}
export function retratar(aspecto: Aspecto, nombre: string): Retrato {
  const l = nuevoLienzo(240, 40);
  // Los nombres largos se achican: el lienzo mide lo que miden doce letras.
  letrero(l, nombre, 120, 30, Math.min(25, 300 / nombre.length));
  return { cuerpo: macaco(aspecto), nombre: l.canvas, gorro: altoGorro(aspecto) };
}
/** De carne, de humita y de queso y cebolla: se distinguen, y valen todas lo mismo. */
export const empanadas = (
  [
    { masa: '#e9a94a', borde: '#a5651d', motas: null },
    { masa: '#ffd84a', borde: '#b07a12', motas: '#fff3b0' },
    { masa: '#f6e3bd', borde: '#b98d55', motas: '#c98bd0' },
  ] as const
).map(({ masa, borde, motas }) => {
  const d = nuevoLienzo(56, 44);
  d.translate(28, 26);
  d.strokeStyle = T;
  d.lineWidth = 4;
  d.fillStyle = masa;
  d.beginPath();
  d.moveTo(-21, 9);
  d.arc(0, 9, 21, Math.PI, 0);
  d.quadraticCurveTo(0, 19, -21, 9);
  d.fill();
  d.stroke();
  if (motas !== null) {
    d.fillStyle = motas;
    for (const [x, y] of [[-9, -2], [0, -6], [9, -2]] as const) d.fillRect(x - 2.5, y - 2.5, 5, 5);
  }
  d.strokeStyle = borde;
  d.lineWidth = 3;
  trazo(d, [-16, 8, -9, 4, -4, 9, 3, 5, 8, 9, 16, 6]);
  return d.canvas;
});
export const deGusto = (i: number): HTMLCanvasElement => empanadas[i % empanadas.length]!;
export const tanques = [false, true].map((lleno) => {
  const d = nuevoLienzo(150, 190);
  d.translate(75, 188);
  d.strokeStyle = T;
  d.lineWidth = 10;
  trazo(d, [-40, 0, -40, -50]);
  trazo(d, [40, 0, 40, -50]);
  d.lineWidth = 6;
  d.fillStyle = lleno ? '#7fd4ff' : '#aab3cf';
  caja(d, -58, -150, 116, 104, 14);
  trazo(d, [-64, -150, 0, -182, 64, -150], lleno ? '#3fa9f5' : '#6b7390');
  d.drawImage(empanadas[0]!, -28, -128);
  letrero(d, 'FRENÁ', 0, -60, 27);
  return d.canvas;
});

export const maceta = (() => {
  const d = nuevoLienzo(80, 90);
  d.translate(40, 84);
  d.strokeStyle = T;
  d.lineWidth = 5;
  for (const [x, y] of [[-14, -58], [14, -58], [0, -68]] as const) {
    d.fillStyle = '#5fc45a';
    d.beginPath();
    d.arc(x, y, 13, 0, 7);
    d.fill();
    d.stroke();
  }
  d.fillStyle = '#c9603a';
  trazo(d, [-22, -40, 22, -40, 15, 0, -15, 0], '#c9603a');
  caja(d, -28, -52, 56, 14, 4);
  return d.canvas;
})();

export const paloma = [0, 1].map((ala) => {
  const d = nuevoLienzo(90, 80);
  d.translate(45, 74);
  d.strokeStyle = T;
  d.lineWidth = 5;
  trazo(d, [-6, 0, -6, -14]);
  trazo(d, [8, 0, 8, -14]);
  d.fillStyle = '#8b93ad';
  trazo(d, [-22, -26, -42, -14, -20, -12], '#6b7390');
  d.beginPath();
  d.ellipse(0, -26, 27, 17, 0, 0, 7);
  d.fill();
  d.stroke();
  d.beginPath();
  d.arc(23, -46, 13, 0, 7);
  d.fill();
  d.stroke();
  trazo(d, [34, -49, 44, -43, 33, -41], '#ffcb3d');
  trazo(d, ala ? [-14, -30, -20, -66, 10, -32] : [-14, -30, -8, -10, 12, -28], '#c9cfe0');
  d.fillStyle = '#ff5a4d';
  d.beginPath();
  d.arc(26, -49, 4, 0, 7);
  d.fill();
  return d.canvas;
});
