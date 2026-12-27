import { describe, expect, it } from 'vitest';
import { enElTiempo, enRango, porHora, porJuego, porPersona, tiempo, totales, type Partida } from './resumen.js';

const ahora = new Date(2026, 11, 27, 15, 0);
const una = (cambios: Partial<Partida> & { cuando?: Date } = {}): Partida => {
  const { cuando = ahora, ...resto } = cambios;
  return {
    id: 'x', juego: 'unamas', inicio: cuando.toISOString(), duracionMs: 300_000, completa: true,
    revancha: false, sinTele: false, personas: ['Ana', 'Beto'], bots: 0, ganaron: ['Ana'], ...resto,
  };
};

describe('resumen del panel', () => {
  it('«7 días» cuenta hoy y los seis anteriores enteros', () => {
    const p = [una({ cuando: new Date(2026, 11, 21, 0, 1) }), una({ cuando: new Date(2026, 11, 20, 23, 59) })];
    expect(enRango(p, 7, ahora)).toEqual([p[0]]);
    expect(enRango(p, null, ahora)).toHaveLength(2);
  });

  it('ordena los juegos por partidas y deja los que nadie jugó', () => {
    const f = porJuego([una(), una({ juego: 'bondi' }), una({ juego: 'bondi', completa: false, revancha: true, personas: ['Ana'] })], ['unamas', 'naval', 'bondi']);
    expect(f.map((x) => [x.juego, x.partidas])).toEqual([['bondi', 2], ['unamas', 1], ['naval', 0]]);
    expect(f[0]).toMatchObject({ minutos: 10, gente: 1.5, terminadas: 1, revanchas: 1 });
  });

  it('junta a la misma persona escrita distinto', () => {
    const f = porPersona([una(), una({ personas: ['ana ', 'ANA'], ganaron: ['ANA'], juego: 'bondi' }), una({ personas: ['Ana'], ganaron: [], completa: false })]);
    expect(f[0]).toMatchObject({ nombre: 'Ana', partidas: 3, terminadas: 2, ganadas: 2, favorito: 'unamas' });
    expect(totales([una(), una({ personas: ['ana'] })]).personas).toBe(2);
  });

  it('sin partidas no divide por cero', () => {
    expect(totales([]).terminadas).toBeNull();
    expect(enElTiempo([], null, ahora).tramos).toHaveLength(1);
    expect(porJuego([], ['bondi'])[0]!.gente).toBe(0);
  });

  it('ningún tramo pierde partidas, por día ni por semana', () => {
    const p = [0, 3, 50, 80].map((d) => una({ cuando: new Date(2026, 11, 27 - d, 10) }));
    const todo = enElTiempo(p, null, ahora);
    expect(todo.cada).toBe('semana');
    expect(todo.tramos.reduce((s, t) => s + t.partidas, 0)).toBe(4);
    const semana = enElTiempo(enRango(p, 7, ahora), 7, ahora);
    expect(semana.tramos.map((t) => t.partidas)).toEqual([0, 0, 0, 1, 0, 0, 1]);
  });

  it('hora y tiempo', () => {
    expect(porHora([una({ cuando: new Date(2026, 11, 1, 23, 50) })])[23]).toBe(1);
    expect([tiempo(0), tiempo(59.6), tiempo(135)]).toEqual(['0 min', '1 h', '2 h 15 min']);
  });
});
