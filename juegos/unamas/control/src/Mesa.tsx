/** El ritmo del reparto y la tabla del final, en el celular. */

import { useEffect, useState } from 'react';
import { demorasEnPantalla, hastaAhora, personaje, type VistaJugador } from '@unamas/core';
import type { Reacciones } from '../../tv/src/reacciones.js';

/**
 * El reparto contado de a una carta. Con tele va al mismo tiempo que allá, para no
 * adelantar quién se quema; sin tele, al ritmo de los sonidos.
 */
export function useReparto(vista: VistaJugador): { ahora: VistaJugador; contados: number } {
  const [hasta, setHasta] = useState({ paso: vista.paso, n: 0 });
  useEffect(() => {
    const relojes = demorasEnPantalla(vista).map((ms, i) =>
      setTimeout(() => setHasta({ paso: vista.paso, n: i + 1 }), ms),
    );
    return () => relojes.forEach(clearTimeout);
    // Un reparto es un paso: la misma vista repetida no vuelve a empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista.paso]);
  const contados = hasta.paso === vista.paso ? hasta.n : 0;
  return { ahora: hastaAhora(vista, contados), contados };
}

/** Lo que tarda en entrar cada puesto, del último al primero. */
export const PUESTO_MS = 220;

/** Cómo terminaron: el que ganó, arriba. */
export function Posiciones({ vista, reacciones }: { vista: VistaJugador; reacciones: Reacciones }) {
  return (
    <ol className="mesa posiciones">
      {vista.final!.ranking.map((p, i, todos) => {
        const j = vista.jugadores.find((x) => x.id === p.jugador)!;
        const reaccion = reacciones[j.id];
        return (
          <li
            key={j.id}
            style={{ borderColor: personaje(j.asiento).color, animationDelay: `${(todos.length - 1 - i) * PUESTO_MS}ms` }}
          >
            <span>{p.puesto}º</span>
            <span className="posicion-quien">
              <span className="cara">
                {personaje(j.asiento).emoji}
                {reaccion && (
                  <span key={reaccion.n} className="globo">
                    {reaccion.cual}
                  </span>
                )}
              </span>
              {j.id === vista.yo.id ? 'Vos' : j.nombre}
            </span>
            <strong className="mesa-total">{p.total}</strong>
          </li>
        );
      })}
    </ol>
  );
}
