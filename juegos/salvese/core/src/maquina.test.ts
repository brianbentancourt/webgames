import { describe, expect, it } from 'vitest';
import { REGLAS } from './config.js';
import type { EstadoPartida, Jugador, Pos } from './estado.js';
import { jugadorId } from './ids.js';
import { adentro, alcance, casillasAlcanzables, clave, seSalvaDelAgua } from './mapa.js';
import { momentos } from './momentos.js';
import { total } from './premios.js';
import { reducir, type Comando, type Participante } from './maquina.js';
import { proyectarJugador, proyectarTV } from './vistas.js';

const mesa = (n: number, bot = false): Participante[] =>
  Array.from({ length: n }, (_, i) => ({ id: jugadorId(`j${i}`), nombre: `J${i}`, bot }));

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}

const vencer = (e: EstadoPartida) => aplicar(e, { t: 'vencio_fase' });

/** Un tablero vacío y a mano, en `elegir`, para probar una regla por vez. */
function escenario(jugadores: (Partial<Jugador> & { pos: Pos })[], extra: Partial<EstadoPartida> = {}) {
  const base = vencer(aplicar(null, { t: 'empezar', semilla: 's', jugadores: mesa(jugadores.length) }));
  return {
    ...base,
    turno: 3,
    rocas: [],
    oro: [],
    cofre: null,
    carpa: null,
    jugadores: base.jugadores.map((j, i) => ({ ...j, ...jugadores[i] })),
    ...extra,
  } satisfies EstadoPartida;
}

const jugar = (e: EstadoPartida, i: number, ir: Pos, bomba: Pos | null = null) =>
  aplicar(e, { t: 'jugar', jugador: jugadorId(`j${i}`), ir, bomba });

describe('turno', () => {
  it('espera a todas las personas y resuelve con la última', () => {
    let e = escenario([{ pos: { x: 0, y: 0 } }, { pos: { x: 8, y: 6 } }]);
    e = jugar(e, 0, { x: 1, y: 0 });
    expect(e.fase).toBe('elegir');
    e = jugar(e, 1, { x: 7, y: 6 });
    expect(e.fase).toBe('resolver');
    expect(e.jugadores[0]!.pos).toEqual({ x: 1, y: 0 });
  });

  it('el que no eligió se queda quieto', () => {
    const e = vencer(escenario([{ pos: { x: 0, y: 0 } }, { pos: { x: 8, y: 6 } }]));
    expect(e.jugadores[0]!.pos).toEqual({ x: 0, y: 0 });
  });

  it('no deja ir más lejos que los pasos, ni correr con bomba', () => {
    const e = escenario([{ pos: { x: 0, y: 0 } }, { pos: { x: 8, y: 6 } }]);
    const lejos = { x: REGLAS.pasosCorriendo + 1, y: 0 };
    expect(reducir(e, { t: 'jugar', jugador: jugadorId('j0'), ir: lejos, bomba: null }).ok).toBe(false);
    expect(
      reducir(e, { t: 'jugar', jugador: jugadorId('j0'), ir: { x: 2, y: 0 }, bomba: { x: 4, y: 4 } }).ok,
    ).toBe(false);
  });

  it('las rocas cortan el paso', () => {
    const rutas = alcance({ ancho: 5, alto: 1, rocas: [{ x: 1, y: 0 }], nivel: 0 }, { x: 0, y: 0 }, 3);
    expect([...rutas.keys()]).toEqual(['0,0']);
  });
});

describe('oro, choques y bombas', () => {
  it('levanta el oro donde cae', () => {
    let e = escenario([{ pos: { x: 0, y: 0 } }, { pos: { x: 8, y: 6 } }], { oro: [{ x: 2, y: 0, v: 3 }] });
    e = jugar(jugar(e, 0, { x: 2, y: 0 }), 1, { x: 8, y: 6 });
    expect(e.jugadores[0]!.oro).toBe(3);
    expect(e.oro).toEqual([]);
  });

  it('al chocar, el más rico suelta oro para los otros', () => {
    let e = escenario([{ pos: { x: 0, y: 0 }, oro: 10 }, { pos: { x: 2, y: 0 }, oro: 2 }]);
    e = jugar(jugar(e, 0, { x: 1, y: 0 }), 1, { x: 1, y: 0 });
    expect(e.jugadores.map((j) => j.oro)).toEqual([10 - REGLAS.robo, 2 + REGLAS.robo]);
    expect(e.resolucion!.choques[0]!.robo).toEqual({ victima: 'j0', cuanto: REGLAS.robo });
  });

  it('la bomba saca la mitad: una parte para el que la tiró, el resto queda tirado', () => {
    let e = escenario([{ pos: { x: 0, y: 0 } }, { pos: { x: 5, y: 3 }, oro: 11 }]);
    e = jugar(e, 0, { x: 0, y: 0 }, { x: 5, y: 4 });
    e = jugar(e, 1, { x: 5, y: 3 });
    expect(e.jugadores[1]!.oro).toBe(5);
    expect(e.jugadores[0]!.oro).toBe(3);
    expect(e.oro.reduce((s, o) => s + o.v, 0)).toBe(3);
    expect(e.resolucion!.golpeados).toEqual([{ jugador: 'j1', cuanto: 6, por: ['j0'], botin: 3 }]);
    const resumen = (i: number) => proyectarJugador(e, jugadorId(`j${i}`), { restanteMs: null })!.resumen!;
    expect(resumen(0).pegue).toEqual({ a: ['J1'], botin: 3 });
    expect(resumen(1).volado).toEqual({ cuanto: 6, por: ['J0'] });
    expect(e.jugadores[0]!.stats.golpes).toBe(1);
  });

  it('volarse solo no deja botín', () => {
    let e = escenario([{ pos: { x: 4, y: 4 }, oro: 10 }, { pos: { x: 0, y: 0 } }]);
    e = jugar(jugar(e, 0, { x: 4, y: 4 }, { x: 4, y: 4 }), 1, { x: 0, y: 0 });
    expect(e.jugadores[0]!.oro).toBe(5);
    expect(e.jugadores[0]!.stats).toMatchObject({ autogoles: 1, golpes: 0, botin: 0 });
    expect(e.oro.reduce((s, o) => s + o.v, 0)).toBe(5);
  });

  it('si se vuelan entre dos, el botín no se vuelve a volar', () => {
    let e = escenario([{ pos: { x: 1, y: 1 }, oro: 8 }, { pos: { x: 7, y: 5 }, oro: 8 }]);
    e = jugar(jugar(e, 0, { x: 1, y: 1 }, { x: 7, y: 5 }), 1, { x: 7, y: 5 }, { x: 1, y: 1 });
    expect(e.jugadores.map((j) => j.oro)).toEqual([6, 6]);
  });

  it('después de tirar hay que esperar un turno', () => {
    let e = escenario([{ pos: { x: 0, y: 0 } }, { pos: { x: 8, y: 6 } }]);
    e = vencer(jugar(jugar(e, 0, { x: 0, y: 0 }, { x: 4, y: 4 }), 1, { x: 8, y: 6 }));
    expect(proyectarJugador(e, jugadorId('j0'), { restanteMs: null })!.yo.conBomba).toEqual([]);
    e = vencer(vencer(e));
    expect(proyectarJugador(e, jugadorId('j0'), { restanteMs: null })!.yo.conBomba.length).toBeGreaterThan(0);
  });

  it('la jugada de otro no viaja en ninguna vista', () => {
    let e = escenario([{ pos: { x: 0, y: 0 } }, { pos: { x: 8, y: 6 } }]);
    e = jugar(e, 0, { x: 1, y: 0 }, { x: 4, y: 4 });
    const ctx = { restanteMs: null };
    expect(JSON.stringify(proyectarTV(e, ctx))).not.toContain('"bomba":');
    expect(proyectarJugador(e, jugadorId('j1'), ctx)!.yo.jugada).toBeNull();
  });
});

describe('la carpa', () => {
  const carpa = { x: 4, y: 3 };

  it('guarda lo que llevás y se muda', () => {
    let e = escenario([{ pos: { x: 4, y: 2 }, oro: 7 }, { pos: { x: 0, y: 0 } }], { carpa });
    e = jugar(jugar(e, 0, carpa), 1, { x: 0, y: 0 });
    expect(e.jugadores[0]).toMatchObject({ oro: 0, guardado: 7 });
    expect(total(e.jugadores[0]!)).toBe(7);
    e = vencer(e);
    expect(e.carpa).not.toBeNull();
    expect(e.carpa).not.toEqual(carpa);
  });

  it('si nadie la usa, se queda', () => {
    const e = vencer(vencer(escenario([{ pos: { x: 0, y: 0 } }, { pos: { x: 8, y: 6 } }], { carpa })));
    expect(e.carpa).toEqual(carpa);
  });

  it('la bomba llega antes que el guardado, y lo guardado no se vuela', () => {
    let e = escenario([{ pos: { x: 4, y: 2 }, oro: 8, guardado: 20 }, { pos: { x: 0, y: 0 } }], { carpa });
    e = jugar(jugar(e, 0, carpa), 1, { x: 0, y: 0 }, carpa);
    expect(e.jugadores[0]).toMatchObject({ oro: 0, guardado: 24 });
  });
});

describe('el agua', () => {
  const ultimo = REGLAS.turnos - REGLAS.turnosAgua;

  it('antes de los últimos turnos no sube', () => {
    const e = vencer(escenario([{ pos: { x: 0, y: 0 }, oro: 8 }, { pos: { x: 8, y: 6 } }], { turno: ultimo }));
    expect(e.nivel).toBe(0);
    expect(e.resolucion!.agua).toBeNull();
  });

  it('al que agarra le saca la mitad y lo devuelve a tierra', () => {
    let e = escenario([{ pos: { x: 0, y: 0 }, oro: 9, guardado: 5 }, { pos: { x: 4, y: 3 }, oro: 4 }], {
      turno: ultimo + 1,
      oro: [{ x: 8, y: 0, v: 3 }],
    });
    e = vencer(e);
    expect(e.nivel).toBe(1);
    expect(e.jugadores[0]).toMatchObject({ oro: 4, guardado: 5, pos: { x: 1, y: 1 } });
    expect(e.jugadores[1]!.oro).toBe(4);
    expect(e.oro).toEqual([]);
  });

  it('en lo inundado no se pisa ni se bombardea', () => {
    const e = escenario([{ pos: { x: 1, y: 1 } }, { pos: { x: 4, y: 3 } }], { turno: ultimo + 2, nivel: 1 });
    const mal = (ir: Pos, bomba: Pos | null) => reducir(e, { t: 'jugar', jugador: jugadorId('j0'), ir, bomba }).ok;
    expect(mal({ x: 0, y: 1 }, null)).toBe(false);
    expect(mal({ x: 1, y: 1 }, { x: 0, y: 0 })).toBe(false);
    expect(mal({ x: 2, y: 1 }, null)).toBe(true);
  });
});

describe('salir', () => {
  it('en el final no cambia nada; a mitad de partida no se puede', () => {
    let e = aplicar(null, { t: 'empezar', semilla: 'salir', jugadores: mesa(2, true) });
    const seFue: Comando = { t: 'se_fue', jugador: jugadorId('j0'), jugadores: mesa(2, true).slice(1) };
    expect(reducir(e, seFue).ok).toBe(false);
    while (e.fase !== 'final') e = vencer(e);
    expect(aplicar(e, seFue)).toEqual(e);
  });
});

describe('partidas enteras de bots', () => {
  it('terminan, con oro, golpes y choques', () => {
    let golpes = 0;
    let choques = 0;
    const ganadores = new Set<number>();
    for (let n = 0; n < 60; n++) {
      const cuantos = 2 + (n % 9);
      let e = aplicar(null, { t: 'empezar', semilla: `p${n}`, jugadores: mesa(cuantos, true) });
      expect(seSalvaDelAgua(e)).toBe(true);
      expect(e.rocas.length).toBeGreaterThan(0);
      for (let k = 0; k < 40 && e.fase !== 'final'; k++) {
        e = vencer(e);
        choques += e.resolucion && e.fase === 'resolver' ? e.resolucion.choques.length : 0;
        const rocas = new Set(e.rocas.map(clave));
        for (const p of [...e.oro, ...(e.carpa ? [e.carpa] : []), ...(e.cofre ? [e.cofre] : [])]) {
          expect(adentro(e, p) && !rocas.has(clave(p))).toBe(true);
        }
        if (e.resolucion && e.fase === 'resolver') {
          const m = momentos(e.resolucion);
          expect(m.fin).toBeGreaterThan(m.contado);
        }
        for (const j of e.jugadores) {
          expect(rocas.has(clave(j.pos))).toBe(false);
          expect(j.oro).toBeGreaterThanOrEqual(0);
          expect(adentro(e, j.pos)).toBe(true);
          expect(casillasAlcanzables(e, j.pos, false).length).toBeGreaterThan(1);
        }
      }
      expect(e.fase).toBe('final');
      expect(Math.max(...e.jugadores.map(total))).toBeGreaterThan(8);
      golpes += e.jugadores.reduce((s, j) => s + j.stats.golpes, 0);
      ganadores.add([...e.jugadores].sort((a, b) => total(b) - total(a))[0]!.id.charCodeAt(1));
    }
    expect(golpes).toBeGreaterThan(60);
    expect(choques).toBeGreaterThan(60);
    expect(ganadores.size).toBeGreaterThan(2);
  });
});
