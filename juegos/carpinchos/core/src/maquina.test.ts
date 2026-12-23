import { describe, expect, it } from 'vitest';
import {
  META,
  REGLAS,
  TIEMPOS,
  TODOS,
  casillasLibres,
  cuadros,
  definida,
  fichasDe,
  lugares,
  mover,
  orden,
  pagaPor,
  pistaVacia,
  probabilidades,
  proyectarJugador,
  proyectarTV,
  reducir,
  terminada,
  type Comando,
  type EstadoPartida,
  type Participante,
  type Pista,
  type Trampa,
} from './index.js';

const gente = (n: number, bots = 0): Participante[] =>
  Array.from({ length: n + bots }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: i >= n }));

const correr = (e: EstadoPartida | null, c: Comando): EstadoPartida => {
  const r = reducir(e, c);
  if (!r.ok) throw new Error(`${c.t}: ${r.motivo}`);
  return r.estado;
};

const empezar = (n: number, bots = 0, semilla = 'prueba') =>
  correr(null, { t: 'empezar', semilla, jugadores: gente(n, bots) });

/** Deja vencer los relojes hasta que se cumpla algo. */
const hasta = (e: EstadoPartida, listo: (e: EstadoPartida) => boolean) => {
  for (let i = 0; i < 500 && !listo(e); i++) e = correr(e, { t: 'vencio_fase' });
  expect(listo(e)).toBe(true);
  return e;
};

/** Se está apostando de verdad: más de uno puede ganar la vuelta. */
const abierta = (e: EstadoPartida) => e.fase === 'apostar' && !definida(e.pagos);

const pistaCon = (pilas: Record<number, number[]>): Pista => {
  const p = pistaVacia();
  for (const [casilla, pila] of Object.entries(pilas)) p[Number(casilla)] = pila;
  return p;
};

describe('la pista', () => {
  it('el que avanza se lleva a los de arriba y cae encima de los que están', () => {
    const p = pistaCon({ 3: [0, 1, 2], 5: [3], 6: [4] });
    const { pista, movida } = mover(p, 1, 2, []);
    expect(pista[3]).toEqual([0]);
    expect(pista[5]).toEqual([3, 1, 2]);
    expect(movida.grupo).toEqual([1, 2]);
    expect(orden(pista)).toEqual([4, 2, 1, 3, 0]);
    // La que entró queda como estaba.
    expect(p[3]).toEqual([0, 1, 2]);
  });

  it('el pasto adelanta una y el barro atrasa una, debajo de los que estaban', () => {
    const p = pistaCon({ 3: [0], 4: [1, 2], 9: [3, 4] });
    const pasto: Trampa = { casilla: 5, tipo: 'pasto', de: 'a' };
    const barro: Trampa = { casilla: 5, tipo: 'barro', de: 'a' };
    expect(mover(p, 0, 2, [pasto]).pista[6]).toEqual([0]);
    const { pista, movida } = mover(p, 0, 2, [barro]);
    expect(pista[4]).toEqual([0, 1, 2]);
    expect(movida.abajo).toBe(true);
  });

  it('cruzar la meta termina la carrera y gana el de más arriba', () => {
    const p = pistaCon({ [REGLAS.casillas]: [0, 1], 2: [2, 3, 4] });
    const { pista } = mover(p, 0, 3, []);
    expect(terminada(pista)).toBe(true);
    expect(pista[META]).toEqual([0, 1]);
    expect(orden(pista)[0]).toBe(1);
  });

  it('el último cuadro de la animación es la pista como quedó', () => {
    const casos: [Pista, number, number, Trampa[]][] = [
      [pistaCon({ 3: [0, 1, 2], 5: [3], 6: [4] }), 1, 3, []],
      [pistaCon({ 3: [0], 4: [1, 2], 9: [3, 4] }), 0, 2, [{ casilla: 5, tipo: 'barro', de: 'a' }]],
      [pistaCon({ 3: [0, 1], 4: [2], 9: [3, 4] }), 0, 3, [{ casilla: 6, tipo: 'pasto', de: 'a' }]],
      [pistaCon({ 15: [0, 1], 4: [2], 9: [3, 4] }), 0, 3, []],
    ];
    for (const [antes, c, dado, trampas] of casos) {
      const { pista, movida } = mover(antes, c, dado, trampas);
      expect(cuadros(antes, movida).at(-1)).toEqual(lugares(pista));
    }
  });

  it('no deja tirar trampas pegadas, ocupadas ni atrás de todos', () => {
    const p = pistaCon({ 4: [0], 6: [1, 2], 9: [3, 4] });
    const libres = casillasLibres(p, [{ casilla: 12, tipo: 'barro', de: 'a' }]);
    expect(libres).toEqual([5, 7, 8, 10, 14, 15, 16]);
  });
});

describe('lo que paga cada uno', () => {
  it('las probabilidades suman uno y coinciden con tirar los dados miles de veces', () => {
    const p = pistaCon({ 2: [0, 1], 3: [2], 5: [3, 4] });
    const prob = probabilidades(p, TODOS, []);
    expect(prob.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);

    let azar = 7;
    const dado = (n: number) => (azar = (azar * 48271) % 2147483647) % n;
    const cuenta = TODOS.map(() => 0);
    const N = 6000;
    for (let k = 0; k < N; k++) {
      let pista = p;
      const bolsa = [...TODOS];
      while (bolsa.length > 0 && !terminada(pista)) {
        const [c] = bolsa.splice(dado(bolsa.length), 1);
        pista = mover(pista, c!, 1 + dado(3), []).pista;
      }
      cuenta[orden(pista)[0]!]! += 1;
    }
    cuenta.forEach((n, c) => expect(Math.abs(n / N - prob[c]!)).toBeLessThan(0.03));
  });

  it('el favorito paga poco, el que viene atrás paga mucho, y nada si ya no puede', () => {
    expect(pagaPor(1)).toBe(REGLAS.base);
    expect(pagaPor(0.5)).toBe(4);
    expect(pagaPor(0.01)).toBe(REGLAS.pagaMax);
    expect(pagaPor(0)).toBe(0);
  });
});

describe('la partida', () => {
  it('todos eligen favorito y recién ahí largan', () => {
    let e = hasta(empezar(2), (x) => x.fase === 'favorito');
    e = correr(e, { t: 'favorito', jugador: 'j0', carpincho: 2 });
    expect(e.fase).toBe('favorito');
    // Nadie ve lo que eligió el otro.
    expect(proyectarTV(e, { restanteMs: null }).jugadores[0]!.favorito).toBeNull();
    expect(proyectarJugador(e, 'j1', { restanteMs: null })!.jugadores[0]!.favorito).toBeNull();
    expect(proyectarJugador(e, 'j0', { restanteMs: null })!.jugadores[0]!.favorito).toBe(2);
    e = correr(e, { t: 'favorito', jugador: 'j1', carpincho: 4 });
    expect(e.fase).toBe('largada');
    expect(e.movidas).toHaveLength(5);
    expect(e.pista[0]).toEqual([]);
  });

  it('las apuestas se cierran cuando decidieron todos, al pago de esa ventana', () => {
    let e = hasta(empezar(2), (x) => x.fase === 'apostar');
    const pagos = e.pagos;
    const c = orden(e.pista)[0]!;
    e = correr(e, { t: 'apostar', jugador: 'j0', carpincho: c });
    expect(e.fase).toBe('apostar');
    expect(proyectarTV(e, { restanteMs: null }).jugadores[0]!.fichas).toEqual([]);
    e = correr(e, { t: 'apostar', jugador: 'j1', carpincho: null });
    expect(e.fase).toBe('mover');
    expect(e.jugadores[0]!.fichas).toEqual([{ carpincho: c, paga: pagos[c] }]);
    expect(e.jugadores[1]!.fichas).toEqual([]);
    expect(e.bolsa).toHaveLength(4);
  });

  it('con las fichas gastadas ya no se apuesta ni se lo espera', () => {
    let e = hasta(empezar(1, 3), (x) => x.fase === 'apostar');
    for (let k = 0; k < REGLAS.fichas; k++) {
      const c = e.pagos.findIndex((p) => p > 0);
      e = correr(e, { t: 'apostar', jugador: 'j0', carpincho: c });
      e = hasta(e, (x) => x.fase === 'apostar');
    }
    expect(fichasDe(e.jugadores[0]!)).toBe(0);
    expect(reducir(e, { t: 'apostar', jugador: 'j0', carpincho: 0 }).ok).toBe(false);
  });

  it('al que deja el celu no se lo espera más, hasta que toca algo', () => {
    const paso = (e: EstadoPartida) => correr(e, { t: 'apostar', jugador: 'j0', carpincho: null });
    let e = hasta(empezar(2), abierta);
    for (let i = 0; i < REGLAS.dormidoTras; i++) {
      expect(paso(e).fase).toBe('apostar');
      e = hasta(correr(paso(e), { t: 'vencio_fase' }), abierta);
    }
    expect(proyectarTV(e, { restanteMs: null }).jugadores[1]!.dormido).toBe(true);
    expect(paso(e).fase).toBe('mover');
    const volvio = correr(e, { t: 'alentar', jugador: 'j1' });
    expect(paso(volvio).fase).toBe('apostar');
  });

  it('si nadie toca el celu, la carrera no se apura', () => {
    let e = hasta(empezar(1, 3), (x) => x.jugadores[0]!.dormido >= REGLAS.dormidoTras);
    for (;;) {
      const r = reducir(e, { t: 'vencio_fase' });
      if (!r.ok) throw new Error(r.motivo);
      e = r.estado;
      // La primera de cada vuelta dura más: se mira una de las otras.
      if (!abierta(e) || e.bolsa.length === TODOS.length) continue;
      expect(r.efectos).toEqual([{ t: 'agendar', enMs: TIEMPOS.apuesta }, { t: 'publicar' }]);
      break;
    }
  });

  it('si uno solo puede ganar la vuelta no se apuesta: corren los que faltan', () => {
    let vistas = 0;
    for (let s = 0; s < 10; s++) {
      let e = empezar(2, 0, `definida${s}`);
      while (e.fase !== 'final') {
        const r = reducir(e, { t: 'vencio_fase' });
        if (!r.ok) throw new Error(r.motivo);
        e = r.estado;
        if (e.fase !== 'apostar') continue;
        const cerrada = e.pagos.filter((p) => p > 0).length <= 1;
        expect(proyectarTV(e, { restanteMs: null }).abierta).toBe(!cerrada);
        if (!cerrada) continue;
        vistas += 1;
        expect(r.efectos).toContainEqual({ t: 'agendar', enMs: TIEMPOS.definida });
        const unico = e.pagos.findIndex((p) => p > 0);
        expect(reducir(e, { t: 'apostar', jugador: 'j0', carpincho: unico }).ok).toBe(false);
        // No haber podido elegir no cuenta como haber dejado el celu.
        expect(correr(e, { t: 'vencio_fase' }).jugadores.map((j) => j.dormido)).toEqual(e.jugadores.map((j) => j.dormido));
      }
    }
    expect(vistas).toBeGreaterThan(0);
  });

  it('una trampa por vuelta, y cobra el que la puso cuando la pisan', () => {
    let e = hasta(empezar(2), (x) => x.fase === 'apostar');
    const libre = casillasLibres(e.pista, [])[0]!;
    e = correr(e, { t: 'trampa', jugador: 'j0', casilla: libre, tipo: 'barro' });
    expect(reducir(e, { t: 'trampa', jugador: 'j0', casilla: libre + 3, tipo: 'barro' }).ok).toBe(false);
    expect(proyectarJugador(e, 'j0', { restanteMs: null })!.yo.casillas).toEqual([]);

    let pisadas = 0;
    for (let k = 0; k < 40 && pisadas === 0; k++) {
      let x = hasta(empezar(2, 0, `trampa${k}`), (y) => y.fase === 'apostar');
      const casilla = casillasLibres(x.pista, [])[0]!;
      x = correr(x, { t: 'trampa', jugador: 'j0', casilla, tipo: 'pasto' });
      x = hasta(x, (y) => y.fase === 'cobrar' || y.movidas[0]?.trampa != null);
      if (x.movidas[0]?.trampa) {
        pisadas += 1;
        expect(x.jugadores[0]!.monedas).toBe(REGLAS.peaje);
      }
    }
    expect(pisadas).toBe(1);
  });

  it('cobran las fichas del que termina adelante y los hinchas del que gana', () => {
    let e = hasta(empezar(3), (x) => x.fase === 'favorito');
    for (const [j, c] of [['j0', 0], ['j1', 1], ['j2', 2]] as const) e = correr(e, { t: 'favorito', jugador: j, carpincho: c });
    while (e.fase !== 'final') {
      const antes = e;
      if (abierta(e) && fichasDe(e.jugadores[0]!) > 0) e = correr(e, { t: 'apostar', jugador: 'j0', carpincho: e.pagos.findIndex((p) => p > 0) });
      e = correr(e, { t: 'vencio_fase' });
      if (e.fase !== 'cobrar') continue;
      const [primero, segundo] = orden(e.pista);
      for (const [i, j] of e.jugadores.entries()) {
        const fichas = j.fichas.filter((f) => f.carpincho === primero).reduce((a, f) => a + f.paga, 0);
        const hincha = !terminada(e.pista) ? 0 : i === primero ? REGLAS.favoritoPrimero : i === segundo ? REGLAS.favoritoSegundo : 0;
        expect(j.cobro).toEqual({ fichas, favorito: hincha });
        expect(j.monedas).toBe(antes.jugadores[i]!.monedas + fichas + hincha);
      }
    }
    expect(terminada(e.pista)).toBe(true);
  });

  it('siempre termina, con cualquier cantidad de gente, y nunca lanza', () => {
    for (let n = 1; n <= 10; n++) {
      for (let s = 0; s < 3; s++) {
        let e = empezar(n, Math.max(0, 4 - n), `mesa${n}-${s}`);
        let azar = n * 31 + s + 1;
        const tirar = (m: number) => (azar = (azar * 48271) % 2147483647) % m;
        let guarda = 0;
        while (e.fase !== 'final') {
          expect(guarda++).toBeLessThan(900);
          const quien = `j${tirar(n)}`;
          const intento = reducir(
            e,
            tirar(4) === 0
              ? { t: 'trampa', jugador: quien, casilla: tirar(18), tipo: tirar(2) ? 'barro' : 'pasto' }
              : tirar(3) === 0
                ? { t: 'favorito', jugador: quien, carpincho: tirar(6) }
                : { t: 'apostar', jugador: quien, carpincho: tirar(4) === 0 ? null : tirar(6) },
          );
          if (intento.ok) e = intento.estado;
          if (tirar(3) === 0) e = correr(e, { t: 'vencio_fase' });
          expect(e.pista.flat().sort()).toEqual([0, 1, 2, 3, 4]);
          for (const j of e.jugadores) expect(j.fichas.length).toBeLessThanOrEqual(REGLAS.fichas);
        }
        expect(e.vuelta).toBeLessThan(16);
      }
    }
  });
});

describe('la revancha', () => {
  const final = (n: number, bots = 0) => hasta(empezar(n, bots), (x) => x.fase === 'final');

  it('arranca cuando votan todos y va derecho a elegir favorito', () => {
    let e = final(2);
    e = correr(e, { t: 'revancha', jugador: 'j0', jugadores: gente(2) });
    expect(e.fase).toBe('final');
    e = correr(e, { t: 'revancha', jugador: 'j1', jugadores: gente(2) });
    expect(e.fase).toBe('favorito');
    expect(e.jugadores.every((j) => j.monedas === 0 && j.favorito === null)).toBe(true);
  });

  it('pasada la espera se puede arrancar sin los que faltan, y el que se va no traba', () => {
    let e = final(3);
    e = correr(e, { t: 'revancha', jugador: 'j0', jugadores: gente(3) });
    expect(correr(e, { t: 'revancha', jugador: 'j0', jugadores: gente(3), forzar: true }).fase).toBe('final');
    e = correr(e, { t: 'vencio_fase' });
    expect(correr(e, { t: 'revancha', jugador: 'j0', jugadores: gente(3), forzar: true }).fase).toBe('favorito');
    e = correr(e, { t: 'revancha', jugador: 'j1', jugadores: gente(3) });
    e = correr(e, { t: 'se_fue', jugador: 'j2', jugadores: gente(2) });
    expect(e.fase).toBe('favorito');
    expect(e.jugadores).toHaveLength(2);
  });
});
