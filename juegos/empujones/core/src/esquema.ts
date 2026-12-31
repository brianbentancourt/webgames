/**
 * Cómo valida el servidor lo que le mandan. Va aparte del protocolo para que zod no
 * viaje a la tele ni al celu, que de acá solo usan el tipo.
 */

import { OPCIONES } from '@asado/core';
import { z } from 'zod';
import { MALDADES, OBJETOS, type Maldad, type ObjetoId } from './estado.js';
import { LIMITES } from './config.js';
import type { CodigoError } from './protocolo.js';
import { CASILLEROS } from './tablero.js';

const una = (cuantas: number) => z.number().int().min(0).max(cuantas - 1);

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
  /** Ver lo mismo que la tele de esa sala, sin ser la tele: para el que juega desde lejos. */
  z.object({ t: z.literal('mirar'), sala: z.string().length(4) }),
  /** Lo entiende el servidor, pero acá no se ofrece: sin tele no se ve nada. */
  z.object({ t: z.literal('crear_sala'), nombre: z.string().min(1).max(16) }),
  z.object({ t: z.literal('listo'), listo: z.boolean() }),
  z.object({ t: z.literal('bots'), activos: z.boolean() }),
  /** El joystick, de -100 a 100 por eje. Se repite una vez por segundo aunque esté quieto: así se sabe que el celu sigue ahí. */
  z.object({
    t: z.literal('palanca'),
    x: z.number().int().min(-100).max(100),
    y: z.number().int().min(-100).max(100),
  }),
  /** Un toque del botón. */
  z.object({ t: z.literal('empujar') }),
  /** La sala elige entre la partida con tablero y la corta. */
  z.object({ t: z.literal('modo'), modo: z.enum(['tablero', 'corta']) }),
  /** Lo que hace en el tablero esta ronda. */
  z.object({
    t: z.literal('jugada'),
    jugada: z.object({
      destino: una(CASILLEROS),
      objeto: z.enum(Object.keys(OBJETOS) as [ObjetoId, ...ObjetoId[]]).nullable(),
      a: una(LIMITES.jugadoresMax).nullable(),
      para: una(LIMITES.jugadoresMax).nullable(),
    }),
  }),
  /** La que el último le elige al primero. */
  z.object({ t: z.literal('maldad'), cual: z.enum(Object.keys(MALDADES) as [Maldad, ...Maldad[]]) }),
  /** Cómo quiere verse. Vale desde la próxima partida. */
  z.object({
    t: z.literal('aspecto'),
    aspecto: z.object({
      bicho: una(OPCIONES.bicho), color: una(OPCIONES.color), gorro: una(OPCIONES.gorro), detalle: una(OPCIONES.detalle), extra: una(OPCIONES.extra),
    }),
  }),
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
