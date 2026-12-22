/** El mazo y cómo se ve cada carta: igual en la tele y en el celular. */

import { REGLAS } from './config.js';

export type Carta =
  | { id: number; tipo: 'numero'; n: number }
  | { id: number; tipo: 'mas'; n: number }
  | { id: number; tipo: 'doble' | 'trebol' | 'hielo' | 'remolino' };

export function mazoCompleto(): Carta[] {
  const mazo: Carta[] = [];
  let id = 0;
  for (let n = 1; n <= REGLAS.mayorNumero; n++) {
    for (let i = 0; i < n; i++) mazo.push({ id: id++, tipo: 'numero', n });
  }
  for (const n of [2, 4, 6, 8]) mazo.push({ id: id++, tipo: 'mas', n });
  mazo.push({ id: id++, tipo: 'doble' });
  for (const tipo of ['trebol', 'hielo', 'remolino'] as const) {
    for (let i = 0; i < 3; i++) mazo.push({ id: id++, tipo });
  }
  return mazo;
}

/** Un bicho por número: se reconoce de lejos sin leer. */
const BICHOS = ['🐌', '🐝', '🐞', '🦋', '🐠', '🦀', '🦉', '🦔', '🦖', '🐳'] as const;
const COLORES = [
  '#f4b6c2', '#ffd166', '#ff6b6b', '#7bc8f6', '#ffa552',
  '#f07167', '#c49a6c', '#a5d86e', '#59c9a5', '#8ea7ff',
] as const;

export function aspecto(carta: Carta): { grande: string; chico: string; color: string } {
  switch (carta.tipo) {
    case 'numero':
      return { grande: String(carta.n), chico: BICHOS[carta.n - 1]!, color: COLORES[carta.n - 1]! };
    case 'mas':
      return { grande: `+${carta.n}`, chico: '✨', color: '#fff0a8' };
    case 'doble':
      return { grande: '×2', chico: '✨', color: '#ffcb3d' };
    case 'trebol':
      return { grande: '🍀', chico: 'trébol', color: '#d4f7c5' };
    case 'hielo':
      return { grande: '🧊', chico: 'hielo', color: '#cdeeff' };
    case 'remolino':
      return { grande: '🌪️', chico: 'remolino', color: '#ddd0ff' };
  }
}
