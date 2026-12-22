/**
 * Protocolo entre el servidor, la TV y los celulares. Los mensajes de sala son
 * iguales en todos los juegos; las jugadas son de este.
 */

import { z } from 'zod';
import { REGLAS } from './config.js';
import type { JugadorId } from './estado.js';
import type { VistaJugador, VistaTV } from './vistas.js';

/** Se sube cuando un cliente viejo deja de funcionar contra un servidor nuevo. */
export const VERSION_PROTOCOLO = 1;

/** Para que un proxy no corte el socket en los silencios de la sala. */
export const INTERVALO_PING_MS = 25_000;

const coordenada = z.number().int().min(0).max(REGLAS.trazo.lado);

export const MensajeEntranteSchema = z.discriminatedUnion('t', [
  z.object({
    t: z.literal('unirse'),
    sala: z.string().length(4),
    nombre: z.string().min(1).max(16),
    sesion: z.string().uuid().optional(),
  }),
  z.object({ t: z.literal('abrir_sala') }),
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
  /** Dejar el asiento. */
  z.object({ t: z.literal('salir') }),
  z.object({ t: z.literal('quitar_jugador'), jugador: z.string() }),
  z.object({ t: z.literal('ping') }),
]);

export type MensajeEntrante = z.infer<typeof MensajeEntranteSchema>;

export type MensajeSaliente =
  | { t: 'bienvenida'; version: number; sala: string; jugador?: JugadorId; sesion?: string; sinTele?: boolean }
  | {
      t: 'sala';
      codigo: string;
      jugadores: { id: JugadorId; nombre: string; listo: boolean }[];
      cuentaRegresiva?: number;
      bots: boolean;
    }
  | { t: 'tv'; vista: VistaTV }
  | { t: 'jugador'; vista: VistaJugador }
  | { t: 'en_espera' }
  | { t: 'error'; codigo: CodigoError; mensaje: string }
  | { t: 'pong' };

export type CodigoError =
  | 'sala_inexistente'
  | 'sala_llena'
  | 'sesion_invalida'
  | 'fuera_de_fase'
  | 'jugada_invalida'
  | 'mensaje_ilegible';

export const CLAVE_REINTENTO_VERSION = 'colado.recargado-por-version';

/** Ante una versión distinta se recarga una sola vez; si no alcanza, se avisa. */
export function decidirPorVersion(versionServidor: number, yaSeRecargo: boolean): 'seguir' | 'recargar' | 'rendirse' {
  if (versionServidor === VERSION_PROTOCOLO) return 'seguir';
  return yaSeRecargo ? 'rendirse' : 'recargar';
}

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
