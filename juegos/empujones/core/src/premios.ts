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

/** Los puntos, y medio más para quien ganó el desempate. */
const vale = (e: EstadoPartida, j: Jugador) => j.puntos + (e.campeones.includes(e.jugadores.indexOf(j)) ? 0.5 : 0);

export function ranking(e: EstadoPartida): Puesto[] {
  const orden = [...e.jugadores].sort((a, b) => vale(e, b) - vale(e, a));
  return orden.map((j) => ({ jugador: j.id, total: j.puntos, puesto: orden.findIndex((o) => vale(e, o) === vale(e, j)) + 1 }));
}

/** "Ana", "Ana y Beto", "Ana, Beto y Caro". */
export const lista = (nombres: readonly string[]): string =>
  nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;

const PREMIOS_MAX = 4;

export function premios(e: EstadoPartida): Premio[] {
  const dar = (titulo: string, detalle: (n: number) => string, valor: (j: Jugador) => number, desde = 1): Premio[] => {
    const max = Math.max(...e.jugadores.map(valor));
    if (max < desde) return [];
    const ganan = e.jugadores.filter((j) => valor(j) === max);
    // Un premio para media mesa no es un premio.
    if (ganan.length > 2) return [];
    return [{ titulo, detalle: detalle(max), jugadores: ganan.map((j) => j.id), nombre: lista(ganan.map((j) => j.nombre)) }];
  };
  const n = (cuantos: number, uno: string, varios: string) => (cuantos === 1 ? `1 ${uno}` : `${cuantos} ${varios}`);
  return [
    ...dar('🥊 Sin piedad', (x) => `${n(x, 'golpe', 'golpes')} en el tablero`, (j) => j.stats.maltratos, 2),
    ...dar('🕳️ Vaciaterrazas', (x) => `${n(x, 'tirado', 'tirados')} al vacío`, (j) => j.stats.tirados),
    ...dar('👊 Mano larga', (x) => n(x, 'empujón', 'empujones'), (j) => j.stats.empujones, 3),
    ...dar('🥔 No es mía', (x) => `${n(x, 'papa pasada', 'papas pasadas')}`, (j) => j.stats.papas),
    ...dar('🥎 Buena puntería', (x) => n(x, 'pelotazo', 'pelotazos'), (j) => j.stats.pelotazos, 2),
    ...dar('🦫 De la mano', (x) => `${n(x, 'segundo', 'segundos')} con el carpincho`, (j) => Math.floor(j.stats.carpincho / 60), 3),
    ...dar('🚌 Pasajero frecuente', (x) => n(x, 'viaje', 'viajes'), (j) => j.stats.viajes, 2),
    ...dar('🐦 Puntería de paloma', (x) => `${n(x, 'resbalón', 'resbalones')}`, (j) => j.stats.palomazos),
    ...dar('🤦 Sin ayuda', () => 'se cayó sin que nadie empujara', (j) => j.stats.solo),
    ...dar('🌭 Buen diente', (x) => n(x, 'chorizo', 'chorizos'), (j) => j.stats.chorizos),
  ].slice(0, PREMIOS_MAX);
}
