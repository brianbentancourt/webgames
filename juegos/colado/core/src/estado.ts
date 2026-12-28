/** El estado completo de una partida. Lo tiene solo el servidor. */

export type JugadorId = string;

export interface Jugador {
  id: JugadorId;
  nombre: string;
  total: number;
  /** Cuántas rondas le tocó ser el colado: baja la chance de repetir. */
  vecesColado: number;
}

export type Punto = readonly [number, number];

export interface Trazo {
  jugador: JugadorId;
  puntos: Punto[];
}

export type Fase = 'intro' | 'ver' | 'dibujar' | 'votar' | 'adivinar' | 'revelar' | 'final';

export interface Desenlace {
  que: 'zafa' | 'adivina' | 'atrapado';
  /** Lo que sumó cada uno en la ronda. */
  sumas: Record<JugadorId, number>;
}

export interface EstadoPartida {
  semilla: string;
  /** Cuántas revanchas van: la revancha no repite sorteos. */
  revancha: number;
  fase: Fase;
  /** Sube en cada transición; los clientes lo usan para animar. */
  paso: number;
  ronda: number;
  /** La ronda arrancó de nuevo porque se fue el colado. */
  repetida: boolean;
  jugadores: Jugador[];

  categoria: string;
  palabra: string;
  colado: JugadorId;
  /** El orden de la ronda, una vuelta. */
  orden: JugadorId[];
  /** Índice del turno actual, contando todas las vueltas. */
  turno: number;
  trazos: Trazo[];
  vistos: JugadorId[];
  votos: Record<JugadorId, JugadorId>;
  /** Las palabras entre las que elige el colado. Vacío fuera de `adivinar` y `revelar`. */
  opciones: string[];
  elegida: string | null;
  desenlace: Desenlace | null;

  categoriasUsadas: string[];

  /** Al final: quiénes ya pidieron otra. */
  otraVez: JugadorId[];
  /** Los que se fueron, a mitad de partida o al terminar: no se los espera. */
  idos: JugadorId[];
  /** Ya pasó la espera: cualquiera que haya votado puede arrancar. */
  sinEsperar: boolean;
}
