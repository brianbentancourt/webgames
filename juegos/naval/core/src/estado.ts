/** El estado completo de una partida. Lo tiene solo el servidor. */

export type JugadorId = string;
export type EquipoId = 0 | 1;

/** Una casilla es `fila * lado + columna`. */
export type Celda = number;
export type Barco = Celda[];

export interface Jugador {
  id: JugadorId;
  nombre: string;
  bot: boolean;
  equipo: EquipoId;
  /** Solo en `armar`. */
  listo: boolean;
  /** Solo en `turno`: la casilla que marcó, y si ya la confirmó. */
  mira: Celda | null;
  fuego: boolean;
  /** Cuántos turnos seguidos de su equipo lleva sin tocar el celu. */
  dormido: number;
}

export interface Equipo {
  barcos: Barco[];
  /** Lo que ESTE equipo ya tiró sobre el tablero del otro. */
  tiros: Celda[];
  /** Cuántas veces sorteó la flota: es parte de la semilla. */
  sorteos: number;
}

export interface Disparo {
  equipo: EquipoId;
  celda: Celda;
  resultado: 'agua' | 'tocado' | 'hundido';
}

export type Fase = 'armar' | 'turno' | 'disparo' | 'final';

export interface EstadoPartida {
  semilla: string;
  revancha: number;
  fase: Fase;
  /** Sube en cada transición; los clientes lo usan para animar. */
  paso: number;
  turno: EquipoId;
  jugadores: Jugador[];
  equipos: [Equipo, Equipo];
  ultimo: Disparo | null;
  ganador: EquipoId | null;
  /** Al final: quiénes ya pidieron otra. */
  otraVez: JugadorId[];
  idos: JugadorId[];
  sinEsperar: boolean;
}
