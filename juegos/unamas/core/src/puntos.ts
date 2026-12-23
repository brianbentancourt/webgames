import type { Carta } from './cartas.js';
import { REGLAS } from './config.js';

export const numeros = (mano: readonly Carta[]) => mano.flatMap((c) => (c.tipo === 'numero' ? [c.n] : []));

/** Lo que vale una mano si no se quema: números (×2 si hay doble), sumas, premio y mosquitos. */
export function puntosDe(mano: readonly Carta[]): number {
  const ns = numeros(mano);
  const base = ns.reduce((a, b) => a + b, 0) * (mano.some((c) => c.tipo === 'doble') ? 2 : 1);
  const extra = mano.reduce((a, c) => a + (c.tipo === 'mas' ? c.n : c.tipo === 'mosquito' ? -REGLAS.mosquito : 0), 0);
  return Math.max(0, base + extra + (new Set(ns).size >= REGLAS.distintos ? REGLAS.premioCompleto : 0));
}

/** La suma escrita, para que nadie pregunte de dónde salió el número: "(7 + 9) ×2 + 4 − 5". */
export function cuentaDe(mano: readonly Carta[]): string {
  const ns = numeros(mano);
  let texto = ns.join(' + ');
  if (mano.some((c) => c.tipo === 'doble') && ns.length > 0) texto = ns.length > 1 ? `(${texto}) ×2` : `${texto} ×2`;
  const extras = mano.flatMap((c) => (c.tipo === 'mas' ? [c.n] : []));
  if (new Set(ns).size >= REGLAS.distintos) extras.push(REGLAS.premioCompleto);
  const restas = mano.filter((c) => c.tipo === 'mosquito').map(() => ` − ${REGLAS.mosquito}`);
  return ([texto, ...extras.map(String)].filter(Boolean).join(' + ') + restas.join('')).trim();
}
