/** Cómo se ve cada uno. Lo elige en el celu; el que no eligió recibe uno distinto a los demás. */

export const BICHOS = ['🦊', '🐸', '🐙', '🐧', '🐷', '🦁', '🐵', '🐼', '🦄', '🐢', '🐯', '🐰', '🐨', '🐻', '🐶', '🐱'] as const;

export const COLORES = [
  { nombre: 'naranja', color: '#ff7a3c' },
  { nombre: 'verde', color: '#5fc45a' },
  { nombre: 'fucsia', color: '#e0559b' },
  { nombre: 'celeste', color: '#3fa9f5' },
  { nombre: 'rosa', color: '#ff9fb0' },
  { nombre: 'amarillo', color: '#f2c233' },
  { nombre: 'marrón', color: '#b9855a' },
  { nombre: 'blanco', color: '#d8dee9' },
  { nombre: 'violeta', color: '#a877f0' },
  { nombre: 'turquesa', color: '#2fbfa7' },
] as const;

export const GORROS = ['nada', 'boina', 'chambergo', 'gorro de cocinero', 'gorra', 'corona', 'bonete', 'morrón'] as const;
export const DETALLES = ['nada', 'lentes', 'bigote', 'pañuelo', 'moño'] as const;
export const EXTRAS = ['nada', 'mate', 'brochette', 'globo', 'capa', 'guitarra'] as const;

/** Cada número es el lugar en su lista. */
export interface Aspecto {
  bicho: number;
  color: number;
  gorro: number;
  detalle: number;
  extra: number;
}

export const OPCIONES: Readonly<Record<keyof Aspecto, number>> = {
  bicho: BICHOS.length, color: COLORES.length, gorro: GORROS.length, detalle: DETALLES.length, extra: EXTRAS.length,
};

/** Dos iguales no se distinguen en la tele, por más que cambie el gorro. */
export const seConfunden = (a: Aspecto, b: Aspecto): boolean => a.bicho === b.bicho && a.color === b.color;

export const cara = (a: Aspecto) => ({ emoji: BICHOS[a.bicho]!, color: COLORES[a.color]!.color });

/**
 * El aspecto de cada asiento. Primero los que eligieron, en orden: si dos coinciden, al
 * segundo le cambia el color. Después, a los demás les toca un bicho que no tenga nadie.
 */
export function repartir(elegidos: readonly (Aspecto | undefined)[]): Aspecto[] {
  const van: Aspecto[] = [];
  const quedan = elegidos.map((a) => {
    if (a === undefined) return undefined;
    const suyo = { ...a };
    for (let i = 0; i < COLORES.length && van.some((o) => seConfunden(o, suyo)); i++) suyo.color = (suyo.color + 1) % COLORES.length;
    van.push(suyo);
    return suyo;
  });
  return quedan.map((a, asiento) => {
    if (a !== undefined) return a;
    let bicho = asiento % BICHOS.length;
    for (let i = 0; i < BICHOS.length && van.some((o) => o.bicho === bicho); i++) bicho = (bicho + 1) % BICHOS.length;
    const suyo = { bicho, color: bicho % COLORES.length, gorro: 0, detalle: 0, extra: 0 };
    van.push(suyo);
    return suyo;
  });
}
