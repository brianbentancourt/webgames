/**
 * Qué se ve en cada momento. El servidor manda cada subida ya resuelta; acá está la
 * película, que pasan igual la tele y el celu: ninguno cuenta el final antes.
 */

import { REGLAS } from './config.js';
import { BONDIS, destino, mazoPara, suben, sumar, tipoDe, ultimo, type Bondi } from './pasajeros.js';
import { lista } from './premios.js';
import type { Movida } from './estado.js';
import type { JugadorVista, VistaTV, VistaJugador } from './vistas.js';

/** `sube`: llega a la puerta. `lio`: no entra. `bajan`: se van todos. `sienta`: ya está. */
export type Etapa = 'sube' | 'lio' | 'bajan' | 'sienta';

export interface Corte {
  en: number;
  etapa: Etapa;
}

const TRANQUILO: Corte[] = [{ en: 0, etapa: 'sienta' }];
const LIO: Corte[] = [
  { en: 0, etapa: 'sube' },
  { en: 600, etapa: 'lio' },
  { en: 1400, etapa: 'bajan' },
  { en: 2350, etapa: 'sienta' },
];

export const cortes = (m: Movida | null): Corte[] => (m === null || m.motivo === null ? TRANQUILO : LIO);

type Vista = VistaTV | VistaJugador;

/** Los que van sentados en ese momento. Hasta que se bajan, siguen ahí. */
export const sentadosEn = (v: Vista, bondi: number, etapa: Etapa): Bondi =>
  v.movida !== null && v.movida.bondi === bondi && etapa !== 'sienta' ? v.movida.bajan : v.bondis[bondi]!;

/** El cartel de un bondi en ese momento, sin adelantar cómo termina el lío. */
export const cartelDe = (v: Vista, bondi: number, etapa: Etapa): string =>
  suben(v.bondis.map((_, i) => sentadosEn(v, i, etapa)), bondi, mazoPara(v.jugadores.length).length);

/** Cuántas quejas junta quien se lo lleve ahora. */
export const quejasDelBondi = (v: Vista, sentados: Bondi): number => sumar(sentados) * v.vale;

/** Las quejas de cada uno, sin adelantar las del lío que se está viendo. */
export const quejasEn = (v: Vista, j: JugadorVista, etapa: Etapa): number =>
  v.movida !== null && v.movida.asiento === j.asiento && etapa !== 'sienta' ? j.quejas - v.movida.quejas : j.quejas;

const NO_ENTRA = ['¡Al fondo no hay lugar!', '¡No entra nadie más!', '¡Se llenó el bondi!', '¡Correte, que no entro!'];
const ABAJO = ['¡Se bajan todos!', '¡Fin del recorrido!', '¡Hasta acá llegamos!'];

const una = (frases: readonly string[], paso: number) => frases[paso % frases.length]!;

const cuantas = (n: number) => (Math.abs(n) === 1 ? 'queja' : 'quejas');

export interface Frase {
  titulo: string;
  texto: string;
}

/** Lo que dice el cartel. Una idea por vez. */
export function frase(v: Vista, etapa: Etapa): Frase {
  const nombre = (asiento: number) => v.jugadores[asiento]?.nombre ?? '?';
  switch (v.fase) {
    case 'mano':
      return v.vale > 1
        ? { titulo: '¡Hora pico!', texto: 'Cada queja vale doble.' }
        : { titulo: '¡Ahí vienen los bondis!', texto: 'Miren sus pasajeros en el celu.' };
    case 'elegir': {
      const faltan = v.jugadores.filter((j) => !j.eligio);
      return {
        titulo: v.turno === v.turnos ? 'Va el último' : '¿A quién mandás?',
        texto:
          faltan.length === 0 || v.turno === v.turnos
            ? '¡Todos a la parada!'
            : faltan.length > 3
              ? `Faltan ${faltan.length}`
              : `Falta${faltan.length > 1 ? 'n' : ''} ${lista(faltan.map((j) => j.nombre))}`,
      };
    }
    case 'mostrar':
      return { titulo: '¡Todos a la parada!', texto: 'Suben de menor a mayor.' };
    case 'bajar': {
      const p = v.parada[v.subidos]!;
      return { titulo: `El ${p.carta} de ${nombre(p.asiento)} no tiene bondi`, texto: 'Vacía uno y se come sus quejas.' };
    }
    case 'subir': {
      const m = v.movida!;
      const quien = nombre(m.asiento);
      if (m.motivo === null) {
        const fila = v.bondis[m.bondi]!;
        const antes = fila[fila.length - 2]!;
        return {
          titulo: `El ${m.carta} de ${quien}`,
          texto: m.carta === antes + 1 ? `justito detrás del ${antes}` : `sube detrás del ${antes}`,
        };
      }
      if (etapa === 'sube') return { titulo: `El ${m.carta} de ${quien}…`, texto: m.motivo === 'lleno' ? `va detrás del ${ultimo(m.bajan)}` : `vacía el bondi ${BONDIS[m.bondi]!.nombre}` };
      if (etapa === 'lio') {
        return m.motivo === 'lleno'
          ? { titulo: una(NO_ENTRA, v.paso), texto: `Ya hay cinco: el ${m.carta} es el sexto.` }
          : { titulo: una(ABAJO, v.paso), texto: `${quien} se lleva sus quejas.` };
      }
      return m.quejas > 0
        ? { titulo: `¡${quien} se come ${m.quejas} ${cuantas(m.quejas)}!`, texto: m.quejas / v.vale >= 8 ? 'Un viaje inolvidable.' : '' }
        : m.quejas < 0
          ? { titulo: `¡${quien} se saca ${-m.quejas} ${cuantas(m.quejas)}!`, texto: 'El capicúa trae suerte.' }
          : { titulo: `${quien} zafa: 0 quejas`, texto: m.bajan.some((n) => tipoDe(n) === 'capicua') ? 'Gracias al capicúa.' : '' };
    }
    default:
      return { titulo: '', texto: '' };
  }
}

/** Dónde caería esta carta si subiera ahora mismo. */
export function siSubeAhora(bondis: readonly Bondi[], carta: number): { bondi: number; entra: boolean } | null {
  const bondi = destino(bondis, carta);
  return bondi === null ? null : { bondi, entra: bondis[bondi]!.length < REGLAS.asientos };
}
