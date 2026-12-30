/**
 * El fuego y el parrillero. La llama se calcula en una grilla chica y se agranda: el
 * navegador la suaviza solo, y así alcanza para una tele lenta. Es una sola para el
 * marcador y la parrilla, y se achica con el tiempo que queda.
 */

import { T, caja, nuevoLienzo, trazo, type Pincel } from './pincel.js';

const [FW, FH] = [80, 64];
/** 30 veces por segundo alcanza: el fuego no necesita más. */
const CADA_MS = 32;

/** Ruido que se repite en los bordes: con dos copias corriendo a distinta velocidad salen las lenguas. */
const R = 128;
const ruido = (() => {
  const suma = new Float32Array(R * R);
  for (const [celdas, peso] of [[8, 0.55], [16, 0.3], [32, 0.15]] as const) {
    const azar = Float32Array.from({ length: celdas * celdas }, () => Math.random());
    const punto = (x: number, y: number) => azar[(y % celdas) * celdas + (x % celdas)]!;
    const suave = (f: number) => f * f * (3 - 2 * f);
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < R; x++) {
        const [gx, gy] = [(x * celdas) / R, (y * celdas) / R];
        const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
        const [fx, fy] = [suave(gx - ix), suave(gy - iy)];
        const arriba = punto(ix, iy) * (1 - fx) + punto(ix + 1, iy) * fx;
        const abajo = punto(ix, iy + 1) * (1 - fx) + punto(ix + 1, iy + 1) * fx;
        suma[y * R + x]! += (arriba * (1 - fy) + abajo * fy) * peso;
      }
    }
  }
  return suma;
})();

/** Del borde al corazón de la llama: rojo que se esfuma, naranja, amarillo, casi blanco. */
const CALOR = (() => {
  const pasos: [calor: number, r: number, g: number, b: number, a: number][] = [
    [0, 120, 10, 0, 0], [0.12, 190, 30, 5, 0.55], [0.3, 240, 80, 10, 0.92], [0.55, 255, 150, 25, 1], [0.8, 255, 215, 85, 1], [1, 255, 248, 205, 1],
  ];
  const tabla = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const c = i / 255;
    const k = Math.max(1, pasos.findIndex((p) => p[0] >= c));
    const [a, b] = [pasos[k - 1]!, pasos[k]!];
    const f = (c - a[0]) / (b[0] - a[0]);
    for (let q = 0; q < 4; q++) tabla[i * 4 + q] = (a[q + 1]! + (b[q + 1]! - a[q + 1]!) * f) * (q === 3 ? 255 : 1);
  }
  return new Uint32Array(tabla.buffer);
})();

/** Una mancha que se esfuma hacia los bordes. */
function mancha(color: string, lado = 128): HTMLCanvasElement {
  const d = nuevoLienzo(lado, lado);
  const m = lado / 2;
  const luz = d.createRadialGradient(m, m, 0, m, m, m);
  luz.addColorStop(0, `rgba(${color},1)`);
  luz.addColorStop(0.4, `rgba(${color},.42)`);
  luz.addColorStop(1, `rgba(${color},0)`);
  d.fillStyle = luz;
  d.fillRect(0, 0, lado, lado);
  return d.canvas;
}

/** Dónde se apoya el fuego, contando desde el piso: arriba de las cabezas se sigue viendo. */
const MESADA = -52;
const REJILLA = MESADA - 56;

export class Fuego {
  private readonly tela = nuevoLienzo(FW, FH);
  private readonly puntos = this.tela.createImageData(FW, FH);
  private readonly colores = new Uint32Array(this.puntos.data.buffer);
  private readonly resplandor = mancha('255,140,40');
  private readonly humo = mancha('70,62,80', 64);
  private readonly delante = lenaYComida();
  private ultimo = -Infinity;
  /** De 0 (apagado) a 1. */
  private fuerza = 1;

  /** `queda`: de 0 a 1. Dice si la llama cambió. */
  avanzar(ahora: number, queda: number): boolean {
    if (ahora - this.ultimo < CADA_MS) return false;
    this.ultimo = ahora;
    this.fuerza = queda <= 0 ? 0 : 0.42 + 0.58 * Math.min(1, queda);
    const alto = this.fuerza;
    const s = ahora / 1000;
    const [corre1, corre2] = [Math.floor(s * 62), Math.floor(s * 118)];
    for (let y = 0; y < FH; y++) {
      const v = 1 - (y + 0.5) / FH;
      const lengua = Math.min(1, 0.25 + v * 2.6) * 2.3;
      const angosto = 1.04 - v * 0.62;
      // Abajo se cierra: si no, en el marcador la llama termina cortada a cuchillo.
      const base = Math.max(0, 0.2 - v) * 5;
      const [f1, f2] = [((y + corre1) % R) * R, (((y * 2 + corre2) | 0) % R) * R];
      for (let x = 0; x < FW; x++) {
        const n1 = ruido[f1 + ((x + 7) % R)]!;
        const n2 = ruido[f2 + ((x * 2 + 41) % R)]!;
        const u = ((x + 0.5) / FW) * 2 - 1 + (n1 - 0.5) * v * 0.9;
        const lado = Math.abs(u) / angosto;
        const calor = alto === 0 ? 0 : 1.12 - lado * lado * lado * 1.25 - base * lado * lado * 1.6 - (v / alto) * 1.12 + (n1 * 0.6 + n2 * 0.4 - 0.5) * lengua;
        this.colores[y * FW + x] = CALOR[calor <= 0 ? 0 : calor >= 1 ? 255 : (calor * 255) | 0]!;
      }
    }
    this.tela.putImageData(this.puntos, 0, 0);
    return true;
  }

  enMarcador(d: Pincel): void {
    d.clearRect(0, 0, d.canvas.width, d.canvas.height);
    d.drawImage(this.tela.canvas, 0, 0, FW, FH, 0, 0, d.canvas.width, d.canvas.height);
  }

  enParrilla(d: Pincel, x: number, y: number, ahora: number): void {
    const f = this.fuerza;
    const tiembla = 0.86 + 0.14 * ruido[Math.floor(ahora / 28) % (R * R)]! * 2;
    d.save();
    d.translate(x, y);
    // Humo por la chimenea: cuanto menos fuego, más oscuro.
    for (let i = 0; i < 6; i++) {
      const sube = (ahora / 4200 + i / 6) % 1;
      const lado = 46 + sube * 90;
      d.globalAlpha = (1 - sube) * Math.min(1, sube * 6) * (0.75 - f * 0.3);
      d.drawImage(this.humo, Math.sin(sube * 5 + i) * 14 + sube * 46 - lado / 2, -300 - sube * 190 - lado / 2, lado, lado);
    }
    // La luz del fuego: en las paredes de adentro y, más floja, afuera.
    d.globalCompositeOperation = 'lighter';
    d.globalAlpha = (0.12 + f * 0.6) * tiembla;
    d.drawImage(this.resplandor, -92, MESADA - 128, 184, 136);
    d.globalAlpha = f * 0.3 * tiembla;
    d.drawImage(this.resplandor, -250, MESADA - 240, 500, 400);
    d.globalCompositeOperation = 'source-over';
    d.globalAlpha = 1;
    d.drawImage(this.tela.canvas, -84, MESADA - 128, 168, 130);
    d.drawImage(this.delante, -100, MESADA - 90);
    if (f > 0) {
      // Las brasas laten, cada una a su ritmo.
      d.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) {
        d.globalAlpha = (0.35 + 0.3 * Math.sin(ahora / (260 + i * 37) + i * 2)) * (0.4 + f * 0.6);
        d.drawImage(this.resplandor, -86 + i * 19, MESADA - 17, 24, 18);
      }
      // Chispas.
      d.fillStyle = '#ffd27a';
      for (let i = 0; i < 12; i++) {
        const sube = (ahora / (1100 + (i % 4) * 260) + i * 0.618) % 1;
        const vuelta = Math.floor(ahora / (1100 + (i % 4) * 260) + i * 0.618);
        const desde = ruido[(vuelta * 53 + i * 911) % (R * R)]! * 2 - 1;
        d.globalAlpha = (1 - sube) * f;
        const lado = 4.5 - sube * 2.5;
        d.fillRect(desde * 130 + Math.sin(sube * 9 + i) * 12, MESADA - 20 - sube * (110 + f * 70), lado, lado);
      }
    }
    d.restore();
  }
}

/** Lo que tapa a la llama: los leños, la rejilla y la comida. */
function lenaYComida(): HTMLCanvasElement {
  const d = nuevoLienzo(200, 100);
  d.translate(100, 90);
  d.lineJoin = d.lineCap = 'round';
  // Leños cruzados, con la parte de abajo encendida.
  for (const [x1, y1, x2, y2] of [[-70, -5, -8, -17], [70, -5, 6, -18], [-40, -4, 44, -8]] as const) {
    for (const [ancho, color, baja] of [[17, T, 0], [11, '#4a2c1e', 0], [4, '#ff6a1f', 3], [1.5, '#ffd27a', 3.5]] as const) {
      d.lineWidth = ancho;
      d.strokeStyle = color;
      trazo(d, [x1, y1 + baja, x2, y2 + baja]);
    }
  }
  const alto = REJILLA - MESADA;
  d.strokeStyle = T;
  d.lineWidth = 7;
  trazo(d, [-88, alto, 88, alto]);
  d.strokeStyle = '#6b7390';
  d.lineWidth = 2.5;
  trazo(d, [-87, alto - 1, 87, alto - 1]);
  d.strokeStyle = T;
  d.lineWidth = 3.5;
  // De un lado la carne: un costillar y un chorizo.
  d.fillStyle = '#8f3d24';
  caja(d, -80, alto - 23, 48, 20, 8);
  d.fillStyle = '#f0d9b5';
  for (let i = 0; i < 3; i++) d.fillRect(-71 + i * 14, alto - 17, 5, 9);
  d.fillStyle = '#b5482a';
  caja(d, -29, alto - 17, 23, 14, 6);
  // Un fierro separa: del otro lado no toca nada la carne.
  trazo(d, [0, alto - 26, 0, alto]);
  // Morrón, choclo y provoleta.
  d.fillStyle = '#e23b3b';
  caja(d, 7, alto - 22, 18, 19, 7);
  d.strokeStyle = '#4fae4a';
  trazo(d, [16, alto - 23, 18, alto - 28]);
  d.strokeStyle = T;
  d.fillStyle = '#ffd84a';
  caja(d, 29, alto - 17, 28, 14, 7);
  d.fillStyle = '#c98f10';
  for (let i = 0; i < 4; i++) for (const y of [13, 8]) d.fillRect(34 + i * 5, alto - y, 2.5, 2.5);
  d.fillStyle = '#ffe9a8';
  caja(d, 61, alto - 14, 24, 11, 4);
  d.fillStyle = '#d98b3a';
  d.fillRect(66, alto - 11, 5, 3);
  d.fillRect(75, alto - 9, 5, 3);
  return d.canvas;
}

/** Lo que no se mueve: la mesada, la boca oscura y la chimenea, de ladrillo. */
export function parrillero(d: Pincel, x: number, y: number): void {
  d.save();
  d.translate(x, y);
  d.lineJoin = 'round';
  d.strokeStyle = T;
  d.lineWidth = 6;
  const ladrillos = (forma: Path2D, color: string, x1: number, y1: number, x2: number, y2: number) => {
    d.fillStyle = color;
    d.fill(forma);
    d.save();
    d.clip(forma);
    d.lineWidth = 2;
    d.strokeStyle = '#7d3527';
    for (let b = y2, fila = 0; b > y1; b -= 15, fila++) {
      trazo(d, [x1, b, x2, b]);
      for (let a = x1 + (fila % 2 ? 0 : 17); a < x2; a += 34) trazo(d, [a, b, a, b - 15]);
    }
    d.restore();
    d.stroke(forma);
  };
  const tiro = new Path2D();
  tiro.rect(-34, -300, 68, 100);
  ladrillos(tiro, '#b5563f', -34, -300, 34, -200);
  d.fillStyle = '#8b93ad';
  caja(d, -44, -308, 88, 14, 4);
  const cuerpo = new Path2D();
  cuerpo.moveTo(-114, 0);
  for (const [a, b] of [[-114, -196], [-60, -232], [60, -232], [114, -196], [114, 0]] as const) cuerpo.lineTo(a, b);
  cuerpo.closePath();
  ladrillos(cuerpo, '#c4624a', -114, -232, 114, 0);
  // La boca, tiznada: contra lo oscuro el fuego se ve.
  const boca = d.createLinearGradient(0, -190, 0, MESADA);
  boca.addColorStop(0, '#0d0a10');
  boca.addColorStop(1, '#3a1a12');
  d.fillStyle = boca;
  d.beginPath();
  d.moveTo(-90, MESADA);
  d.lineTo(-90, -160);
  d.quadraticCurveTo(0, -214, 90, -160);
  d.lineTo(90, MESADA);
  d.closePath();
  d.fill();
  d.stroke();
  d.fillStyle = '#d8cdbb';
  caja(d, -122, MESADA, 244, 15, 4);
  d.restore();
}
