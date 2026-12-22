import { REGLAS } from './config.js';
import type { Punto } from './estado.js';

/** Separación mínima entre puntos: menos que esto no se ve. */
const PASO = 8;

/**
 * Deja el trazo del dedo en algo que entra en el protocolo: enteros dentro del
 * lienzo, sin puntos pegados y nunca más del máximo. Un toque queda como un punto.
 */
export function simplificar(crudo: readonly Punto[]): Punto[] {
  const { lado, maxPuntos, minPuntos } = REGLAS.trazo;
  const entero = (n: number) => Math.min(lado, Math.max(0, Math.round(n)));
  const puntos = crudo.map(([x, y]): Punto => [entero(x), entero(y)]);
  if (puntos.length === 0) return [];

  let salida: Punto[] = [puntos[0]!];
  for (const p of puntos.slice(1, -1)) {
    const [x, y] = salida.at(-1)!;
    if (Math.hypot(p[0] - x, p[1] - y) >= PASO) salida.push(p);
  }
  if (puntos.length > 1) salida.push(puntos.at(-1)!);
  if (salida.length > maxPuntos) {
    const salto = (salida.length - 1) / (maxPuntos - 1);
    salida = Array.from({ length: maxPuntos }, (_, i) => salida[Math.round(i * salto)]!);
  }
  while (salida.length < minPuntos) salida.push(salida[0]!);
  return salida;
}
