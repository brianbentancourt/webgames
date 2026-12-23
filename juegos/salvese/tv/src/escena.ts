/**
 * El servidor manda el turno ya resuelto de una vez; acá se cuenta en cámara
 * lenta: se mueven, levantan, caen las bombas, explotan, guardan y sube el agua.
 */

import { useEffect, useState } from 'react';
import type { JugadorId, Pila, Pos, VistaTV } from '@salvese/core';
import { igual, momentos } from '@salvese/core';
import { sonidos } from './sonido.js';

const PASO_MS = 330;

export interface Escena {
  posiciones: Map<JugadorId, Pos>;
  oro: Pila[];
  cofre: Pila | null;
  carpa: Pos | null;
  /** Hasta dónde llegó el agua en este momento. */
  nivel: number;
  /** Lo que lleva y lo que guardó cada uno en este momento de la animación. */
  puntos: Map<JugadorId, { oro: number; guardado: number }>;
  llegaron: boolean;
  bombas: boolean;
  explotaron: boolean;
  guardaron: boolean;
  subio: boolean;
}

export function useEscena(vista: VistaTV): Escena {
  const [reloj, setReloj] = useState({ paso: vista.paso, ms: 0 });
  const r = vista.resolucion;

  useEffect(() => {
    if (!r) return;
    const m = momentos(r);
    const marcas: [number, () => void][] = [
      [1, sonidos.paso],
      [PASO_MS, () => {}],
      [PASO_MS * 2, sonidos.paso],
      [PASO_MS * 3, () => {}],
      [m.levantan, () => {
        if (r.choques.length > 0) sonidos.choque();
        else if (r.movimientos.some((j) => j.oroTrasMover > j.oroAntes)) sonidos.moneda();
      }],
    ];
    if (m.caen !== null) marcas.push([m.caen, sonidos.mecha]);
    if (m.explotan !== null) marcas.push([m.explotan, sonidos.boom]);
    if (m.guardan !== null) marcas.push([m.guardan, sonidos.guardar]);
    if (m.sube !== null) marcas.push([m.sube, sonidos.agua]);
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

  const puntos = new Map(vista.jugadores.map((j) => [j.id, { oro: j.oro, guardado: j.guardado }]));
  if (!r) {
    return {
      posiciones: new Map(),
      oro: vista.oro,
      cofre: vista.cofre,
      carpa: vista.carpa,
      nivel: vista.nivel,
      puntos,
      llegaron: true,
      bombas: false,
      explotaron: false,
      guardaron: false,
      subio: false,
    };
  }

  const ms = reloj.paso === vista.paso ? reloj.ms : 0;
  const tramo = Math.floor(ms / PASO_MS);
  const cuando = momentos(r);
  const paso = (t: number | null) => t !== null && ms >= t;
  const llegaron = paso(cuando.levantan);
  const explotaron = paso(cuando.explotan);
  const guardaron = paso(cuando.guardan);
  const subio = paso(cuando.sube);
  const posiciones = new Map(r.movimientos.map((m) => [m.jugador, m.ruta[Math.min(tramo, m.ruta.length - 1)]!]));

  // El agua devuelve a tierra a los que agarró.
  if (subio) for (const m of r.agua!.mojados) posiciones.set(m.jugador, m.hasta);

  for (const m of r.movimientos) {
    const guardo = r.guardados.find((g) => g.jugador === m.jugador)?.cuanto ?? 0;
    const antes = puntos.get(m.jugador)!.guardado - guardo;
    if (subio) continue;
    if (guardaron && guardo > 0) puntos.set(m.jugador, { oro: 0, guardado: antes + guardo });
    else {
      const oro = !llegaron ? m.oroAntes : cuando.explotan !== null && !explotaron ? m.oroTrasMover : m.oroTrasBombas;
      puntos.set(m.jugador, { oro, guardado: antes });
    }
  }

  const finales = r.movimientos.map((m) => m.ruta.at(-1)!);
  const oro = !llegaron
    ? r.oroPrevio
    : subio
      ? vista.oro
      : explotaron || r.bombas.length === 0
        ? r.oroTrasBombas
        : r.oroPrevio.filter((o) => !finales.some((p) => igual(p, o)));

  return {
    posiciones,
    oro,
    cofre: null,
    carpa: guardaron ? null : r.carpa,
    nivel: r.agua && !subio ? r.agua.nivel - 1 : vista.nivel,
    puntos,
    llegaron,
    bombas: r.bombas.length > 0 && paso(cuando.caen),
    explotaron,
    guardaron,
    subio,
  };
}
