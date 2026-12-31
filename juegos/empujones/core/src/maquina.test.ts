import { describe, expect, it } from 'vitest';
import { REGLAS, pulsos } from './config.js';
import { leerEntrante } from './esquema.js';
import { elMinijuego, jugando, type EstadoPartida, type MinijuegoId } from './estado.js';
import { reducir, type Comando, type Participante } from './maquina.js';
import { armar } from './mundo.js';
import { ranking } from './premios.js';
import { proyectarJugador, proyectarTV } from './vistas.js';

const mesa = (personas: number, bots = 0): Participante[] => [
  ...Array.from({ length: personas }, (_, i) => ({ id: `p${i}`, nombre: `P${i}`, bot: false })),
  ...Array.from({ length: bots }, (_, i) => ({ id: `b${i}`, nombre: `B${i}`, bot: true })),
];
const hacer = (e: EstadoPartida | null, c: Comando): EstadoPartida => {
  const r = reducir(e, c);
  if (!r.ok) throw new Error(`rechazado: ${r.motivo}`);
  return r.estado;
};
const vencer = (e: EstadoPartida) => hacer(e, { t: 'vencio_fase' });
const empezar = (jugadores: Participante[], semilla = 's') => hacer(null, { t: 'empezar', semilla, jugadores, modo: 'corta' });
const hasta = (e: EstadoPartida, sirve: (e: EstadoPartida) => boolean, tope = 40_000) => {
  for (let i = 0; i < tope && !sirve(e); i++) e = vencer(e);
  expect(sirve(e)).toBe(true);
  return e;
};

/** Un minijuego andando, con cada persona donde se diga y sin que nadie se duerma. */
function jugar(m: MinijuegoId, lugares: [number, number][]): EstadoPartida {
  let e = empezar(mesa(lugares.length));
  e.orden = [m, 'papa', 'sumo'];
  e.fase = 'listos';
  armar(e);
  e = vencer(e);
  e.jugadores.forEach((j, i) => Object.assign(j, { x: lugares[i]![0], y: lugares[i]![1], a: 0 }));
  return e;
}
const pasar = (e: EstadoPartida, segundos: number) => {
  for (let i = 0; i < pulsos(segundos) && e.fase === 'jugando'; i++) {
    for (const j of e.jugadores) j.mando.ultimo = e.tick;
    e = vencer(e);
  }
  return e;
};
const empujar = (e: EstadoPartida, jugador = 'p0') => hacer(e, { t: 'empujar', jugador });

describe('el empujón', () => {
  it('manda lejos al que toca y frena al que empuja', () => {
    let e = pasar(jugar('sumo', [[11, 6], [12.6, 6]]), 0);
    e = pasar(empujar(e), 0.8);
    expect(e.jugadores[1]!.x).toBeGreaterThan(15);
    expect(e.jugadores[0]!.x).toBeLessThan(13.2);
    expect(e.jugadores[1]!.y).toBeCloseTo(6, 1);
  });

  it('de frente vuelan los dos', () => {
    let e = jugar('sumo', [[11, 6], [12.6, 6]]);
    e.jugadores[1]!.a = Math.PI;
    e = pasar(empujar(empujar(e), 'p1'), 0.6);
    expect(e.jugadores[0]!.x).toBeLessThan(10.5);
    expect(e.jugadores[1]!.x).toBeGreaterThan(13);
  });

  it('no se puede repetir hasta que se recarga', () => {
    let e = pasar(empujar(jugar('papa', [[8, 6], [16, 9]])), 0.4);
    const { x } = e.jugadores[0]!;
    e = pasar(empujar(e), 0.6);
    expect(e.jugadores[0]!.x - x).toBeLessThan(1);
    e = pasar(empujar(pasar(e, 0.5)), 0.4);
    expect(e.jugadores[0]!.x - x).toBeGreaterThan(1.5);
  });

  it('nadie atraviesa la pared', () => {
    let e = jugar('papa', [[17.5, 6], [18.3, 6]]);
    e = pasar(empujar(e), 1);
    expect(e.jugadores[1]!.x).toBeLessThanOrEqual(e.suelo.x1);
  });
});

describe('sumo', () => {
  it('el que se cae pierde, y se sabe quién lo tiró', () => {
    let e = jugar('sumo', [[16.4, 6], [17.4, 6], [9, 6]]);
    e = pasar(empujar(e), 0.9);
    expect(e.caidos).toEqual([[1]]);
    expect(e.jugadores[0]!.stats.tirados).toBe(1);
    expect(e.jugadores[1]!.aviso?.texto).toContain('P0');
    e = pasar(e, 1.5);
    expect(e.jugadores[1]!.en).toBe('paloma');
  });

  it('se achica hasta que casi no queda lugar', () => {
    const e = pasar(jugar('sumo', [[11.7, 6.2], [12.5, 6.2]]), 44);
    const { x0, x1, y0, y1 } = e.suelo;
    expect(x1 - x0).toBeLessThan(5);
    expect(y1 - y0).toBeLessThan(5);
  });

  it('si nadie cae, empatan y cobran lo mismo', () => {
    let e = jugar('sumo', [[11.7, 6.2], [12.5, 6.2]]);
    e.lados = [];
    e = pasar(e, REGLAS.sumo.tope + 1);
    expect(e.fase).toBe('fin');
    expect(e.jugadores.map((j) => j.enRonda)).toEqual([10, 10]);
  });
});

describe('la papa', () => {
  const conPapa = () => {
    let e = jugar('papa', [[11, 6], [12.6, 6], [6, 6]]);
    e = pasar(e, 0.7);
    e.papas = [{ id: 99, quien: 0, veda: null }];
    return e;
  };

  it('se pasa de un empujón y no se devuelve en el acto', () => {
    let e = pasar(empujar(conPapa()), 0.5);
    expect(e.papas[0]!.quien).toBe(1);
    Object.assign(e.jugadores[1]!, { x: 12, y: 6, a: Math.PI, vx: 0, vy: 0, aturdido: 0 });
    Object.assign(e.jugadores[0]!, { x: 11, y: 6 });
    e = pasar(empujar(e, 'p1'), 0.2);
    expect(e.papas[0]!.quien).toBe(1);
  });

  it('al que explota se le termina, y al rato sale otra', () => {
    let e = conPapa();
    e.mecha = 5;
    e = pasar(e, 0.2);
    expect(e.caidos).toEqual([[0]]);
    e = pasar(e, 2);
    expect(e.papas).toHaveLength(1);
    e.mecha = 5;
    e = pasar(e, 1);
    expect(e.fase).toBe('fin');
    expect(e.jugadores.map((j) => j.puesto).sort()).toEqual([1, 2, 3]);
  });
});

describe('el manotazo', () => {
  it('lo del plato queda a salvo y lo de encima se cae', () => {
    let e = jugar('manotazo', [[7, 6], [8.6, 6]]);
    e.chorizos = [];
    e.jugadores[1]!.carga = [1, 1];
    e.jugadores[1]!.guardados = 4;
    e = pasar(empujar(e), 0.2);
    expect(e.jugadores[1]!.carga).toEqual([]);
    expect(e.jugadores[1]!.guardados).toBe(4);
    expect(e.chorizos.length).toBeGreaterThanOrEqual(2);
  });

  it('pisar el plato propio guarda', () => {
    let e = jugar('manotazo', [[7, 6], [17, 6]]);
    e.jugadores[0]!.carga = [1, 5];
    Object.assign(e.jugadores[0]!, e.platos[0]);
    e = pasar(e, 0.1);
    expect(e.jugadores[0]!.guardados).toBe(6);
  });

  it('gana el que más tiene, y los que empatan comparten el puesto', () => {
    let e = jugar('manotazo', [[7, 3], [17, 3], [7, 10]]);
    e.jugadores.forEach((j, i) => (j.guardados = [3, 8, 3][i]!));
    e.quedan = 1;
    e = pasar(e, 0.1);
    expect(e.jugadores.map((j) => [j.puesto, j.puntos])).toEqual([[2, 7], [1, 10], [2, 7]]);
  });
});

describe('los celulares que callan', () => {
  it('salen del minijuego y vuelven en el siguiente', () => {
    let e = jugar('sumo', [[11, 5], [13, 5], [12, 7]]);
    for (let i = 0; i < pulsos(REGLAS.dormirse) + 2; i++) {
      e.jugadores.forEach((j, k) => k > 0 && (j.mando.ultimo = e.tick));
      e = vencer(e);
    }
    expect(e.jugadores[0]!.en).toBe('fuera');
    expect(e.caidos).toEqual([[0]]);
    e = hacer(e, { t: 'palanca', jugador: 'p0', x: 0, y: 0 });
    e = pasar(e, 0.1);
    expect(e.jugadores[0]!.en).toBe('paloma');
  });

  it('con todos mudos la partida igual termina', () => {
    expect(hasta(empezar(mesa(3)), (e) => e.fase === 'final').fase).toBe('final');
  });
});

describe('las maldades', () => {
  const enTabla = (puntos: number[]) => {
    const e = hasta(empezar(mesa(puntos.length)), (x) => x.fase === 'tabla');
    e.jugadores.forEach((j, i) => Object.assign(j, { puntos: puntos[i], dormido: false }));
    return vencer(e);
  };

  it('el último elige una de tres para el primero, y dura un solo minijuego', () => {
    let e = enTabla([10, 5, 2]);
    expect(e.maldad).toMatchObject({ de: 2, para: 0, elegida: null });
    expect(e.maldad!.opciones).toHaveLength(3);
    const cual = e.maldad!.opciones[1]!;
    expect(reducir(e, { t: 'maldad', jugador: 'p1', cual }).ok).toBe(false);
    e = hacer(e, { t: 'maldad', jugador: 'p2', cual });
    expect(e.jugadores[0]!.maldad).toBe(cual);
    e = hasta(e, (x) => x.fase === 'fin');
    expect(e.jugadores[0]!.maldad).toBeNull();
  });

  it('si no elige sale una, y si están empatados no hay', () => {
    expect(vencer(enTabla([10, 5, 2])).maldad!.elegida).not.toBeNull();
    expect(enTabla([5, 5, 5]).fase).toBe('practica');
  });

  it('pegame paga una vez', () => {
    let e = jugar('papa', [[11, 6], [12.6, 6]]);
    e.jugadores[1]!.maldad = 'pegame';
    e = pasar(empujar(e), 0.3);
    expect(e.jugadores[0]!.puntos).toBe(REGLAS.maldades.pegame);
    expect(e.jugadores[1]!.maldad).toBeNull();
  });

  it('al revés da vuelta la palanca solo un rato', () => {
    let e = jugar('papa', [[12, 6], [6, 3]]);
    e.jugadores[0]!.maldad = 'al_reves';
    e = hacer(e, { t: 'palanca', jugador: 'p0', x: 100, y: 0 });
    e = pasar(e, 0.4);
    expect(e.jugadores[0]!.x).toBeLessThan(11);
    e.van = pulsos(REGLAS.maldades.alReves);
    const { x } = e.jugadores[0]!;
    expect(pasar(e, 0.6).jugadores[0]!.x).toBeGreaterThan(x);
  });
});

describe('la partida entera', () => {
  it.each([2, 3, 4, 7, 10])('corta: con %i llega al final con tres minijuegos distintos', (n) => {
    for (const semilla of ['a', 'b', 'c']) {
      let e = empezar(mesa(0, n), semilla);
      const vistos: string[] = [];
      while (e.fase !== 'final') {
        const { fase, tick } = e;
        e = vencer(e);
        if (e.fase === 'fin' && fase !== 'fin') vistos.push(elMinijuego(e));
        expect(tick).toBeLessThan(60 * 60 * 5);
        for (const j of e.jugadores) expect(Number.isFinite(j.x + j.y + j.vx + j.vy)).toBe(true);
      }
      expect(new Set(vistos).size).toBe(3);
      expect(ranking(e)[0]!.puesto).toBe(1);
      expect(e.jugadores.every((j) => j.puntos > 0)).toBe(true);
    }
  });

  it('la práctica no cuenta', () => {
    const e = hasta(empezar(mesa(0, 4)), (x) => x.fase === 'listos');
    expect(e.jugadores.every((j) => jugando(j) && j.guardados === 0 && j.stats.empujones === 0)).toBe(true);
    expect(e.caidos).toEqual([]);
  });

  it('el que abandona sigue como bot, y la revancha espera a los que quedan', () => {
    let e = hacer(hasta(empezar(mesa(2, 2)), (x) => x.fase === 'jugando'), { t: 'abandona', jugador: 'p0' });
    e = hasta(e, (x) => x.fase === 'final');
    e = hacer(e, { t: 'revancha', jugador: 'p1', jugadores: mesa(2, 2).slice(1) });
    expect(e.fase).toBe('practica');
    expect(e.jugadores).toHaveLength(3);
    expect(e.jugadores.every((j) => j.puntos === 0)).toBe(true);
  });
});

describe('las vistas', () => {
  it('un pulso común viaja liviano y sin mesa', () => {
    let e = empezar(mesa(0, 10));
    e.orden = ['manotazo', 'papa', 'sumo'];
    armar(e);
    e = hasta(e, (x) => x.fase === 'jugando');
    let sin = 0;
    for (let i = 0; i < 120; i++) {
      e = vencer(e);
      const v = proyectarTV(e, { restanteMs: null });
      if (v.mesa !== null) continue;
      sin++;
      expect(JSON.stringify(v).length).toBeLessThan(1100);
    }
    expect(sin).toBeGreaterThan(60);
    expect(proyectarJugador(e, 'nadie', { restanteMs: null })).toBeNull();
  });

  it('solo se entienden los mensajes del juego', () => {
    expect(leerEntrante('{"t":"empujar"}').ok).toBe(true);
    expect(leerEntrante('{"t":"maldad","cual":"jabon"}').ok).toBe(true);
    expect(leerEntrante('{"t":"maldad","cual":"rayo"}').ok).toBe(false);
    expect(leerEntrante('{"t":"palanca","x":300,"y":0}').ok).toBe(false);
    expect(leerEntrante('{"t":"modo","modo":"corta"}').ok).toBe(true);
    expect(leerEntrante('{"t":"jugada","jugada":{"destino":3,"objeto":"guante","a":1,"para":null}}').ok).toBe(true);
    expect(leerEntrante('{"t":"jugada","jugada":{"destino":29,"objeto":null,"a":null,"para":null}}').ok).toBe(false);
  });
});
