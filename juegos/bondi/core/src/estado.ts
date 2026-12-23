import type { Bondi } from './pasajeros.js';

export type JugadorId = string;

export interface Jugador {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  /** Lo que junta. Gana el que menos tiene; con capicúas puede quedar bajo cero. */
  quejas: number;
  enMano: number;
  /** Los pasajeros que le quedan, de menor a mayor. */
  cartas: number[];
  /** El que manda en este turno. Nadie más lo ve hasta que se muestran. */
  elegida: number | null;
  /** Ya lo confirmó: no hay que esperarlo más. */
  firme: boolean;
  /** Turnos seguidos que dejó pasar sin tocar nada. */
  dormido: number;
  stats: {
    /** Cuántas veces se llevó un bondi. */
    lios: number;
    /** Las quejas del peor. */
    peor: number;
    capicuas: number;
    /** Subió justo detrás del número anterior. */
    justos: number;
  };
}

/** Lo que acaba de pasar con uno de la parada. */
export interface Movida {
  asiento: number;
  carta: number;
  bondi: number;
  /** Los que se bajaron. Vacío: subió sin problemas. */
  bajan: number[];
  /** `lleno`: era el sexto. `bajo`: era más bajo que todos y eligió cuál vaciar. */
  motivo: 'lleno' | 'bajo' | null;
  quejas: number;
}

export type Fase = 'intro' | 'mano' | 'elegir' | 'mostrar' | 'subir' | 'bajar' | 'tabla' | 'final';

export interface EstadoPartida {
  semilla: string;
  revancha: number;
  fase: Fase;
  /** Sube en cada transición. Los clientes arrancan animaciones cuando cambia. */
  paso: number;
  mano: number;
  /** Desde 1. */
  turno: number;
  bondis: Bondi[];
  /** Los que esperan en este turno, de menor a mayor. Los que ya subieron siguen acá. */
  parada: { asiento: number; carta: number }[];
  subidos: number;
  movida: Movida | null;
  jugadores: Jugador[];
  otraVez: JugadorId[];
  idos: JugadorId[];
  sinEsperar: boolean;
}
