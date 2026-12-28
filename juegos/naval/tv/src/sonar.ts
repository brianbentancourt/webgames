import { useEffect } from 'react';
import type { VistaTV } from '@naval/core';
import { sonidos } from './sonido.js';

/** Cuándo suena cada cosa. Lo usa también el celular, si no hay tele. */
export function useSonidos(vista: VistaTV): void {
  useEffect(() => {
    if (vista.fase === 'disparo') sonidos[vista.ultimo!.resultado]();
    if (vista.fase === 'final') sonidos.victoria();
    // Cada paso suena una vez: una vista repetida del mismo paso no repite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
}
