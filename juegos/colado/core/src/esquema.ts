/**
 * Cómo valida el servidor lo que le mandan. Va aparte del protocolo para que zod no
 * viaje a la tele ni al celu, que de acá solo usan el tipo.
 */

import { z } from 'zod';
import { REGLAS } from './config.js';
import type { CodigoError } from './protocolo.js';

const coordenada = z.number().int().min(0).max(REGLAS.trazo.lado);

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
  /** Es un mensaje de sala; acá no hay bots. */
  z.object({ t: z.literal('bots'), activos: z.boolean() }),
  /** "Ya vi mi palabra". */
  z.object({ t: z.literal('visto') }),
  /** Un trazo, en coordenadas relativas a un lienzo cuadrado. */
  z.object({
    t: z.literal('trazo'),
    puntos: z.array(z.tuple([coordenada, coordenada])).min(REGLAS.trazo.minPuntos).max(REGLAS.trazo.maxPuntos),
  }),
  z.object({ t: z.literal('votar'), a: z.string() }),
  /** El colado descubierto arriesga la palabra. */
  z.object({ t: z.literal('adivinar'), palabra: z.string() }),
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
