/**
 * Salas en memoria. Una sala es un código de 4 letras, una TV y hasta 10 celulares.
 *
 * Deliberadamente sin base de datos: una partida dura 15 minutos y no sobrevive a
 * un reinicio del proceso. Si algún día hay que persistir, se persiste el log de
 * comandos y la semilla, no el estado (el motor es determinista).
 */

import { randomUUID } from 'node:crypto';
import type { WebSocket } from 'ws';
import type { Aspecto } from '@asado/core';
import { MOTORES, type Estado, type IdMotor } from './motores.js';

/** Sin vocales: no salen palabras y no se confunden por teléfono. */
const ALFABETO = 'BCDFGHJKLMNPQRSTVWXYZ';

export interface Asiento {
  id: string;
  nombre: string;
  /** Token de reconexión. El celular lo guarda y vuelve con él. */
  sesion: string;
  listo: boolean;
  socket: WebSocket | null;
  /** La sala cambió de juego y este celu todavía no llegó: ni se lo espera ni juega hasta que venga. */
  porVenir?: true;
  /** Cómo eligió verse. Se elige en «Todos al asado» y en «A los empujones». */
  aspecto?: Aspecto;
  /** Cuándo mandó la última reacción, para que nadie tape la pantalla a toques. */
  reaccionoEn?: number;
}

export interface Sala {
  codigo: string;
  juego: IdMotor;
  /** `null` si se juega sin tele, o si la tele se cortó y se la espera. */
  tv: WebSocket | null;
  /** Con esto vuelve la tele que se cortó. Falta si la sala se abrió sin tele. */
  sesionTv?: string;
  /** Cuánto se espera a la tele que se cortó. Mientras existe, la partida está en pausa. */
  teleTimerId?: NodeJS.Timeout;
  /** Lo que le quedaba a la fase cuando se puso en pausa. */
  pausadaConMs?: number;
  /** Recién cambió de juego: la tele está cargando, no se cortó. */
  mudandose?: true;
  /** Pantallas que ven lo mismo que la tele, en el celu de los que juegan desde lejos. */
  espejos: Set<WebSocket>;
  asientos: Map<string, Asiento>;
  /** Completar la mesa con bots. */
  bots: boolean;
  /** Qué partida eligieron, en los juegos que tienen más de una. */
  modo?: string;
  creadaEn: number;
  partida?: Estado;
  /** Cuenta regresiva de "todos listos" antes de que exista `partida`. */
  lobbyTimerId?: NodeJS.Timeout;
  /**
   * Reloj de la fase en curso, una vez que existe `partida` (viene de un
   * efecto `agendar` del motor). Campo separado a propósito: si compartiera
   * el mismo timer que el lobby, un jugador reconectando a mitad de una noche
   * cancelaría el único reloj que hace avanzar la partida y la noche
   * quedaría congelada para siempre sin que nadie lo note.
   */
  faseTimerId?: NodeJS.Timeout;
  /** Cuándo vence `faseTimerId`, en reloj del servidor. */
  venceEn?: number;
  /** Cuándo tenía que vencer el reloj anterior. Con esto un pulso repetido no se atrasa. */
  vencio?: number;
  /** Sin tele: cuánto aguanta la sala sin nadie conectado. */
  vacioTimerId?: NodeJS.Timeout;
}

const salas = new Map<string, Sala>();

/** `tv` es `null` cuando se juega solo con celulares. */
export function crearSala(tv: WebSocket | null, juego: IdMotor): Sala {
  let codigo: string;
  do {
    codigo = Array.from({ length: 4 }, () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)]).join('');
  } while (salas.has(codigo));

  const sala: Sala = {
    codigo,
    juego,
    tv,
    ...(tv !== null ? { sesionTv: randomUUID() } : {}),
    espejos: new Set(),
    asientos: new Map(),
    bots: true,
    creadaEn: Date.now(),
  };
  salas.set(codigo, sala);
  return sala;
}

/** Un código de otro juego es como si no existiera. */
export function obtenerSala(codigo: string, juego: IdMotor): Sala | undefined {
  const sala = salas.get(codigo.toUpperCase());
  return sala?.juego === juego ? sala : undefined;
}

/** La sala existe, pero juega a otra cosa: cambió de juego, o se abrió la página equivocada. */
export function salaEnOtroJuego(codigo: string, juego: IdMotor): Sala | undefined {
  const sala = salas.get(codigo.toUpperCase());
  return sala?.juego === juego ? undefined : sala;
}

export const todasLasSalas = (): Sala[] => [...salas.values()];

export const salaPorCodigo = (codigo: string): Sala | undefined => salas.get(codigo.toUpperCase());

export function cerrarSala(codigo: string): void {
  const sala = salas.get(codigo);
  if (sala) {
    if (sala.lobbyTimerId) clearTimeout(sala.lobbyTimerId);
    if (sala.faseTimerId) clearTimeout(sala.faseTimerId);
    if (sala.vacioTimerId) clearTimeout(sala.vacioTimerId);
    if (sala.teleTimerId) clearTimeout(sala.teleTimerId);
    salas.delete(codigo);
    for (const espejo of sala.espejos) espejo.close();
  }
}

export type ResultadoUnirse =
  | { ok: true; asiento: Asiento; volvio: boolean }
  | { ok: false; codigo: 'sala_llena' | 'sesion_invalida' };

export function unirse(
  sala: Sala,
  nombre: string,
  sesion: string | undefined,
  socket: WebSocket,
): ResultadoUnirse {
  if (sesion !== undefined) {
    const previo = [...sala.asientos.values()].find((a) => a.sesion === sesion);
    if (previo === undefined) return { ok: false, codigo: 'sesion_invalida' };
    // Reconectar es repintar: llega el estado y listo. No hay estado en el cliente (D4).
    previo.socket = socket;
    previo.nombre = nombre;
    delete previo.porVenir;
    return { ok: true, asiento: previo, volvio: true };
  }

  if (sala.asientos.size >= MOTORES[sala.juego].limites.jugadoresMax) return { ok: false, codigo: 'sala_llena' };

  const asiento: Asiento = {
    id: randomUUID(),
    nombre,
    sesion: randomUUID(),
    listo: false,
    socket,
  };
  sala.asientos.set(asiento.id, asiento);
  return { ok: true, asiento, volvio: false };
}

/** Un jugador que se desconecta NO se va de la caravana: se marca y sigue. */
export function desconectar(sala: Sala, id: string): void {
  const asiento = sala.asientos.get(id);
  if (asiento !== undefined) asiento.socket = null;
}

export const seJuegaSinTele = (sala: Sala): boolean => sala.sesionTv === undefined;

/** Se está esperando a que vuelva la tele. */
export const enPausa = (sala: Sala): boolean => sala.teleTimerId !== undefined;

export function dejarDeMirar(socket: WebSocket): void {
  for (const sala of salas.values()) sala.espejos.delete(socket);
}

/** La sala de una tele o de un jugador. Un espejo no es de nadie: solo mira. */
export function salaDe(socket: WebSocket): Sala | undefined {
  for (const sala of salas.values()) {
    if (sala.tv === socket) return sala;
    for (const asiento of sala.asientos.values()) {
      if (asiento.socket === socket) return sala;
    }
  }
  return undefined;
}
