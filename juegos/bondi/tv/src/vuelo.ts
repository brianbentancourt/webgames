/** Los que van de un lado a otro de la pantalla: arrancan donde estaban y llegan adonde quedaron. */

const centro = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/** Ya está en su lugar: se lo hace llegar desde `de`, saltando. */
export function llegar(el: Element, de: DOMRect, ms: number): void {
  const aca = el.getBoundingClientRect();
  const a = centro(aca);
  const d = centro(de);
  const x = d.x - a.x;
  const y = d.y - a.y;
  const salto = aca.height * 0.9;
  el.animate(
    [
      { transform: `translate(${x}px, ${y}px) scale(1.25)`, offset: 0, easing: 'cubic-bezier(0.3, 0, 0.7, 1)' },
      { transform: `translate(${x * 0.45}px, ${y * 0.45 - salto}px) scale(1.4)`, offset: 0.55, easing: 'cubic-bezier(0.4, 0, 0.9, 0.6)' },
      { transform: 'translate(0, 0) scale(1.12, 0.8)', offset: 0.88 },
      { transform: 'none', offset: 1 },
    ],
    { duration: ms },
  );
}

/** Se baja enojado y va a parar a la cuenta de quien lo hizo bajar. */
export function irse(el: Element, hacia: DOMRect, espera: number): void {
  const aca = el.getBoundingClientRect();
  const a = centro(aca);
  const h = centro(hacia);
  el.animate(
    [
      { transform: 'none', opacity: 1, offset: 0 },
      { transform: `translate(0, ${-aca.height * 0.7}px) scale(1.25) rotate(-8deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${h.x - a.x}px, ${h.y - a.y}px) scale(0.4) rotate(200deg)`, opacity: 0.2, offset: 1 },
    ],
    { duration: 620, delay: espera, easing: 'ease-in', fill: 'both' },
  );
}
