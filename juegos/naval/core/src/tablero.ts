/** Geometría del tablero. La usan el motor, los bots y las dos pantallas. */

import { REGLAS } from './config.js';
import type { Barco, Celda } from './estado.js';
import type { Rng } from './rng.js';

const L = REGLAS.lado;
export const CELDAS = L * L;
export const LETRAS = 'ABCDEFGHIJ'.slice(0, L).split('');
export const NOMBRES_EQUIPO = ['Rojo', 'Azul'] as const;

/** "C5": letra de columna y número de fila. */
export const nombreCelda = (c: Celda) => `${LETRAS[c % L]}${Math.floor(c / L) + 1}`;

/** Las casillas pegadas; con `diagonales`, las ocho. */
export function vecinas(c: Celda, diagonales = false): Celda[] {
  const f = Math.floor(c / L);
  const k = c % L;
  const salida: Celda[] = [];
  for (let df = -1; df <= 1; df++) {
    for (let dk = -1; dk <= 1; dk++) {
      if ((df === 0 && dk === 0) || (!diagonales && df !== 0 && dk !== 0)) continue;
      const nf = f + df;
      const nk = k + dk;
      if (nf >= 0 && nf < L && nk >= 0 && nk < L) salida.push(nf * L + nk);
    }
  }
  return salida;
}

/** Flota al azar. Los barcos no se tocan ni en diagonal, así se leen de lejos. */
export function sortearFlota(rng: Rng): Barco[] {
  for (;;) {
    const barcos: Barco[] = [];
    const vedadas = new Set<Celda>();
    for (const largo of REGLAS.flota) {
      const lugares: Barco[] = [];
      for (let c = 0; c < CELDAS; c++) {
        const horizontal = Array.from({ length: largo }, (_, i) => c + i);
        const vertical = Array.from({ length: largo }, (_, i) => c + i * L);
        if ((c % L) + largo <= L) lugares.push(horizontal);
        if (Math.floor(c / L) + largo <= L) lugares.push(vertical);
      }
      const libres = lugares.filter((b) => b.every((c) => !vedadas.has(c)));
      if (libres.length === 0) break;
      const barco = rng.elegir(libres);
      barcos.push(barco);
      for (const c of barco) for (const v of [c, ...vecinas(c, true)]) vedadas.add(v);
    }
    // Si algún barco no entró, se sortea todo de nuevo.
    if (barcos.length === REGLAS.flota.length) return barcos;
  }
}

export const hundido = (barco: Barco, tiros: readonly Celda[]) => barco.every((c) => tiros.includes(c));
