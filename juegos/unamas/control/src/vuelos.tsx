/**
 * Lo que se mueve de un lado a otro de la mesa. Vuela en una copia sobre la pantalla:
 * la lista de jugadores recorta lo que se sale de ella. Solo mueve y gira, que es lo
 * que un celular viejo anima sin esfuerzo.
 */

import { useLayoutEffect, useRef, useState } from 'react';
import { ATAQUES, aspecto, type Carta, type Evento, type JugadorId, type Origen } from '@unamas/core';

/** Menos que `TIEMPOS.porEvento`: lo que cae aterriza antes de que se cuente lo que sigue. */
const VUELO_MS = 420;

const quieto = matchMedia('(prefers-reduced-motion: reduce)');

const lugarDe = (jugador: JugadorId, que: string) =>
  document.querySelector(`[data-jugador="${jugador}"] ${que}`)?.getBoundingClientRect();

/** De un punto a otro en arco, y se borra solo. */
function volar(nodo: HTMLElement, dx: number, dy: number, escala: number): void {
  nodo.classList.add('vuela');
  nodo.setAttribute('aria-hidden', 'true');
  document.body.append(nodo);
  nodo
    .animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${escala})` },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 26}px) scale(1.5)`, offset: 0.55 },
        { transform: 'none' },
      ],
      { duration: VUELO_MS, easing: 'ease-in-out' },
    )
    .finished.finally(() => nodo.remove());
}

/** El dibujo del ataque sale de quien lo tira. El mapache hace el camino de la carta que se lleva. */
export function volarAtaque(e: Evento | undefined): void {
  if (!e || !('de' in e) || quieto.matches) return;
  const [desde, hasta] = e.t === 'mapache' ? [e.jugador, e.de] : [e.de, e.jugador];
  const de = lugarDe(desde, '.blanco-vuelo');
  const a = lugarDe(hasta, '.blanco-vuelo');
  if (!de || !a) return;
  const nodo = document.createElement('span');
  nodo.textContent = ATAQUES[e.t].icono;
  nodo.classList.add('vuela-ataque');
  nodo.style.left = `${a.x + a.width / 2 - 22}px`;
  nodo.style.top = `${a.y + a.height / 2 - 22}px`;
  volar(nodo, de.x + de.width / 2 - a.x - a.width / 2, de.y + de.height / 2 - a.y - a.height / 2, 0.6);
}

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
      volar(copia, x - hasta.x, mano.y - hasta.y, mano.height / hasta.height);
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
