import { useLayoutEffect, useRef } from 'react';
import { aspecto, type Carta as Datos } from '@unamas/core';

/** Menos que `TIEMPOS.porEvento`: cada carta aterriza antes de que salga la otra. */
const VUELO_MS = 420;

/**
 * Sale del mazo boca abajo, vuela hasta su lugar y se da vuelta. Solo al
 * aparecer: una carta que ya estaba sobre la mesa no se vuelve a mover.
 */
export function Carta({
  carta,
  repetida = false,
  girando = false,
}: {
  carta: Datos;
  /** La que te quemó y su gemela: chocan las dos. */
  repetida?: boolean;
  /** Las del remolino llegan dando vueltas. */
  girando?: boolean;
}) {
  const a = aspecto(carta);
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const nodo = ref.current;
    const mazo = document.querySelector('.mazo');
    if (!nodo || !mazo) return;
    const de = mazo.getBoundingClientRect();
    const hasta = nodo.getBoundingClientRect();
    const giro = girando ? ' rotate(720deg)' : '';
    const vuelo = nodo.animate(
      [
        { transform: `translate(${de.x - hasta.x}px, ${de.y - hasta.y}px) rotateY(180deg)${giro}`, zIndex: 5 },
        { transform: 'translate(0, 0) rotateY(0deg) rotate(0deg)', zIndex: 5 },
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
      style={{ '--color': a.color } as React.CSSProperties}
    >
      <strong>{a.grande}</strong>
      <small>{a.chico}</small>
      <span className="dorso" aria-hidden />
    </span>
  );
}
