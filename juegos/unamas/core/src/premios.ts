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
  const orden = [...estado.jugadores].sort((a, b) => b.total - a.total);
  return orden.map((j) => ({ jugador: j.id, total: j.total, puesto: orden.findIndex((o) => o.total === j.total) + 1 }));
}

export function premios(estado: EstadoPartida): Premio[] {
  // Con empate el detalle habla de varios: "Ana y Beto · se quemaron 3 veces".
  const dar = (titulo: string, detalle: (n: number, varios: boolean) => string, valor: (j: Jugador) => number): Premio[] => {
    const max = Math.max(...estado.jugadores.map(valor));
    if (max <= 0) return [];
    const ganan = estado.jugadores.filter((j) => valor(j) === max);
    return [{ titulo, detalle: detalle(max, ganan.length > 1), jugadores: ganan.map((j) => j.id), nombre: ganan.map((j) => j.nombre).join(' y ') }];
  };
  return [
    ...dar('🔥 Una de más', (n, varios) => `${varios ? 'se quemaron' : 'se quemó'} ${n} ${n === 1 ? 'vez' : 'veces'}`, (j) => j.stats.quemadas),
    ...dar('😈 Mala leche', (n, varios) => `${n} ${n === 1 ? 'maldad' : 'maldades'}${varios ? ' cada uno' : ''}`, (j) => j.stats.maldades),
    ...dar('🌈 Coleccionista', (n, varios) => `${varios ? 'completaron' : 'completó'} ${n} ${n === 1 ? 'vez' : 'veces'}`, (j) => j.stats.completas),
  ];
}
