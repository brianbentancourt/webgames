/** El bot solo mira lo que miraría una persona: sus tiros y los barcos ya hundidos. */

import type { Barco, Celda } from './estado.js';
import type { Rng } from './rng.js';
import { CELDAS, hundido, vecinas } from './tablero.js';
import { REGLAS } from './config.js';

export function tiroBot(barcosRivales: readonly Barco[], tiros: readonly Celda[], rng: Rng): Celda {
  const hundidos = barcosRivales.filter((b) => hundido(b, tiros));
  const resueltas = new Set(hundidos.flat());
  // Alrededor de un hundido no puede haber nada.
  const vacias = new Set([...resueltas].flatMap((c) => vecinas(c, true)));
  const libre = (c: Celda) => !tiros.includes(c) && !vacias.has(c);
  const tocadas = tiros.filter((c) => !resueltas.has(c) && barcosRivales.some((b) => b.includes(c)));

  // Dos tocadas juntas marcan la línea del barco: se sigue por las puntas.
  const enLinea = tocadas.flatMap((c) =>
    vecinas(c).filter((v) => libre(v) && tocadas.includes(2 * c - v) && vecinas(c).includes(2 * c - v)),
  );
  if (enLinea.length > 0) return rng.elegir(enLinea);

  const alLado = tocadas.flatMap((c) => vecinas(c).filter(libre));
  if (alLado.length > 0) return rng.elegir(alLado);

  const libres = Array.from({ length: CELDAS }, (_, c) => c).filter(libre);
  // De a casillas salteadas alcanza para encontrar cualquier barco.
  const damero = libres.filter((c) => ((c % REGLAS.lado) + Math.floor(c / REGLAS.lado)) % 2 === 0);
  return rng.elegir(damero.length > 0 ? damero : libres);
}
