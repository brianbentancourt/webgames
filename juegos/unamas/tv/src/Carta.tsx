import { useLayoutEffect, useRef, useState } from 'react';
import { aspecto, type Carta as Datos, type Origen } from '@unamas/core';

/** Menos que `TIEMPOS.porEvento`: la carta que quema aterriza antes de que se diga. */
const VUELO_MS = 420;

/**
 * Sale del mazo boca abajo, vuela hasta su lugar y se da vuelta. Solo al
 * aparecer: una carta que ya estaba sobre la mesa no se vuelve a mover.
 */
export function Carta({
  carta,
  repetida = false,
  girando = false,
  tensa = false,
  desde = null,
}: {
  carta: Datos;
  /** La que te quemó y su gemela: chocan las dos. */
  repetida?: boolean;
  /** Las del remolino llegan dando vueltas. */
  girando?: boolean;
  /** Puede quemar: aterriza tapada y espera un instante. Siempre igual, para que no se adivine. */
  tensa?: boolean;
  /** La robada y el mosquito no salen del mazo: llegan de otra mano, a cara descubierta. */
  desde?: Origen | null;
}) {
  const a = aspecto(carta);
  const ref = useRef<HTMLSpanElement>(null);
  // Queda fijo: terminado el reparto ya nadie dice de dónde vino, y el dorso volvería a aparecer.
  const [origen] = useState(desde);

  useLayoutEffect(() => {
    const nodo = ref.current;
    const salida = document.querySelector(origen ? `[data-jugador="${origen.jugador}"] .naipes` : '.mazo');
    if (!nodo || !salida) return;
    const de = salida.getBoundingClientRect();
    const hasta = nodo.getBoundingClientRect();
    const x = de.x + (origen ? Math.min(origen.lugar * hasta.width, de.width - hasta.width) : 0);
    const giro = `rotateY(${origen ? 0 : 180}deg) rotate(${girando ? 720 : 0}deg)`;
    const espera = tensa && !origen;
    const vuelo = nodo.animate(
      [
        { transform: `translate(${x - hasta.x}px, ${de.y - hasta.y}px) ${giro}`, zIndex: 5 },
        ...(espera
          ? [
              { transform: 'translate(0, 0) rotateY(180deg) rotate(0deg) scale(1.3)', zIndex: 5, offset: 0.5 },
              { transform: 'translate(0, 0) rotateY(180deg) rotate(0deg) scale(1.3)', zIndex: 5, offset: 0.7 },
            ]
          : []),
        { transform: 'translate(0, 0) rotateY(0deg) rotate(0deg) scale(1)', zIndex: 5 },
      ],
      { duration: VUELO_MS, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
    );
    return () => vuelo.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span
      ref={ref}
      className={`carta ${repetida ? 'carta-repetida' : ''}`}
      style={{ '--color': a.color, '--letra': a.tinta } as React.CSSProperties}
    >
      <strong>{a.grande}</strong>
      <small>{a.chico}</small>
      {!origen && <span className={`dorso ${tensa ? 'dorso-tensa' : ''}`} aria-hidden />}
    </span>
  );
}
