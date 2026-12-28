import { useEffect } from 'react';
import type { VistaTV } from '@colado/core';
import { sonidos } from './sonido.js';

/** Cuándo suena cada cosa. Lo usa también el celular, si no hay tele. */
export function useSonidos(vista: VistaTV): void {
  useEffect(() => {
    if (vista.fase === 'dibujar') sonidos.turno();
    if (vista.fase === 'votar') sonidos.votar();
    if (vista.fase === 'adivinar') sonidos.suspenso();
    if (vista.fase === 'revelar') sonidos.revelar();
    if (vista.fase === 'final') sonidos.victoria();
  }, [vista.fase, vista.ronda, vista.turno]);

  useEffect(() => {
    if (vista.trazos.length > 0) sonidos.trazo();
  }, [vista.trazos.length]);
}
