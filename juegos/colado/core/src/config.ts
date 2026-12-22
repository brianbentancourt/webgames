/** Números del juego. Todo lo que se calibra jugando vive acá. */

export const LIMITES = {
  jugadoresMin: 3,
  jugadoresMax: 10,
  /** No hay bots: no saben dibujar ni disimular. */
  mesaConBots: 0,
} as const;

export const TIEMPOS = {
  intro: 14_000,
  /** Mirar la palabra. Se cierra antes si ya la vieron todos. */
  ver: 10_000,
  dibujar: 20_000,
  votar: 60_000,
  adivinar: 20_000,
  revelar: 12_000,
  /** Tras el primer voto de revancha: desde acá se puede arrancar sin los que faltan. */
  revanchaSinEsperar: 8_000,
} as const;

export const REGLAS = {
  rondas: 4,
  /** Hasta esta cantidad de jugadores se dan dos vueltas; con más, una. */
  maxParaDosVueltas: 6,
  opciones: 6,
  trazo: { minPuntos: 2, maxPuntos: 200, lado: 1000 },
  puntos: {
    zafa: 3,
    adivina: 2,
    /** A cada uno que lo votó, según si después adivinó o no. */
    votoConAdivinanza: 1,
    votoSinAdivinanza: 2,
    restoSinAdivinanza: 1,
  },
} as const;
