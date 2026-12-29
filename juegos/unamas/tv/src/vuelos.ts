/**
 * Lo que cruza la mesa, en la tele y en el celular. Vuela en un nodo sobre la pantalla:
 * las filas tapan o recortan lo que se sale de ellas. Solo mueve y gira, que es lo que
 * un celular o una tele viejos animan sin esfuerzo.
 */

import { ATAQUES, type Evento, type JugadorId } from '@unamas/core';

export const quieto = matchMedia('(prefers-reduced-motion: reduce)');

export const lugarDe = (jugador: JugadorId, que: string) =>
  document.querySelector(`[data-jugador="${jugador}"] ${que}`)?.getBoundingClientRect();

/** De un punto a otro en arco, y se borra solo. */
export function volar(nodo: HTMLElement, dx: number, dy: number, escala: number, duration: number): void {
  nodo.classList.add('en-vuelo');
  nodo.setAttribute('aria-hidden', 'true');
  document.body.append(nodo);
  const arco = nodo.offsetHeight * 0.6;
  nodo
    .animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${escala})` },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - arco}px) scale(1.5)`, offset: 0.55 },
        { transform: 'none' },
      ],
      { duration, easing: 'ease-in-out' },
    )
    .finished.finally(() => nodo.remove());
}

/** El dibujo del ataque sale de quien lo tira. El mapache hace el camino de la carta que se lleva. */
export function volarAtaque(e: Evento | undefined, duration: number): void {
  if (!e || !('de' in e) || quieto.matches) return;
  const [desde, hasta] = e.t === 'mapache' ? [e.jugador, e.de] : [e.de, e.jugador];
  const de = lugarDe(desde, '.blanco-vuelo');
  const a = lugarDe(hasta, '.blanco-vuelo');
  if (!de || !a) return;
  const nodo = document.createElement('span');
  nodo.textContent = ATAQUES[e.t].icono;
  nodo.classList.add('vuela-ataque');
  // El tamaño lo pone cada pantalla; el margen negativo lo centra en el punto.
  nodo.style.left = `${a.x + a.width / 2}px`;
  nodo.style.top = `${a.y + a.height / 2}px`;
  volar(nodo, de.x + de.width / 2 - a.x - a.width / 2, de.y + de.height / 2 - a.y - a.height / 2, 0.6, duration);
}
