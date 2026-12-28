/**
 * Cómo valida el servidor lo que le mandan. Va aparte del protocolo para que zod no
 * viaje a la tele ni al celu, que de acá solo usan el tipo.
 */

import { z } from 'zod';
import type { CodigoError } from './protocolo.js';
import { REACCIONES } from './reacciones.js';

export const MensajeEntranteSchema = z.discriminatedUnion('t', [
  z.object({
    t: z.literal('unirse'),
    sala: z.string().length(4),
    nombre: z.string().min(1).max(16),
    sesion: z.string().uuid().optional(),
  }),
  /** Con `retomar`, la tele que se cortó vuelve a su sala. Si ya no existe, abre otra. */
  z.object({
    t: z.literal('abrir_sala'),
    retomar: z.object({ sala: z.string().length(4), sesion: z.string().uuid() }).optional(),
  }),
  /** Ver lo mismo que la tele de esa sala, sin ser la tele: la segunda casa. */
  z.object({ t: z.literal('mirar'), sala: z.string().length(4) }),
  /** Sin tele: la sala la abre un celular, que ya queda sentado. */
  z.object({ t: z.literal('crear_sala'), nombre: z.string().min(1).max(16) }),
  z.object({ t: z.literal('listo'), listo: z.boolean() }),
  z.object({ t: z.literal('bots'), activos: z.boolean() }),
  /** Pedir otra carta o plantarse. Se puede cambiar hasta que eligen todos. */
  z.object({ t: z.literal('pedir'), otra: z.boolean() }),
  /** A quién le tiro el ataque que me salió. */
  z.object({ t: z.literal('apuntar'), a: z.string() }),
  /** Ya quedé afuera: quién se quema. `null` es "nadie más". */
  z.object({ t: z.literal('apostar_quema'), a: z.string().nullable() }),
  /** Se la muestra a todos un momento. No toca la partida. */
  z.object({ t: z.literal('reaccion'), cual: z.enum(REACCIONES) }),
  /** "Voy de nuevo". Con `forzar`, arrancar sin los que faltan. */
  z.object({ t: z.literal('revancha'), forzar: z.boolean().optional() }),
  /** Con la partida terminada: todos vuelven a la sala de espera. */
  z.object({ t: z.literal('volver_sala') }),
  /** Antes de empezar o con la partida terminada: la sala entera pasa a otro juego. */
  z.object({ t: z.literal('cambiar_juego'), juego: z.string().max(32) }),
  /** Dejar el asiento. */
  z.object({ t: z.literal('salir') }),
  z.object({ t: z.literal('quitar_jugador'), jugador: z.string() }),
  z.object({ t: z.literal('ping') }),
]);

export type MensajeEntrante = z.infer<typeof MensajeEntranteSchema>;

/** Parseo defensivo: nunca lanza, devuelve el error como valor. */
export function leerEntrante(
  crudo: unknown,
): { ok: true; mensaje: MensajeEntrante } | { ok: false; codigo: CodigoError } {
  if (typeof crudo !== 'string') return { ok: false, codigo: 'mensaje_ilegible' };
  let json: unknown;
  try {
    json = JSON.parse(crudo);
  } catch {
    return { ok: false, codigo: 'mensaje_ilegible' };
  }
  const parsed = MensajeEntranteSchema.safeParse(json);
  return parsed.success ? { ok: true, mensaje: parsed.data } : { ok: false, codigo: 'jugada_invalida' };
}
