/** Las cartas del celular: cómo llegan a la mesa. */

import { useLayoutEffect, useRef, useState } from 'react';
import { aspecto, type Carta, type Origen } from '@unamas/core';
import { lugarDe, quieto, volar } from '../../tv/src/vuelos.js';

/** Menos que `TIEMPOS.porEvento`: lo que cae aterriza antes de que se cuente lo que sigue. */
export const VUELO_MS = 420;

/**
 * Una carta sobre la mesa. Al aparecer llega boca abajo y se da vuelta; la robada llega
 * de la otra mano, a cara descubierta.
 */
export function Naipe({
  carta,
  mala,
  tensa = false,
  desde = null,
}: {
  carta: Carta;
  mala: boolean;
  /** Puede quemarme: se queda un instante boca abajo. Siempre igual, para que no se adivine. */
  tensa?: boolean;
  desde?: Origen | null;
}) {
  const a = aspecto(carta);
  const ref = useRef<HTMLSpanElement>(null);
  const dorso = useRef<HTMLSpanElement>(null);
  // Queda fijo: terminado el reparto ya nadie dice de dónde vino.
  const [origen] = useState(desde);

  useLayoutEffect(() => {
    const nodo = ref.current!;
    if (quieto.matches) return;
    const mano = origen && lugarDe(origen.jugador, '.cartas');
    if (origen && mano) {
      const hasta = nodo.getBoundingClientRect();
      const copia = nodo.cloneNode(true) as HTMLElement;
      const { fontSize, borderRadius } = getComputedStyle(nodo);
      Object.assign(copia.style, {
        left: `${hasta.x}px`,
        top: `${hasta.y}px`,
        width: `${hasta.width}px`,
        height: `${hasta.height}px`,
        fontSize,
        borderRadius,
      });
      const x = mano.x + Math.min(origen.lugar * (hasta.width + 3), mano.width);
      volar(copia, x - hasta.x, mano.y - hasta.y, mano.height / hasta.height, VUELO_MS);
      const oculta = nodo.animate([{ opacity: 0 }, { opacity: 0 }], VUELO_MS);
      return () => oculta.cancel();
    }
    const duration = tensa ? 430 : 320;
    const vuelta = tensa ? 0.55 : 0.2;
    const boca = 'perspective(400px) rotateY(180deg)';
    const giro = nodo.animate(
      [
        { transform: `translateY(-34px) ${boca} scale(1.2)`, opacity: 0 },
        { transform: `translateY(0) ${boca} scale(${tensa ? 1.3 : 1})`, opacity: 1, offset: vuelta },
        { transform: 'translateY(0) perspective(400px) rotateY(0deg) scale(1)', opacity: 1 },
      ],
      { duration },
    );
    // A mitad del giro está de canto: ahí cambia de cara.
    const medio = (vuelta + 1) / 2;
    const tapa = dorso.current!.animate(
      [{ opacity: 1 }, { opacity: 1, offset: medio }, { opacity: 0, offset: medio }, { opacity: 0 }],
      { duration },
    );
    return () => {
      giro.cancel();
      tapa.cancel();
    };
    // Solo al aparecer: la que ya estaba no se vuelve a mover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span ref={ref} className={`naipe ${mala ? 'carta-mala' : ''}`} style={{ background: a.color, color: a.tinta }}>
      {a.grande}
      <span ref={dorso} className="dorso" aria-hidden />
    </span>
  );
}
