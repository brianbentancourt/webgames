import type { EstadoPartida, Jugador, JugadorId } from './estado.js';

export interface Puesto {
  jugador: JugadorId;
  total: number;
  puesto: number;
}

export interface Premio {
  titulo: string;
  detalle: string;
  jugadores: JugadorId[];
  nombre: string;
}

export function ranking(estado: EstadoPartida): Puesto[] {
  const orden = [...estado.jugadores].sort((a, b) => b.puntos - a.puntos);
  return orden.map((j) => ({ jugador: j.id, total: j.puntos, puesto: orden.findIndex((o) => o.puntos === j.puntos) + 1 }));
}

/** "Ana", "Ana y Beto", "Ana, Beto y Caro". */
export const lista = (nombres: readonly string[]): string =>
  nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;

const PREMIOS_MAX = 4;

export function premios(estado: EstadoPartida): Premio[] {
  const dar = (titulo: string, detalle: (n: number, varios: boolean) => string, valor: (j: Jugador) => number): Premio[] => {
    const max = Math.max(...estado.jugadores.map(valor));
    if (max <= 0) return [];
    const ganan = estado.jugadores.filter((j) => valor(j) === max);
    // Un premio para media mesa no es un premio.
    if (ganan.length > 2) return [];
    return [{ titulo, detalle: detalle(max, ganan.length > 1), jugadores: ganan.map((j) => j.id), nombre: lista(ganan.map((j) => j.nombre)) }];
  };
  const veces = (n: number) => (n === 1 ? 'una vez' : `${n} veces`);
  const tanques = (n: number) => (n === 1 ? '1 tanque' : `${n} tanques`);
  return [
    ...dar('🎱 Billar', (n) => `${tanques(n)} de rebote`, (j) => j.stats.rebotes),
    ...dar('👑 Bajacoronas', (n, varios) => `${varios ? 'bajaron' : 'bajó'} al primero ${veces(n)}`, (j) => j.stats.coronas),
    ...dar('🤦 En contra', (n) => (n === 1 ? 'un tiro que volvió' : `${n} tiros que volvieron`), (j) => j.stats.solo),
    ...dar('🔥 Mejor racha', (n) => `${tanques(n)} al hilo`, (j) => (j.stats.racha >= 3 ? j.stats.racha : 0)),
    ...dar('🎯 Puntería', (n) => `${n}% de aciertos`, (j) => {
      const de100 = j.stats.tiros >= 12 ? Math.round((100 * j.stats.aciertos) / j.stats.tiros) : 0;
      return de100 >= 15 ? de100 : 0;
    }),
    ...dar('📦 Junta cajas', (n) => `${n} cajas`, (j) => (j.stats.cajas >= 3 ? j.stats.cajas : 0)),
    ...dar('🧲 Imán de balas', (n, varios) => `${varios ? 'los' : 'lo'} rompieron ${veces(n)}`, (j) => j.stats.roto),
  ].slice(0, PREMIOS_MAX);
}
