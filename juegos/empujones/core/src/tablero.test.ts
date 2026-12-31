import { describe, expect, it } from 'vitest';
import { REGLAS, TABLERO, pulsos } from './config.js';
import { elMinijuego, type EstadoPartida, type Jugada, type MinijuegoId, type ObjetoId } from './estado.js';
import { reducir, type Comando, type Participante } from './maquina.js';
import { armar } from './mundo.js';
import { MAPAS_PELOTAZO } from './prestados.js';
import { ranking } from './premios.js';
import { CASILLEROS, alcanza, camino, claseDe, escenaEn, foto, haciaAtras, pasosEntre } from './tablero.js';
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
const empezar = (n: number, bots = 0, semilla = 's') => hacer(null, { t: 'empezar', semilla, jugadores: mesa(n, bots) });

/** La hora de elegir, con cada uno donde se diga. */
function eligiendo(pos: number[], copas: number[], objetos: ObjetoId[][] = []): EstadoPartida {
  let e = empezar(pos.length);
  e.fase = 'tabla';
  e.jugadores.forEach((j, i) => Object.assign(j, { pos: pos[i], pasos: 4, puesto: i + 1, objetos: objetos[i] ?? [], dormido: false }));
  Object.assign(e, { copas: [...copas], bananas: [] });
  e = vencer(e);
  expect(e.fase).toBe('elegir');
  return e;
}
const va = (destino: number, objeto: ObjetoId | null = null, a: number | null = null, para: number | null = null): Jugada => ({ destino, objeto, a, para });
const jugar = (e: EstadoPartida, ...jugadas: Jugada[]) => jugadas.reduce((x, jugada, i) => hacer(x, { t: 'jugada', jugador: `p${i}`, jugada }), e);

describe('el tablero', () => {
  it('se llega de cualquiera a cualquiera, y como mucho en diez', () => {
    for (let a = 0; a < CASILLEROS; a++) {
      for (let b = 0; b < CASILLEROS; b++) {
        expect(pasosEntre(a, b)).toBeLessThanOrEqual(10);
        expect(camino(a, b, [], [])).toHaveLength(pasosEntre(a, b));
      }
    }
    expect(pasosEntre(0, 12)).toBe(4);
  });

  it('entre dos caminos iguales, el que tiene la copa', () => {
    expect(camino(3, 9, [6], [])).toContain(6);
    expect(camino(0, 2, [1], [])).toEqual([1, 2]);
  });

  it('para atrás es alejarse de la copa', () => {
    expect(haciaAtras(3, [6], 3)).toEqual([2, 1, 0]);
    // Desde el punto más lejano tampoco se acerca.
    expect(pasosEntre(haciaAtras(1, [6], 3).at(-1)!, 6)).toBeGreaterThanOrEqual(5);
    for (let i = 0; i < CASILLEROS; i++) if (i !== 6) expect(haciaAtras(i, [6], 3)).toHaveLength(3);
  });
});

describe('una ronda', () => {
  it('pasar por la copa alcanza, y sale otra', () => {
    const e = jugar(eligiendo([0, 12], [2, 17]), va(3), va(11));
    expect(e.fase).toBe('camino');
    expect(e.jugadores.map((j) => j.puntos)).toEqual([1, 0]);
    expect(e.jugadores[0]!.pos).toBe(3);
    expect(e.copas).toHaveLength(2);
    expect(e.copas).not.toContain(2);
  });

  it('si llegan en el mismo paso, es de quien salió mejor', () => {
    const e = jugar(eligiendo([4, 8], [6, 17]), va(6), va(6));
    expect(e.jugadores.map((j) => j.puntos)).toEqual([1, 0]);
  });

  it('el guante manda atrás antes de caminar, y el escudo lo para', () => {
    // Estaba a 2 de la copa: con 3 para atrás y 4 pasos no llega.
    let e = jugar(eligiendo([12, 4], [6, 17], [['guante'], []]), va(13, 'guante', 1), va(6));
    expect(e.jugadores[1]!.puntos).toBe(0);
    expect(pasosEntre(e.jugadores[1]!.pos, 6)).toBe(1);
    expect(e.jugadores[0]!.objetos).toEqual([]);
    e = jugar(eligiendo([12, 4], [6, 17], [['guante'], ['escudo']]), va(13, 'guante', 1), va(6, 'escudo'));
    expect(e.jugadores[1]!.puntos).toBe(1);
  });

  it('el gancho cambia de lugar', () => {
    const e = jugar(eligiendo([12, 4], [6, 17], [['gancho'], []]), va(7, 'gancho', 1), va(5));
    // Sale desde el lugar del otro: por eso llega a la copa.
    expect(e.jugadores.map((j) => j.puntos)).toEqual([1, 0]);
    expect(e.jugadores[0]!.pos).toBe(7);
  });

  it('la banana queda donde estaba y frena al primero', () => {
    const e = jugar(eligiendo([3, 1], [6, 17], [['banana'], []]), va(5, 'banana'), va(5));
    expect(e.jugadores[1]!.pos).toBe(3);
    expect(e.bananas).toEqual([]);
  });

  it('las zapatillas suman pasos, y sin ellas no se llega', () => {
    const e = eligiendo([0, 12], [7, 17], [['zapatillas'], []]);
    expect(reducir(e, { t: 'jugada', jugador: 'p0', jugada: va(7) }).ok).toBe(false);
    expect(jugar(e, va(7, 'zapatillas'), va(11)).jugadores[0]!.puntos).toBe(1);
  });

  it('la caja da un objeto, y el casillero de la maldad pide a quién', () => {
    const e = eligiendo([0, 6], [12, 18]);
    expect(claseDe(2)).toBe('caja');
    expect(reducir(e, { t: 'jugada', jugador: 'p1', jugada: va(26) }).ok).toBe(false);
    const f = jugar(e, va(2), va(26, null, null, 0));
    expect(f.jugadores[0]!.objetos).toHaveLength(1);
    expect(f.jugadores[0]!.maldad).not.toBeNull();
  });

  it('no se usa lo que no se tiene, ni contra uno mismo, ni se elige dos veces', () => {
    const e = eligiendo([0, 6], [12, 18], [['guante'], []]);
    expect(reducir(e, { t: 'jugada', jugador: 'p0', jugada: va(1, 'gancho', 1) }).ok).toBe(false);
    expect(reducir(e, { t: 'jugada', jugador: 'p0', jugada: va(1, 'guante', 0) }).ok).toBe(false);
    expect(reducir(e, { t: 'jugada', jugador: 'p0', jugada: va(0) }).ok).toBe(false);
    const f = hacer(e, { t: 'jugada', jugador: 'p0', jugada: va(1) });
    expect(f.fase).toBe('elegir');
    expect(reducir(f, { t: 'jugada', jugador: 'p0', jugada: va(2) }).ok).toBe(false);
  });

  it('si nadie elige, caminan solos a la copa', () => {
    const e = vencer(eligiendo([4, 12], [6, 17]));
    expect(e.fase).toBe('camino');
    expect(e.jugadores[0]!.puntos).toBe(1);
  });

  it('el que abandona no traba a los demás', () => {
    let e = hacer(eligiendo([0, 12], [6, 17]), { t: 'jugada', jugador: 'p0', jugada: va(1) });
    e = hacer(e, { t: 'abandona', jugador: 'p1' });
    expect(e.fase).toBe('camino');
  });
});

describe('la partida con tablero', () => {
  it.each([2, 4, 7, 10])('con %i pasa por los seis minijuegos y siempre gana alguien', (n) => {
    for (const semilla of ['a', 'b']) {
      let e = empezar(0, n, semilla);
      const vistos: string[] = [];
      while (e.fase !== 'final') {
        const { fase } = e;
        e = vencer(e);
        if (e.fase === 'fin' && fase !== 'fin' && e.desempate === null) vistos.push(elMinijuego(e));
        if (e.fase === 'camino') {
          const p = e.pelicula!;
          // Lo que muestra la tele al final es exactamente lo que quedó.
          const ultima = escenaEn(p, p.dura).foto;
          expect(ultima).toEqual(foto(e));
          expect(p.dura).toBeLessThan(26_000);
          expect(proyectarTV(e, { restanteMs: p.dura }).mesa).not.toBeNull();
        }
        if (e.fase === 'elegir') for (const j of e.jugadores) expect(alcanza(j.pos, 99)).toHaveLength(CASILLEROS - 1);
        expect(e.tick).toBeLessThan(60 * 60 * 8);
        for (const j of e.jugadores) {
          expect(Number.isFinite(j.x + j.y + j.vx + j.vy)).toBe(true);
          expect(j.objetos.length).toBeLessThanOrEqual(TABLERO.mochila);
        }
      }
      expect(new Set(vistos).size).toBe(TABLERO.rondas);
      const max = Math.max(...e.jugadores.map((j) => j.puntos));
      expect(e.campeones.length).toBeGreaterThan(0);
      for (const i of e.campeones) expect(e.jugadores[i]!.puntos).toBe(max);
      expect(ranking(e).filter((p) => p.puesto === 1)).toHaveLength(e.campeones.length);
      expect(proyectarJugador(e, 'b0', { restanteMs: null })!.final).not.toBeNull();
    }
  });

  it('el empate se define entre los que empataron', () => {
    let e = eligiendo([0, 6, 12], [3, 9]);
    e.ronda = TABLERO.rondas - 1;
    e.jugadores.forEach((j, i) => (j.puntos = [5, 5, 1][i]!));
    e = jugar(e, va(23), va(26, null, null, 0), va(13));
    e = vencer(e);
    expect(e.fase).toBe('desempate');
    e = vencer(vencer(e));
    expect(e.fase).toBe('jugando');
    expect(e.jugadores.map((j) => j.en)).toEqual(['pista', 'pista', 'paloma']);
    Object.assign(e.jugadores[1]!, { x: -3, y: 0 });
    e = vencer(e);
    expect(e.campeones).toEqual([0]);
    e = vencer(e);
    expect(e.fase).toBe('final');
    expect(ranking(e).map((p) => p.puesto)).toEqual([1, 2, 3]);
  });
});

/** Un minijuego andando, con cada uno donde se diga. */
function enMinijuego(m: MinijuegoId, lugares: [number, number][]): EstadoPartida {
  let e = empezar(lugares.length);
  e.orden[0] = m;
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
const boton = (e: EstadoPartida, jugador = 'p0') => hacer(e, { t: 'empujar', jugador });

describe('los que salen de otros juegos', () => {
  it('en los mapas de Rebote no queda ningún rincón encerrado', () => {
    for (const mapa of MAPAS_PELOTAZO) {
      const libres = [...mapa].flatMap((c, i) => (c === '#' ? [] : [i]));
      const vistos = new Set([libres[0]!]);
      for (const i of vistos) for (const d of [1, -1, 26, -26]) if (mapa[i + d] !== undefined && mapa[i + d] !== '#') vistos.add(i + d);
      expect(vistos.size).toBe(libres.length);
    }
  });

  it('el pelotazo suma y empuja, y de rebote vale dos', () => {
    let e = enMinijuego('pelotazo', [[8, 6.75], [11, 6.75]]);
    e.mapa = MAPAS_PELOTAZO[0]!.replaceAll('+', '.').replace(/#/g, (c, i: number) => (i < 26 || i % 26 === 0 || i % 26 === 25 ? c : '.'));
    e = pasar(boton(e), 0.6);
    expect(e.jugadores[0]!.guardados).toBe(REGLAS.pelotazo.vale.directo);
    expect(e.jugadores[1]!.x).toBeGreaterThan(11.5);
    Object.assign(e.jugadores[1]!, { x: 20.5, y: 2, inmune: 0, vx: 0, vy: 0 });
    e.pelotas = [{ id: 999, de: 0, x: 22.5, y: 2, vx: 9, vy: 0, rebotes: 0, edad: 0 }];
    e = pasar(e, 0.6);
    expect(e.jugadores[0]!.guardados).toBe(3);
  });

  it('al bondi entran los primeros, y el que sobra se queda', () => {
    let e = pasar(enMinijuego('bondi', [[2, 2], [2, 3], [2, 4]]), 0.9);
    expect(e.bondis).toHaveLength(1);
    expect(e.bondis[0]!.entran).toBe(2);
    const { x0, y0, x1 } = e.bondis[0]!.rect;
    Object.assign(e.jugadores[2]!, { x: x0 + 0.6, y: y0 + 1 });
    e = pasar(e, 0.1);
    Object.assign(e.jugadores[0]!, { x: x1 - 0.6, y: y0 + 1 });
    e = pasar(e, 0.1);
    Object.assign(e.jugadores[1]!, { x: x0 + 1.9, y: y0 + 1 });
    e = pasar(e, REGLAS.bondi.espera);
    expect(e.jugadores.map((j) => j.guardados)).toEqual([1, 0, 1]);
  });

  it('el carpincho cuenta el tiempo y de un empujón se escapa', () => {
    let e = enMinijuego('carpincho', [[8, 6], [12.4, 6]]);
    Object.assign(e.carpinchos[0]!, { x: 12.4, y: 6 });
    e = pasar(e, 1.2);
    expect(e.carpinchos[0]!.quien).toBe(1);
    expect(e.jugadores[1]!.guardados).toBe(1);
    Object.assign(e.jugadores[0]!, { x: e.jugadores[1]!.x - 1.6, y: e.jugadores[1]!.y, a: 0 });
    e = pasar(boton(e), 0.2);
    expect(e.carpinchos[0]!.quien).toBeNull();
  });
});
