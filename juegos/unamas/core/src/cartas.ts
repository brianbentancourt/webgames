/** El mazo y cómo se ve cada carta: igual en la tele y en el celular. */

import { REGLAS } from './config.js';

/** Las que se le tiran a otro apenas salen. */
export type Ataque = 'hielo' | 'remolino' | 'mosquito' | 'mapache';

export interface CartaAtaque {
  id: number;
  tipo: Ataque;
}

export type Carta =
  | { id: number; tipo: 'numero'; n: number }
  | { id: number; tipo: 'mas'; n: number }
  | { id: number; tipo: 'doble' | 'trebol' }
  | CartaAtaque;

/** Qué le pasa a quien le tiran cada una, en un renglón: lo mismo en la tele, en el celu y en la ayuda. */
export const ATAQUES: Record<Ataque, { icono: string; nombre: string; regla: string }> = {
  hielo: { icono: '🧊', nombre: 'Hielo', regla: 'Guarda lo que tiene y no suma más' },
  remolino: { icono: '🌪️', nombre: 'Remolino', regla: `Come ${REGLAS.remolino} cartas seguidas` },
  mosquito: { icono: '🦟', nombre: 'Mosquito', regla: `Pierde ${REGLAS.mosquito} puntos de la ronda` },
  mapache: { icono: '🦝', nombre: 'Mapache', regla: 'Le robás una al azar. Si repetís, te quemás' },
};

export const esAtaque = (c: Carta): c is CartaAtaque => c.tipo in ATAQUES;

export function mazoCompleto(): Carta[] {
  const mazo: Carta[] = [];
  let id = 0;
  for (let n = 1; n <= REGLAS.mayorNumero; n++) {
    for (let i = 0; i < n; i++) mazo.push({ id: id++, tipo: 'numero', n });
  }
  for (const n of [2, 4, 6, 8]) mazo.push({ id: id++, tipo: 'mas', n });
  mazo.push({ id: id++, tipo: 'doble' });
  for (const tipo of ['trebol', 'hielo', 'remolino', 'mosquito', 'mapache'] as const) {
    for (let i = 0; i < REGLAS.especiales[tipo]; i++) mazo.push({ id: id++, tipo });
  }
  return mazo;
}

/** Un bicho por número: se reconoce de lejos sin leer. */
const BICHOS = ['🐌', '🐝', '🐞', '🦋', '🐠', '🦀', '🦉', '🦔', '🦖', '🐳'] as const;
const COLORES = [
  '#f4b6c2', '#ffd166', '#ff6b6b', '#7bc8f6', '#ffa552',
  '#f07167', '#c49a6c', '#a5d86e', '#59c9a5', '#8ea7ff',
] as const;

const OSCURA = '#241433';

/** Hielo, remolino y mapache van sin nombre al pie: nunca quedan en una mano, y donde se los muestra se lo dice al lado. */
export function aspecto(carta: Carta): { grande: string; chico: string; color: string; tinta: string } {
  switch (carta.tipo) {
    case 'numero':
      return { grande: String(carta.n), chico: BICHOS[carta.n - 1]!, color: COLORES[carta.n - 1]!, tinta: OSCURA };
    case 'mas':
      return { grande: `+${carta.n}`, chico: '✨', color: '#fff0a8', tinta: OSCURA };
    case 'doble':
      return { grande: '×2', chico: '✨', color: '#ffcb3d', tinta: OSCURA };
    case 'trebol':
      return { grande: '🍀', chico: 'trébol', color: '#d4f7c5', tinta: OSCURA };
    case 'hielo':
      return { grande: '🧊', chico: '', color: '#cdeeff', tinta: OSCURA };
    case 'remolino':
      return { grande: '🌪️', chico: '', color: '#ddd0ff', tinta: OSCURA };
    // Al revés que las demás, letra clara sobre fondo oscuro: es la única que resta.
    case 'mosquito':
      return { grande: `−${REGLAS.mosquito}`, chico: '🦟', color: '#8f2a48', tinta: '#fff6e0' };
    case 'mapache':
      return { grande: '🦝', chico: '', color: '#cfd6e0', tinta: OSCURA };
  }
}
