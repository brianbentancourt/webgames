import { useEffect } from 'react';
import { REGLAS, TIEMPOS, type Etapa, type VistaTV } from '@bondi/core';
import { sonidos } from './sonido.js';

/** Cada cosa suena cuando se la ve. Lo usa también el celular, si no hay tele. */
export function useSonidos(vista: Omit<VistaTV, 'final'>, etapa: Etapa): void {
  useEffect(() => {
    const m = vista.movida;
    if (vista.fase === 'mano') sonidos.llegan();
    if (vista.fase === 'mostrar') {
      vista.parada.forEach((_, i) => sonidos.aparece(0.1 + (i * TIEMPOS.mostrarCadaUno) / 1000, i));
    }
    if (vista.fase === 'bajar') sonidos.duda();
    if (vista.fase === 'final') sonidos.final();
    if (vista.fase !== 'subir' || m === null) return;
    if (m.motivo === null) {
      const sentados = vista.bondis[m.bondi]!.length;
      sonidos.tarjeta(0.4, sentados);
      if (sentados === REGLAS.asientos) sonidos.lleno(0.5);
    } else if (etapa === 'sube') sonidos.rechazada(0.4);
    else if (etapa === 'lio') sonidos.lio();
    else if (etapa === 'bajan') m.bajan.forEach((_, i) => sonidos.baja(i * 0.07, i));
    else if (m.quejas < 0) sonidos.capicua();
    else sonidos.golpe();
    // Cada momento suena una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso, etapa]);
}
