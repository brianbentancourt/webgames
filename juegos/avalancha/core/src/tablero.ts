/** El tablero y sus movimientos. Puro: no sabe de jugadores ni de rondas. */

import { REGLAS } from './config.js';

export type Direccion = 'arriba' | 'abajo' | 'izquierda' | 'derecha';

export const DIRECCIONES: readonly Direccion[] = ['arriba', 'abajo', 'izquierda', 'derecha'];

/** Una bola de nieve (nivel 1 en adelante) o una roca (nivel 0). */
export interface Ficha {
  /** Se conserva al deslizarse: con esto las pantallas animan el recorrido. */
  id: number;
  nivel: number;
}

/** Por filas, de arriba a la izquierda. */
export type Celdas = (Ficha | null)[];

export const ROCA = 0;

const L = REGLAS.lado;

export const vacio = (): Celdas => Array.from({ length: L * L }, () => null);

/** Los índices de cada línea, ordenados desde el borde hacia el que se empuja. */
function lineas(dir: Direccion): number[][] {
  return Array.from({ length: L }, (_, a) =>
    Array.from({ length: L }, (_, b) => {
      const k = dir === 'izquierda' || dir === 'arriba' ? b : L - 1 - b;
      return dir === 'izquierda' || dir === 'derecha' ? a * L + k : k * L + a;
    }),
  );
}

export interface Movida {
  celdas: Celdas;
  cambio: boolean;
  /** Las bolas que se armaron en este movimiento. */
  fusiones: { celda: number; nivel: number }[];
  rotas: number;
}

export function deslizar(celdas: Celdas, dir: Direccion): Movida {
  const nuevas = vacio();
  const fusiones: Movida['fusiones'] = [];
  let cambio = false;

  for (const linea of lineas(dir)) {
    let destino = 0;
    /** La última bola puesta, si todavía puede recibir otra. */
    let abierta: Ficha | null = null;
    for (const desde of linea) {
      const ficha = celdas[desde];
      if (!ficha) continue;
      if (abierta && ficha.nivel === abierta.nivel) {
        const celda = linea[destino - 1]!;
        nuevas[celda] = { id: abierta.id, nivel: abierta.nivel + 1 };
        fusiones.push({ celda, nivel: abierta.nivel + 1 });
        abierta = null;
        cambio = true;
        continue;
      }
      const hasta = linea[destino++]!;
      nuevas[hasta] = ficha;
      abierta = ficha.nivel === ROCA ? null : ficha;
      if (hasta !== desde) cambio = true;
    }
  }

  // Una fusión rompe las rocas que tiene pegadas.
  let rotas = 0;
  for (const { celda } of fusiones) {
    for (const v of vecinas(celda)) {
      if (nuevas[v]?.nivel === ROCA) {
        nuevas[v] = null;
        rotas++;
      }
    }
  }

  return { celdas: nuevas, cambio, fusiones, rotas };
}

export function vecinas(celda: number): number[] {
  const fila = Math.floor(celda / L);
  const col = celda % L;
  const lista: number[] = [];
  if (fila > 0) lista.push(celda - L);
  if (fila < L - 1) lista.push(celda + L);
  if (col > 0) lista.push(celda - 1);
  if (col < L - 1) lista.push(celda + 1);
  return lista;
}

/** 0 arriba a la izquierda, 1 arriba a la derecha, 2 abajo a la izquierda, 3 abajo a la derecha. */
export type Esquina = 0 | 1 | 2 | 3;

export const ESQUINAS: readonly Esquina[] = [0, 1, 2, 3];

/** Pasos desde una celda hasta la punta de esa esquina. */
export const lejania = (celda: number, esquina: Esquina): number => {
  const fila = Math.floor(celda / L);
  const col = celda % L;
  return (esquina < 2 ? fila : L - 1 - fila) + (esquina % 2 === 0 ? col : L - 1 - col);
};

export const libres = (celdas: Celdas): number[] => celdas.flatMap((f, i) => (f === null ? [i] : []));

export const trabado = (celdas: Celdas): boolean =>
  celdas.some((f) => f !== null) && DIRECCIONES.every((d) => !deslizar(celdas, d).cambio);

export const mayor = (celdas: Celdas): number => celdas.reduce((m, f) => Math.max(m, f?.nivel ?? 0), 0);
