import type { EstadoPartida, Jugador, JugadorId } from './estado.js';
import { lista } from './relato.js';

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
  const orden = [...estado.jugadores].sort((a, b) => b.monedas - a.monedas);
  return orden.map((j) => ({ jugador: j.id, total: j.monedas, puesto: orden.findIndex((o) => o.monedas === j.monedas) + 1 }));
}

export function premios(estado: EstadoPartida): Premio[] {
  // Con empate el detalle habla de varios: "Ana y Beto · acertaron 6 fichas".
  const dar = (titulo: string, detalle: (n: number, varios: boolean) => string, valor: (j: Jugador) => number): Premio[] => {
    const max = Math.max(...estado.jugadores.map(valor));
    if (max <= 0) return [];
    const ganan = estado.jugadores.filter((j) => valor(j) === max);
    // Un premio para media mesa no es un premio.
    if (ganan.length > 3) return [];
    return [{ titulo, detalle: detalle(max, ganan.length > 1), jugadores: ganan.map((j) => j.id), nombre: lista(ganan.map((j) => j.nombre)) }];
  };
  const fichas = (n: number) => `${n} ${n === 1 ? 'ficha' : 'fichas'}`;
  return [
    ...dar('💎 Batacazo', (n) => `una ficha que pagó ${n}`, (j) => (j.stats.batacazo >= 6 ? j.stats.batacazo : 0)),
    ...dar('🎯 Ojo clínico', (n, varios) => `${varios ? 'acertaron' : 'acertó'} ${fichas(n)}`, (j) => j.stats.aciertos),
    ...dar('🟤 Mala leche', (n, varios) => `${varios ? 'sus trampas' : 'su trampa'}: ${n} ${n === 1 ? 'pisada' : 'pisadas'}`, (j) => j.stats.pisadas),
    ...dar('💸 Mecenas', (n, varios) => `${varios ? 'regalaron' : 'regaló'} ${fichas(n)}`, (j) => j.stats.perdidas),
  ];
}
