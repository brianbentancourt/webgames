/** Lo que cada uno le puede mandar al resto con un toque. No es parte de las reglas. */

export const REACCIONES = ['😂', '😱', '👏', '😈', '😭', '🍀'] as const;
export type Reaccion = (typeof REACCIONES)[number];

/** Lo que se ve una, y lo que hay que esperar para mandar la siguiente. */
export const REACCION = { dura: 3_000, pausa: 1_000 } as const;
