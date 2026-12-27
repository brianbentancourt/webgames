/** De la lista de partidas a los números del panel. Sin React ni red, para poder probarlo. */

export interface Partida {
  id: string;
  juego: string;
  inicio: string;
  duracionMs: number;
  completa: boolean;
  revancha: boolean;
  sinTele: boolean;
  personas: string[];
  bots: number;
  ganaron: string[];
}

export interface FilaJuego {
  juego: string;
  partidas: number;
  minutos: number;
  /** Personas por partida, en promedio. */
  gente: number;
  terminadas: number;
  revanchas: number;
}

export interface FilaPersona {
  nombre: string;
  partidas: number;
  terminadas: number;
  ganadas: number;
  favorito: string;
  ultima: string;
}

export interface Tramo {
  desde: Date;
  partidas: number;
}

/** "Ana", "ana " y "ANA" son la misma: el nombre es lo único que hay para reconocerla. */
const clave = (nombre: string): string => nombre.trim().toLocaleLowerCase('es');

const dia = (d: Date, mas = 0): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + mas);

/** Los últimos `dias`, contando hoy. `null` es todo. */
export function enRango(partidas: readonly Partida[], dias: number | null, ahora: Date): Partida[] {
  if (dias === null) return [...partidas];
  const desde = dia(ahora, 1 - dias).getTime();
  return partidas.filter((p) => new Date(p.inicio).getTime() >= desde);
}

export function totales(partidas: readonly Partida[]) {
  const n = partidas.length;
  return {
    partidas: n,
    minutos: partidas.reduce((s, p) => s + p.duracionMs, 0) / 60_000,
    personas: new Set(partidas.flatMap((p) => p.personas.map(clave))).size,
    terminadas: n === 0 ? null : partidas.filter((p) => p.completa).length / n,
  };
}

/** Van todos los juegos, también los que nadie jugó: eso es lo que hay que ver. */
export function porJuego(partidas: readonly Partida[], juegos: readonly string[]): FilaJuego[] {
  return juegos
    .map((juego): FilaJuego => {
      const suyas = partidas.filter((p) => p.juego === juego);
      return {
        juego,
        partidas: suyas.length,
        minutos: suyas.reduce((s, p) => s + p.duracionMs, 0) / 60_000,
        gente: suyas.length === 0 ? 0 : suyas.reduce((s, p) => s + p.personas.length, 0) / suyas.length,
        terminadas: suyas.filter((p) => p.completa).length,
        revanchas: suyas.filter((p) => p.revancha).length,
      };
    })
    .sort((a, b) => b.partidas - a.partidas || b.minutos - a.minutos);
}

export function porPersona(partidas: readonly Partida[]): FilaPersona[] {
  const gente = new Map<string, { nombre: string; suyas: Partida[] }>();
  for (const p of partidas) {
    // Dos con el mismo nombre en una partida cuentan una vez.
    for (const [k, nombre] of new Map(p.personas.map((n) => [clave(n), n.trim()]))) {
      const g = gente.get(k) ?? { nombre, suyas: [] };
      g.nombre = nombre;
      g.suyas.push(p);
      gente.set(k, g);
    }
  }
  return [...gente]
    .map(([k, { nombre, suyas }]): FilaPersona => {
      const veces = new Map<string, number>();
      for (const p of suyas) veces.set(p.juego, (veces.get(p.juego) ?? 0) + 1);
      return {
        nombre,
        partidas: suyas.length,
        terminadas: suyas.filter((p) => p.completa).length,
        ganadas: suyas.filter((p) => p.ganaron.some((n) => clave(n) === k)).length,
        favorito: [...veces].sort((a, b) => b[1] - a[1])[0]![0],
        ultima: suyas.reduce((u, p) => (p.inicio > u ? p.inicio : u), ''),
      };
    })
    .sort((a, b) => b.partidas - a.partidas || b.ganadas - a.ganadas);
}

/** Un tramo por día, o por semana si son muchos. Los vacíos van igual: el hueco también dice algo. */
export function enElTiempo(partidas: readonly Partida[], dias: number | null, ahora: Date): { cada: 'día' | 'semana'; tramos: Tramo[] } {
  const primera = partidas.reduce((m, p) => Math.min(m, new Date(p.inicio).getTime()), ahora.getTime());
  const desde = dias === null ? dia(new Date(primera)) : dia(ahora, 1 - dias);
  const cuantos = Math.round((dia(ahora).getTime() - desde.getTime()) / 86_400_000) + 1;
  const paso = cuantos > 45 ? 7 : 1;
  const tramos: Tramo[] = [];
  for (let i = 0; i < cuantos; i += paso) tramos.push({ desde: dia(desde, i), partidas: 0 });
  for (const p of partidas) {
    const t = new Date(p.inicio);
    for (let i = tramos.length - 1; i >= 0; i--) {
      if (tramos[i]!.desde <= t) {
        tramos[i]!.partidas += 1;
        break;
      }
    }
  }
  return { cada: paso === 7 ? 'semana' : 'día', tramos };
}

/** Partidas que empezaron en cada hora del día, en la hora de quien mira. */
export function porHora(partidas: readonly Partida[]): number[] {
  const horas = Array.from({ length: 24 }, () => 0);
  for (const p of partidas) horas[new Date(p.inicio).getHours()]! += 1;
  return horas;
}

export function tiempo(minutos: number): string {
  const m = Math.round(minutos);
  if (m < 60) return `${m} min`;
  return m % 60 === 0 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
