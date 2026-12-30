/**
 * Qué se jugó: una línea JSON por partida, para el panel de administración. Es un archivo
 * y no una base porque solo se agrega al final y se lee entero al arrancar.
 *
 * Las salas siguen viviendo en memoria (ver salas.ts): acá solo queda lo que ya pasó.
 */

import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { appendFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** Los juegos en los que ganan o pierden todos juntos: ahí, que ganen todos no es un empate. */
const COOPERATIVOS: ReadonlySet<string> = new Set(['asado']);

export interface PartidaJugada {
  id: string;
  juego: string;
  /** ISO, en UTC: el panel lo pasa a la hora de quien mira. */
  inicio: string;
  /** Lo jugado, sin las pausas por un corte de la tele. */
  duracionMs: number;
  /** `false` si la sala se cerró antes del final. */
  completa: boolean;
  revancha: boolean;
  sinTele: boolean;
  personas: string[];
  bots: number;
  /** Las personas que ganaron. Vacío si ganó un bot, si empataron todos o si no terminó. */
  ganaron: string[];
}

export interface Sentado {
  id: string;
  nombre: string;
  bot: boolean;
}

interface EnCurso {
  inicio: number;
  revancha: boolean;
  sinTele: boolean;
  juego: string;
  sentados: Sentado[];
  pausadaDesde?: number;
  pausadaMs: number;
}

export class Historial {
  readonly partidas: PartidaJugada[] = [];
  /** Por código de sala. */
  private readonly enCurso = new Map<string, EnCurso>();
  /** Una escritura atrás de la otra: dos salas que terminan juntas no se mezclan. */
  private escribiendo: Promise<void> = Promise.resolve();

  constructor(
    private readonly archivo: string,
    private readonly ahora: () => number = Date.now,
  ) {
    mkdirSync(dirname(archivo), { recursive: true });
    let texto = '';
    try {
      texto = readFileSync(archivo, 'utf8');
    } catch {
      // Todavía no se jugó nada.
    }
    for (const linea of texto.split('\n')) {
      if (linea.trim() === '') continue;
      try {
        this.partidas.push(JSON.parse(linea) as PartidaJugada);
      } catch {
        console.error('[historial] línea ilegible, se saltea');
      }
    }
  }

  empieza(sala: string, datos: { juego: string; revancha: boolean; sinTele: boolean; sentados: Sentado[] }): void {
    this.enCurso.set(sala, { ...datos, inicio: this.ahora(), pausadaMs: 0 });
  }

  pausa(sala: string): void {
    const p = this.enCurso.get(sala);
    if (p) p.pausadaDesde ??= this.ahora();
  }

  sigue(sala: string): void {
    const p = this.enCurso.get(sala);
    if (p?.pausadaDesde === undefined) return;
    p.pausadaMs += this.ahora() - p.pausadaDesde;
    delete p.pausadaDesde;
  }

  /** `ganadores` son ids. Sin ellos, la partida quedó por la mitad. */
  termina(sala: string, ganadores?: readonly string[]): void {
    this.sigue(sala);
    const p = this.enCurso.get(sala);
    if (p === undefined) return;
    this.enCurso.delete(sala);
    const personas = p.sentados.filter((j) => !j.bot);
    const partida: PartidaJugada = {
      id: randomUUID(),
      juego: p.juego,
      inicio: new Date(p.inicio).toISOString(),
      duracionMs: this.ahora() - p.inicio - p.pausadaMs,
      completa: ganadores !== undefined,
      revancha: p.revancha,
      sinTele: p.sinTele,
      personas: personas.map((j) => j.nombre),
      bots: p.sentados.length - personas.length,
      // Si ganaron todos, no ganó nadie: salvo que jugaran juntos.
      ganaron:
        ganadores === undefined || (ganadores.length === p.sentados.length && !COOPERATIVOS.has(p.juego))
          ? []
          : personas.filter((j) => ganadores.includes(j.id)).map((j) => j.nombre),
    };
    this.partidas.push(partida);
    this.escribiendo = this.escribiendo
      .then(() => appendFile(this.archivo, `${JSON.stringify(partida)}\n`))
      // Que falle el disco no puede cortarle la noche a nadie.
      .catch((error: unknown) => console.error('[historial] no se pudo guardar una partida', error));
  }

  guardado(): Promise<void> {
    return this.escribiendo;
  }
}
