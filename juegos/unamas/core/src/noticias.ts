/** Lo que hay que gritar de un reparto. Lo dicen igual la tele y, sin tele, el celular. */

import { REGLAS } from './config.js';
import type { Evento, JugadorId, Situacion } from './estado.js';

/** Cómo terminó la ronda y cuánto falta: lo mismo en la tele y en el celular. */
export function cierreDeRonda(
  jugadores: readonly { nombre: string; situacion: Situacion; puntos: number; total: number }[],
  meta: number,
): { ronda: string; carrera: string } {
  const lista = (n: string[]) => (n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`);
  const mejor = Math.max(0, ...jugadores.map((j) => (j.situacion === 'plantado' ? j.puntos : 0)));
  const de = jugadores.filter((j) => j.situacion === 'plantado' && j.puntos === mejor).map((j) => j.nombre);
  const max = Math.max(...jugadores.map((j) => j.total));
  const primeros = jugadores.filter((j) => j.total === max).map((j) => j.nombre);
  return {
    ronda: mejor > 0 ? `La ronda fue de ${lista(de)}: +${mejor}` : '¡Se quemaron todos!',
    carrera:
      max === 0
        ? `Gana el primero en llegar a ${meta}`
        : max >= meta
          ? `¡Llegaron a ${meta}!`
          : `Adelante: ${lista(primeros)} con ${max}. Faltan ${meta - max} para ganar.`,
  };
}

export function noticia(e: Evento, nombre: (id: JugadorId) => string): string | null {
  const quien = nombre(e.jugador);
  if (e.t === 'quemado') return `🔥 ¡${quien} pidió una de más!`;
  if (e.t === 'salvado') return `🍀 A ${quien} lo salvó el trébol`;
  if (e.t === 'completo') return `🌈 ¡${quien} juntó ${REGLAS.distintos} distintos!`;
  if (e.t === 'hielo') return `🧊 ${nombre(e.de)} congeló a ${quien}`;
  if (e.t === 'remolino') return `🌪️ ${nombre(e.de)} le tiró el remolino a ${quien}`;
  return null;
}
