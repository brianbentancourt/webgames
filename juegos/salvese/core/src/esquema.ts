/**
 * Cómo valida el servidor lo que le mandan. Va aparte del protocolo para que zod no
 * viaje a la tele ni al celu, que de acá solo usan el tipo.
 */

import { z } from 'zod';
import type { CodigoError } from './protocolo.js';

const Casilla = z.object({ x: z.number().int().min(0).max(20), y: z.number().int().min(0).max(20) });

export const MensajeEntranteSchema = z.discriminatedUnion('t', [
  /** Un celular entra a la sala. Sin `sesion` es alguien nuevo; con `sesion`, vuelve. */
  z.object({
    t: z.literal('unirse'),
    sala: z.string().length(4),
    nombre: z.string().min(1).max(16),
    sesion: z.string().uuid().optional(),
  }),
  /** La TV abre la sala y queda suscrita. Es el único cliente que puede crearla. */
  /** Con `retomar`, la tele que se cortó vuelve a su sala. Si ya no existe, abre otra. */
  z.object({
    t: z.literal('abrir_sala'),
    retomar: z.object({ sala: z.string().length(4), sesion: z.string().uuid() }).optional(),
  }),
  /** Ver lo mismo que la tele de esa sala, sin ser la tele: la segunda casa. */
  z.object({ t: z.literal('mirar'), sala: z.string().length(4) }),
  z.object({ t: z.literal('listo'), listo: z.boolean() }),
  /** Completar la mesa con bots, o no. */
  z.object({ t: z.literal('bots'), activos: z.boolean() }),
  /** Adónde voy y, si tiro, dónde. Se puede cambiar hasta que eligen todos. */
  z.object({ t: z.literal('jugar'), ir: Casilla, bomba: Casilla.nullable() }),
  /** Desde el final: otra partida con la misma mesa. */
  z.object({ t: z.literal('revancha') }),
  /** Desde el final: todos vuelven a la sala de espera, para cambiar quiénes juegan. */
  z.object({ t: z.literal('volver_sala') }),
  /** Antes de empezar o con la partida terminada: la sala entera pasa a otro juego. */
  z.object({ t: z.literal('cambiar_juego'), juego: z.string().max(32) }),
  /** Me voy del juego. A mitad de partida el servidor no lo atiende. */
  z.object({ t: z.literal('salir') }),
  z.object({ t: z.literal('quitar_jugador'), jugador: z.string() }),
  z.object({ t: z.literal('ping') }),
]);

export type MensajeEntrante = z.infer<typeof MensajeEntranteSchema>;

/** Parseo defensivo: nunca lanza, devuelve el error como valor. */
export function leerEntrante(
  crudo: unknown,
): { ok: true; mensaje: MensajeEntrante } | { ok: false; codigo: CodigoError } {
  const texto = typeof crudo === 'string' ? crudo : null;
  if (texto === null) return { ok: false, codigo: 'mensaje_ilegible' };

  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    return { ok: false, codigo: 'mensaje_ilegible' };
  }

  const parsed = MensajeEntranteSchema.safeParse(json);
  if (!parsed.success) return { ok: false, codigo: 'jugada_invalida' };
  return { ok: true, mensaje: parsed.data };
}
