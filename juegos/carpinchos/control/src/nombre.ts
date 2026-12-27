/** Cómo te llamás: se escribe una vez y vale para todos los juegos. */

const DE_TODOS = 'juegos.nombre';
const DE_ESTE = 'carpinchos.nombre';

export const nombreGuardado = (): string => localStorage.getItem(DE_TODOS) ?? localStorage.getItem(DE_ESTE) ?? '';

export function guardarNombre(nombre: string): void {
  localStorage.setItem(DE_TODOS, nombre);
  // Con este vuelve solo a su asiento.
  localStorage.setItem(DE_ESTE, nombre);
}
