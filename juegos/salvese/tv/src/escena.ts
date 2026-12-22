/**
 * El servidor manda el turno ya resuelto de una vez; acá se cuenta en cámara
 * lenta: se mueven, levantan, caen las bombas y explotan.
 */

import { useEffect, useState } from 'react';
import type { JugadorId, Pila, Pos, VistaTV } from '@salvese/core';
import { igual } from '@salvese/core';
import { sonidos } from './sonido.js';

const PASO_MS = 330;
const LEVANTAR = 1_200;
const CAEN = 2_000;
const EXPLOTAN = 3_100;

export interface Escena {
  posiciones: Map<JugadorId, Pos>;
  oro: Pila[];
  cofre: Pila | null;
  /** El oro de cada uno en este momento de la animación. */
  puntos: Map<JugadorId, number>;
  llegaron: boolean;
  bombas: boolean;
  explotaron: boolean;
}

export function useEscena(vista: VistaTV): Escena {
  const [reloj, setReloj] = useState({ paso: vista.paso, ms: 0 });
  const r = vista.resolucion;

  useEffect(() => {
    if (!r) return;
    const hayBombas = r.bombas.length > 0;
    const marcas: [number, () => void][] = [
      [1, sonidos.paso],
      [PASO_MS, () => {}],
      [PASO_MS * 2, sonidos.paso],
      [PASO_MS * 3, () => {}],
      [LEVANTAR, () => {
        if (r.choques.length > 0) sonidos.choque();
        else if (r.movimientos.some((m) => m.oroTrasMover > m.oroAntes)) sonidos.moneda();
      }],
    ];
    if (hayBombas) {
      marcas.push([CAEN, sonidos.mecha], [EXPLOTAN, sonidos.boom]);
    }
    const ids = marcas.map(([ms, sonar]) =>
      setTimeout(() => {
        sonar();
        setReloj({ paso: vista.paso, ms });
      }, ms),
    );
    return () => ids.forEach(clearTimeout);
    // Solo por paso: una vista repetida no reinicia la animación.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);

  const puntos = new Map(vista.jugadores.map((j) => [j.id, j.oro]));
  if (!r) {
    return {
      posiciones: new Map(),
      oro: vista.oro,
      cofre: vista.cofre,
      puntos,
      llegaron: true,
      bombas: false,
      explotaron: false,
    };
  }

  const ms = reloj.paso === vista.paso ? reloj.ms : 0;
  const tramo = Math.floor(ms / PASO_MS);
  const llegaron = ms >= LEVANTAR;
  const explotaron = ms >= EXPLOTAN;
  const posiciones = new Map(r.movimientos.map((m) => [m.jugador, m.ruta[Math.min(tramo, m.ruta.length - 1)]!]));

  for (const m of r.movimientos) {
    if (!llegaron) puntos.set(m.jugador, m.oroAntes);
    else if (!explotaron) puntos.set(m.jugador, m.oroTrasMover);
  }

  const finales = r.movimientos.map((m) => m.ruta.at(-1)!);
  const oro = !llegaron
    ? r.oroPrevio
    : explotaron || r.bombas.length === 0
      ? vista.oro
      : r.oroPrevio.filter((o) => !finales.some((p) => igual(p, o)));

  return {
    posiciones,
    oro,
    cofre: null,
    puntos,
    llegaron,
    bombas: r.bombas.length > 0 && ms >= CAEN,
    explotaron,
  };
}
