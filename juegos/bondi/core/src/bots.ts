/** Los bots, y también el que elige por quien no llegó a elegir. */

import { REGLAS } from './config.js';
import type { EstadoPartida, Jugador } from './estado.js';
import { destino, masLiviano, mazoPara, quejasDe, sumar, ultimo } from './pasajeros.js';
import type { Rng } from './rng.js';

/** Probabilidad de que caigan `n` o más cuando se esperan `media`. */
function alMenos(n: number, media: number): number {
  let falta = 1;
  let termino = Math.exp(-media);
  for (let k = 0; k < n; k++) {
    falta -= termino;
    termino *= media / (k + 1);
  }
  return Math.max(0, falta);
}

/** Más o menos cuántas quejas cuesta mandar a este. Solo mira lo que se ve en la mesa. */
export function riesgo(e: EstadoPartida, j: Jugador, carta: number): number {
  const d = destino(e.bondis, carta);
  if (d === null) return sumar(e.bondis[masLiviano(e.bondis)]!);
  const fila = e.bondis[d]!;
  const lugares = REGLAS.asientos - fila.length;
  const aLaVista = new Set([...e.bondis.flat(), ...j.cartas]);
  const tapadas = mazoPara(e.jugadores.length).filter((n) => !aLaVista.has(n));
  const enElMedio = tapadas.filter((n) => n > ultimo(fila) && n < carta).length;
  // A los que están en el medio también les conviene subir acá: caen más de lo que dice el azar.
  const media = (e.jugadores.length - 1) * Math.min(1, (enElMedio / Math.max(1, tapadas.length)) * 1.4);
  // Con el bondi lleno alcanza con que nadie se meta antes. Si no, se tienen que meter justo los que faltan.
  const cae = lugares === 0 ? Math.exp(-media) : alMenos(lugares, media);
  return cae * Math.max(0.5, sumar(fila) + lugares * 0.9);
}

export function elegirCarta(e: EstadoPartida, j: Jugador, rng: Rng, ruido = 1.6): number {
  let mejor = j.cartas[0]!;
  let menor = Infinity;
  for (const c of j.cartas) {
    // El ruido es para que no jueguen todos igual; las que traen quejas conviene sacárselas temprano.
    const valor = riesgo(e, j, c) + rng.siguiente() * ruido - quejasDe(c) * 0.1;
    if (valor < menor) {
      menor = valor;
      mejor = c;
    }
  }
  return mejor;
}
