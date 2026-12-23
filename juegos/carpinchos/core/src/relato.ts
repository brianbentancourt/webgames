/** El relator. Una frase por cosa que pasa; la dicen igual la tele y, sin tele, el celular. */

import { nombreCarpincho as n, type Carpincho } from './carpinchos.js';
import { META, orden, type Movida, type Pista } from './pista.js';

export const lista = (x: readonly string[]) => (x.length <= 1 ? (x[0] ?? '') : `${x.slice(0, -1).join(', ')} y ${x.at(-1)}`);

/** Siempre la misma frase para el mismo paso: un repintado no la cambia. */
const una = (frases: readonly string[], paso: number) => frases[(paso * 7) % frases.length]!;

/** Lo que se canta cuando sale el dado, antes de que se mueva. */
export function anuncio(m: Movida, paso: number): string {
  const q = n(m.carpincho);
  const encima = m.grupo.length - 1;
  if (encima >= 2) return una([`${q}, con ${encima} encima. ¡Qué espalda!`, `¡Se mueve la torre de ${q}!`], paso);
  if (encima === 1) return una([`Sale ${q} y lleva a upa a ${n(m.grupo[1]!)}`, `${q} arranca con ${n(m.grupo[1]!)} a cuestas`], paso);
  return una([`Le toca a ${q}`, `¡Sale ${q}!`, `Ojo que va ${q}`, `${q} pide pista`], paso);
}

export const relatoLargada = (pista: Pista, paso: number) =>
  `¡${n(orden(pista)[0]!)} ${una(['pica en punta', 'sale adelante', 'arranca primero'], paso)}!`;

/** Lo que se canta cuando ya se acomodó. */
export function relato(m: Movida, antes: Pista, despues: Pista, paso: number, dueño: (id: string) => string): string {
  const q = n(m.carpincho);
  const primero = orden(despues)[0]!;
  const eraPrimero = orden(antes)[0]!;

  if (m.hasta === META) {
    return primero === m.carpincho
      ? una([`¡${q} cruza la meta!`, `¡Llegó ${q}! ¡Carrera terminada!`], paso)
      : `¡Cruza ${q}, pero gana ${n(primero)}, que iba arriba!`;
  }
  if (m.trampa?.tipo === 'barro') {
    return m.conQuien.length > 0
      ? `¡Barro de ${dueño(m.trampa.de)}! ${q} resbala y queda abajo de todo`
      : una([`¡${q} pisa el barro de ${dueño(m.trampa.de)} y recula!`, `Resbalón de ${q}. Gracias, ${dueño(m.trampa.de)}.`], paso);
  }
  if (m.trampa?.tipo === 'pasto') return `¡Pastito de ${dueño(m.trampa.de)}! ${q} pega un pique más`;
  if (primero !== eraPrimero) {
    return primero === m.carpincho
      ? una([`¡${q} pasa al frente!`, `¡Cambio de punta: ahora manda ${q}!`], paso)
      : `¡${n(primero)} pasa al frente sin mover una pata!`;
  }
  if (m.conQuien.length > 0) {
    const abajo = m.conQuien.at(-1)!;
    return una([`${q} se le trepa a ${n(abajo)}`, `${n(abajo)} ahora carga con ${lista(m.grupo.map(n))}`, `${q} arriba de ${n(abajo)}. Cómodo.`], paso);
  }
  if (m.dado === 1) return una([`${q} avanza una. Sin apuro.`, `Uno solo para ${q}. Está pastando.`], paso);
  return una([`${q} avanza ${m.dado}`, `Buen tranco de ${q}`, `${m.dado} para ${q}. Ahí va.`], paso);
}
