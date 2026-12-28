/** Cuándo suena cada cosa. Lo usa también el celular, si no hay tele. */

import { useEffect, useRef } from 'react';
import type { VistaTV } from '@avalancha/core';
import { sonidos } from './sonido.js';

export function useSonidos(vista: VistaTV): void {
  const { fase, jugadores, avalancha } = vista;

  // Lo que pasa en los tableros suena cuando sube la cuenta, no en cada vista.
  const golpes = jugadores.reduce((s, j) => s + j.golpes, 0);
  const hacia = avalancha?.hacia ?? null;
  const rocas = avalancha?.rocas ?? 0;
  const vueltas = avalancha?.vueltas ?? 0;
  const mayor = Math.max(0, ...jugadores.flatMap((j) => j.celdas.map((c) => c?.nivel ?? 0)));
  const antes = useRef({ golpes, hacia, rocas, mayor });
  useEffect(() => {
    if (golpes > antes.current.golpes) sonidos.golpe();
    else if (hacia !== null && hacia !== antes.current.hacia) {
      if (vueltas > 0) sonidos.devuelta(vueltas);
      else sonidos.rocas();
    } else if (rocas > antes.current.rocas) sonidos.rocas();
    else if (rocas < antes.current.rocas && fase === 'jugando') sonidos.frena();
    else if (mayor > antes.current.mayor && mayor >= 5) sonidos.crece();
    antes.current = { golpes, hacia, rocas, mayor };
  }, [golpes, hacia, rocas, vueltas, mayor, fase]);

  useEffect(() => {
    if (fase === 'jugando') sonidos.largada();
    if (fase === 'resumen') sonidos.ronda();
    if (fase === 'final') sonidos.victoria();
  }, [fase]);

  useEffect(() => {
    if (fase === 'jugando' && vista.quedan > 0 && vista.quedan <= 10) sonidos.tic();
  }, [fase, vista.quedan]);
}
