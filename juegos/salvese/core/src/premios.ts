/** El cierre: quién juntó más y los apodos que cada uno se ganó jugando. */

import type { EstadoPartida, Estadisticas, Jugador } from './estado.js';
import type { JugadorId } from './ids.js';

export interface Puesto {
  jugador: JugadorId;
  oro: number;
  /** 1 es el que ganó. Los empates comparten puesto. */
  puesto: number;
}

export function ranking(estado: EstadoPartida): Puesto[] {
  const orden = [...estado.jugadores].sort((a, b) => b.oro - a.oro);
  const puestos: Puesto[] = [];
  orden.forEach((j, i) => {
    const anterior = puestos[i - 1];
    const puesto = anterior !== undefined && anterior.oro === j.oro ? anterior.puesto : i + 1;
    puestos.push({ jugador: j.id, oro: j.oro, puesto });
  });
  return puestos;
}

export interface Premio {
  titulo: string;
  jugadores: JugadorId[];
  /** "Beto" o "Beto y Emi". */
  nombre: string;
  detalle: string;
}

const REGLAS: { titulo: string; medida: (s: Estadisticas) => number; detalle: (n: number) => string }[] = [
  { titulo: '💣 Dinamita', medida: (s) => s.golpes, detalle: (n) => `${n} bombazo${n === 1 ? '' : 's'} en el blanco` },
  { titulo: '🦝 Mano larga', medida: (s) => s.robado, detalle: (n) => `${n} de oro robado a los choques` },
  { titulo: '🧲 Imán de bombas', medida: (s) => s.volado, detalle: (n) => `le volaron ${n} de oro` },
  { titulo: '🤡 Gol en contra', medida: (s) => s.autogoles, detalle: (n) => `se explotó ${n === 1 ? 'una vez' : `${n} veces`}` },
];

export function premios(estado: EstadoPartida): Premio[] {
  const lista: Premio[] = [];
  for (const regla of REGLAS) {
    const medidos = estado.jugadores.map((j): [Jugador, number] => [j, regla.medida(j.stats)]);
    const max = Math.max(...medidos.map(([, n]) => n));
    if (max <= 0) continue;
    const punta = medidos.filter(([, n]) => n === max).map(([j]) => j);
    if (punta.length === estado.jugadores.length) continue;
    const nombres = punta.map((j) => j.nombre);
    lista.push({
      titulo: regla.titulo,
      jugadores: punta.map((j) => j.id),
      nombre: nombres.length === 1 ? nombres[0]! : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`,
      detalle: regla.detalle(max),
    });
  }
  return lista;
}
