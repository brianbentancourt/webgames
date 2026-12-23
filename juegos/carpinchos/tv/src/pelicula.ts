import { useEffect, useState } from 'react';
import { guion, quieta, type Toma, type VistaTV } from '@carpinchos/core';
import { sonidos } from './sonido.js';

/** La toma de este instante. Una vista repetida del mismo paso no la rebobina. */
export function usePelicula(vista: VistaTV): Toma {
  const [actual, setActual] = useState({ paso: -1, toma: quieta(vista) });

  useEffect(() => {
    const relojes = guion(vista).map((corte) =>
      setTimeout(() => {
        if (corte.suena) sonidos[corte.suena]();
        setActual((a) => ({
          paso: vista.paso,
          toma: { ...(a.paso === vista.paso ? a.toma : quieta(vista)), ...corte.toma },
        }));
      }, corte.en),
    );
    return () => relojes.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);

  return actual.paso === vista.paso ? actual.toma : quieta(vista);
}
