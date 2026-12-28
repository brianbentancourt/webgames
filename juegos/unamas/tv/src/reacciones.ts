/** Las reacciones que se están viendo ahora. Lo usan la tele y el celular. */

import { useCallback, useRef, useState } from 'react';
import { REACCION, type JugadorId, type Reaccion } from '@unamas/core';

/** `n` cambia con cada una: dos iguales seguidas se tienen que ver dos veces. */
export type Reacciones = Readonly<Record<JugadorId, { cual: Reaccion; n: number } | undefined>>;

export function useReacciones(): [Reacciones, (jugador: JugadorId, cual: Reaccion) => void] {
  const [todas, setTodas] = useState<Reacciones>({});
  const cuenta = useRef(0);
  const mostrar = useCallback((jugador: JugadorId, cual: Reaccion) => {
    const n = ++cuenta.current;
    setTodas((t) => ({ ...t, [jugador]: { cual, n } }));
    // Si mientras tanto mandó otra, esa tiene su propio reloj.
    setTimeout(() => setTodas((t) => (t[jugador]?.n === n ? { ...t, [jugador]: undefined } : t)), REACCION.dura);
  }, []);
  return [todas, mostrar];
}
