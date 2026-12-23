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

/** El que menos quejas juntó va primero. */
export function ranking(estado: EstadoPartida): Puesto[] {
  const orden = [...estado.jugadores].sort((a, b) => a.quejas - b.quejas);
  return orden.map((j) => ({ jugador: j.id, total: j.quejas, puesto: orden.findIndex((o) => o.quejas === j.quejas) + 1 }));
}

/** "Ana", "Ana y Beto", "Ana, Beto y Caro". */
export const lista = (nombres: readonly string[]): string =>
  nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;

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
  const vacio = estado.jugadores.filter((j) => j.stats.lios === 0);
  return [
    ...dar('📕 Libro de quejas', (n) => `${n} de un solo bondi`, (j) => j.stats.peor),
    ...(vacio.length > 0 && vacio.length <= 2
      ? [{ titulo: '😇 Viaje tranquilo', detalle: 'ni un solo lío', jugadores: vacio.map((j) => j.id), nombre: lista(vacio.map((j) => j.nombre)) }]
      : []),
    ...dar('🍀 Boleto capicúa', (n) => (n === 1 ? 'se llevó uno' : `se llevó ${n}`), (j) => j.stats.capicuas),
    ...dar('🧲 Imán de líos', (n, varios) => `${varios ? 'se comieron' : 'se comió'} un bondi ${veces(n)}`, (j) => (j.stats.lios >= 3 ? j.stats.lios : 0)),
    ...dar('🎯 Justito', (n, varios) => `${varios ? 'subieron' : 'subió'} justo detrás ${veces(n)}`, (j) => (j.stats.justos >= 2 ? j.stats.justos : 0)),
  ];
}
