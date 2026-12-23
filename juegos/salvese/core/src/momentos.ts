/**
 * Cuándo pasa cada cosa mientras la tele cuenta el turno, en milisegundos. Lo usan
 * el servidor (cuánto dura la fase), la tele (la animación) y el celular (para no
 * contar el final antes que la tele).
 */

import type { Resolucion } from './estado.js';

export interface Momentos {
  /** Llegaron: levantan oro y chocan. */
  levantan: number;
  caen: number | null;
  explotan: number | null;
  guardan: number | null;
  sube: number | null;
  /** Ya se vio todo lo del turno. */
  contado: number;
  fin: number;
}

export function momentos(r: Resolucion): Momentos {
  const hayBombas = r.bombas.length > 0;
  let t = hayBombas ? 4_700 : 2_200;
  let contado = hayBombas ? 3_100 : 1_200;
  let guardan: number | null = null;
  let sube: number | null = null;
  if (r.guardados.length > 0) {
    guardan = contado = t;
    t += 1_300;
  }
  if (r.agua) {
    sube = contado = t;
    t += 1_800;
  }
  return {
    levantan: 1_200,
    caen: hayBombas ? 2_000 : null,
    explotan: hayBombas ? 3_100 : null,
    guardan,
    sube,
    contado: contado + 300,
    fin: t + (hayBombas ? 700 : 1_000),
  };
}
