import { describe, expect, it } from 'vitest';
import {
  REGLAS,
  TIEMPOS,
  cortes,
  destino,
  frase,
  leerEntrante,
  masLiviano,
  mazoPara,
  premios,
  proyectarJugador,
  proyectarTV,
  quejasDe,
  quejasEn,
  ranking,
  reducir,
  sentadosEn,
  siSubeAhora,
  suben,
  cartelDe,
  tipoDe,
  ultimo,
  type Comando,
  type EstadoPartida,
  type Participante,
} from './index.js';

const gente = (n: number, bots = 0): Participante[] =>
  Array.from({ length: n + bots }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: i >= n }));

const correr = (e: EstadoPartida | null, c: Comando): EstadoPartida => {
  const r = reducir(e, c);
  if (!r.ok) throw new Error(`${c.t}: ${r.motivo}`);
  return r.estado;
};

const vence = (e: EstadoPartida) => correr(e, { t: 'vencio_fase' });
const empezar = (n: number, bots = 0, semilla = 'prueba') => correr(null, { t: 'empezar', semilla, jugadores: gente(n, bots) });

const hasta = (e: EstadoPartida, listo: (e: EstadoPartida) => boolean, tope = 2000): EstadoPartida => {
  for (let i = 0; i < tope; i++) {
    if (listo(e)) return e;
    e = vence(e);
  }
  throw new Error(`no llegó: quedó en ${e.fase}`);
};

/** Una mesa armada a mano, con todos por elegir. */
const mesa = (bondis: number[][], cartas: number[][], mano = 1): EstadoPartida => {
  const e = hasta(empezar(cartas.length), (x) => x.fase === 'elegir');
  return { ...e, mano, bondis, jugadores: e.jugadores.map((j, i) => ({ ...j, cartas: cartas[i]! })) };
};

const mandan = (e: EstadoPartida, cartas: number[]) =>
  cartas.reduce((x, carta, i) => correr(x, { t: 'pasajero', jugador: `j${i}`, carta, firme: true }), e);

describe('los pasajeros', () => {
  it('el número dice cuántas quejas trae, y el capicúa resta', () => {
    expect([7, 15, 20, 33, 55, 100, 101].map(tipoDe)).toEqual(['comun', 'mochila', 'parlante', 'capicua', 'capicua', 'parlante', 'capicua']);
    expect([7, 15, 20, 33].map(quejasDe)).toEqual([1, 2, 3, -3]);
  });

  it('el mazo alcanza para repartir, con cualquier mesa', () => {
    for (let n = 2; n <= 10; n++) expect(mazoPara(n).length).toBeGreaterThanOrEqual(n * REGLAS.cartas + REGLAS.bondis);
  });

  it('sube detrás del más cercano por abajo, o a ninguno', () => {
    const bondis = [[4], [20, 31], [18], [40]];
    expect(destino(bondis, 19)).toBe(2);
    expect(destino(bondis, 35)).toBe(1);
    expect(destino(bondis, 99)).toBe(3);
    expect(destino(bondis, 3)).toBeNull();
  });

  it('el cartel de cada bondi dice qué números suben', () => {
    const bondis = [[4], [20, 31], [18], [33]];
    expect(bondis.map((_, i) => suben(bondis, i, 45))).toEqual(['5 a 17', 'el 32', '19 a 30', '34 o más']);
    expect(suben([[4], [5], [44], [30]], 0, 45)).toBe('nadie');
    expect(suben([[4], [5], [44], [30]], 2, 45)).toBe('el 45');
    expect(suben([[4], [5], [45], [30]], 2, 45)).toBe('nadie');
  });

  it('el cartel coincide siempre con adónde sube cada número', () => {
    for (let s = 0; s < 40; s++) {
      const e = hasta(empezar(4, 0, `cartel${s}`), (x) => x.fase === 'elegir' && x.turno === 1 + (s % 8));
      const tope = mazoPara(4).length;
      const sentados = new Set(e.bondis.flat());
      for (let n = 1; n <= tope; n++) {
        if (sentados.has(n)) continue;
        const va = e.bondis.flatMap((_, i) => {
          const [desde, hastaN] = suben(e.bondis, i, tope).match(/\d+/g)?.map(Number) ?? [];
          if (desde === undefined) return [];
          const fin = hastaN ?? (suben(e.bondis, i, tope).startsWith('el') ? desde : tope);
          return n >= desde && n <= fin ? [i] : [];
        });
        expect(va).toEqual(destino(e.bondis, n) === null ? [] : [destino(e.bondis, n)]);
      }
    }
  });

  it('el celu avisa si ahora mismo entraría', () => {
    const bondis = [[1, 2, 3, 4, 6], [20], [30], [40]];
    expect(siSubeAhora(bondis, 9)).toEqual({ bondi: 0, entra: false });
    expect(siSubeAhora(bondis, 25)).toEqual({ bondi: 1, entra: true });
    expect(siSubeAhora([[10], [20], [30], [40]], 5)).toBeNull();
  });
});

describe('un turno', () => {
  it('se cierra cuando confirmaron todas las personas; levantar una carta no alcanza', () => {
    let e = mesa([[4], [20], [30], [40]], [[21, 50], [22, 60]]);
    e = correr(e, { t: 'pasajero', jugador: 'j0', carta: 21, firme: true });
    const r = reducir(e, { t: 'pasajero', jugador: 'j1', carta: 22, firme: false });
    expect(r.ok && r.efectos).toEqual([{ t: 'publicar' }]);
    const s = reducir(e, { t: 'pasajero', jugador: 'j1', carta: 22, firme: true });
    expect(s.ok && s.efectos).toEqual([{ t: 'agendar', enMs: TIEMPOS.gracia }, { t: 'publicar' }]);
  });

  it('a los bots no se los espera', () => {
    const e = hasta(empezar(1, 3), (x) => x.fase === 'elegir');
    const r = reducir(e, { t: 'pasajero', jugador: 'j0', carta: e.jugadores[0]!.cartas[0]!, firme: true });
    expect(r.ok && r.efectos[0]).toEqual({ t: 'agendar', enMs: TIEMPOS.gracia });
  });

  it('si se acaba el tiempo va la levantada, y si no hay, elige el juego', () => {
    let e = mesa([[4], [20], [30], [40]], [[21, 50], [22, 60]]);
    e = correr(e, { t: 'pasajero', jugador: 'j0', carta: 50, firme: false });
    e = vence(e);
    expect(e.fase).toBe('mostrar');
    expect(e.parada).toHaveLength(2);
    expect(e.parada.find((p) => p.asiento === 0)!.carta).toBe(50);
    expect(e.jugadores.map((j) => j.cartas.length)).toEqual([1, 1]);
  });

  it('al que deja el celu dos turnos no se lo espera más, hasta que toca algo', () => {
    const juega = (e: EstadoPartida) => correr(e, { t: 'pasajero', jugador: 'j0', carta: e.jugadores[0]!.cartas[0]!, firme: true });
    const elegir = (e: EstadoPartida) => hasta(vence(juega(e)), (x) => x.fase === 'elegir');
    let e = hasta(empezar(2, 2), (x) => x.fase === 'elegir');
    for (let i = 0; i < REGLAS.dormidoTras; i++) {
      // Todavía se lo espera: el turno no se cierra con el voto del otro.
      expect(reducir(e, { t: 'pasajero', jugador: 'j0', carta: e.jugadores[0]!.cartas[0]!, firme: true })).toMatchObject({ efectos: [{ t: 'publicar' }] });
      e = elegir(e);
    }
    expect(proyectarTV(e, { restanteMs: null }).jugadores[1]).toMatchObject({ dormido: true, eligio: true });
    expect(reducir(e, { t: 'pasajero', jugador: 'j0', carta: e.jugadores[0]!.cartas[0]!, firme: true })).toMatchObject({
      efectos: [{ t: 'agendar', enMs: TIEMPOS.gracia }, { t: 'publicar' }],
    });
    // Con levantar una carta alcanza para volver.
    const volvio = correr(e, { t: 'pasajero', jugador: 'j1', carta: e.jugadores[1]!.cartas[0]!, firme: false });
    expect(proyectarTV(volvio, { restanteMs: null }).jugadores[1]).toMatchObject({ dormido: false, eligio: false });
  });

  it('suben de menor a mayor, cada uno detrás del que le toca', () => {
    let e = mandan(mesa([[4], [20], [30], [40]], [[25, 1], [21, 2], [23, 3]]), [25, 21, 23]);
    e = hasta(e, (x) => x.fase === 'subir' && x.subidos === 3);
    expect(e.bondis).toEqual([[4], [20, 21, 23, 25], [30], [40]]);
    expect(e.jugadores.every((j) => j.quejas === 0)).toBe(true);
    expect(e.jugadores[1]!.stats.justos).toBe(1);
    expect(hasta(e, (x) => x.fase !== 'subir').turno).toBe(2);
  });

  it('el sexto se come las quejas de los cinco y queda solo', () => {
    let e = mandan(mesa([[1, 2, 3, 5, 10], [20], [30], [40]], [[12, 50], [41, 60]]), [12, 41]);
    e = hasta(e, (x) => x.fase === 'subir');
    // 1 + 1 + 1 + 2 (termina en 5) + 3 (termina en 0)
    expect(e.movida).toMatchObject({ motivo: 'lleno', quejas: 8, bajan: [1, 2, 3, 5, 10] });
    expect(e.bondis[0]).toEqual([12]);
    expect(e.jugadores[0]!.quejas).toBe(8);
  });

  it('el más bajo de todos elige qué bondi vacía, y nadie más', () => {
    let e = mandan(mesa([[10, 12], [20], [33], [40]], [[3, 50], [41, 60]]), [3, 41]);
    e = hasta(e, (x) => x.fase === 'bajar');
    expect(proyectarTV(e, { restanteMs: null }).elige).toBe(0);
    expect(reducir(e, { t: 'vaciar', jugador: 'j1', bondi: 0 }).ok).toBe(false);
    expect(reducir(e, { t: 'vaciar', jugador: 'j0', bondi: 9 }).ok).toBe(false);
    e = correr(e, { t: 'vaciar', jugador: 'j0', bondi: 2 });
    expect(e.movida).toMatchObject({ motivo: 'bajo', quejas: -3 });
    expect(e.bondis[2]).toEqual([3]);
    // El que sigue ya juega con el bondi como quedó.
    e = vence(e);
    expect(e.bondis[3]).toEqual([40, 41]);
  });

  it('si no elige a tiempo, vacía el de menos quejas', () => {
    const e = hasta(mandan(mesa([[10, 12], [20], [31], [40]], [[3, 50], [41, 60]]), [3, 41]), (x) => x.fase === 'bajar');
    expect(masLiviano(e.bondis)).toBe(2);
    expect(vence(e).movida!.bondi).toBe(2);
  });

  it('en hora pico cada queja vale doble', () => {
    let e = mandan(mesa([[1, 2, 3, 4, 6], [20], [30], [40]], [[12, 50], [41, 60]], 2), [12, 41]);
    e = hasta(e, (x) => x.fase === 'subir');
    expect(e.jugadores[0]!.quejas).toBe(10);
  });
});

describe('lo que ve cada pantalla', () => {
  it('nadie ve las cartas de otro ni qué eligió', () => {
    let e = mesa([[4], [20], [30], [40]], [[21, 77], [22, 66]]);
    e = correr(e, { t: 'pasajero', jugador: 'j0', carta: 77, firme: true });
    expect(JSON.stringify(proyectarTV(e, { restanteMs: null }))).not.toContain('77');
    expect(JSON.stringify(proyectarJugador(e, 'j1', { restanteMs: null }))).not.toContain('77');
    expect(proyectarJugador(e, 'j0', { restanteMs: null })!.yo).toMatchObject({ elegida: 77, firme: true });
    expect(proyectarTV(e, { restanteMs: null }).jugadores.map((j) => j.eligio)).toEqual([true, false]);
  });

  it('el lío se cuenta de a poco: ni el puntaje ni el bondi se adelantan', () => {
    let e = mandan(mesa([[1, 2, 3, 4, 6], [20], [30], [40]], [[12, 50], [41, 60]]), [12, 41]);
    e = hasta(e, (x) => x.fase === 'subir');
    const v = proyectarTV(e, { restanteMs: null });
    expect(sentadosEn(v, 0, 'sube')).toEqual([1, 2, 3, 4, 6]);
    expect(quejasEn(v, v.jugadores[0]!, 'bajan')).toBe(0);
    expect(cartelDe(v, 0, 'sube')).toBe('7 a 19');
    expect(cartelDe(v, 0, 'sienta')).toBe('13 a 19');
    expect(sentadosEn(v, 0, 'sienta')).toEqual([12]);
    expect(quejasEn(v, v.jugadores[0]!, 'sienta')).toBe(5);
    expect(cortes(v.movida).at(-1)!.en).toBeLessThan(TIEMPOS.lio);
    expect(frase(v, 'bajan').titulo).toBe('¡J0 se come 5 quejas!');
  });

  it('el cartel siempre tiene algo para decir', () => {
    let e = empezar(2, 2);
    for (let i = 0; i < 400 && e.fase !== 'final'; i++) {
      const v = proyectarTV(e, { restanteMs: null });
      if (e.fase !== 'intro' && e.fase !== 'tabla') for (const c of cortes(v.movida)) expect(frase(v, c.etapa).titulo).not.toBe('');
      e = vence(e);
    }
    expect(e.fase).toBe('final');
  });

  it('no acepta cualquier mensaje', () => {
    expect(leerEntrante('{"t":"pasajero","carta":12,"firme":true}').ok).toBe(true);
    for (const malo of ['{"t":"pasajero","carta":"12","firme":true}', '{"t":"pasajero","carta":1.5,"firme":true}', '{"t":"vaciar"}', 'hola', '']) {
      expect(leerEntrante(malo).ok).toBe(false);
    }
  });
});

describe('la partida', () => {
  it('termina siempre, con cualquier mesa, y no se pierde ni se repite ningún pasajero', () => {
    for (let n = 2; n <= 10; n++) {
      let e = empezar(n, 0, `mesa${n}`);
      let turnos = 0;
      while (e.fase !== 'final') {
        const antes = e;
        e = vence(e);
        if (e.fase === 'elegir') turnos += 1;
        const todos = [...e.bondis.flat(), ...e.jugadores.flatMap((j) => j.cartas), ...e.parada.slice(e.subidos).map((p) => p.carta)];
        expect(new Set(todos).size).toBe(todos.length);
        if (e.fase !== 'mano') expect(e.bondis.every((b) => b.length <= REGLAS.asientos)).toBe(true);
        for (const b of e.bondis) expect([...b].sort((a, z) => a - z)).toEqual([...b]);
        if (antes.fase === 'bajar') expect(antes.parada[antes.subidos]!.carta).toBeLessThan(Math.min(...antes.bondis.map(ultimo)));
      }
      expect(turnos).toBe(REGLAS.cartas * REGLAS.vale.length);
      expect(ranking(e)).toHaveLength(n);
      expect(premios(e).length).toBeLessThanOrEqual(5);
    }
  });

  it('gana el que menos quejas junta', () => {
    const e = hasta(empezar(4), (x) => x.fase === 'final');
    const r = ranking(e);
    expect(r[0]!.total).toBe(Math.min(...e.jugadores.map((j) => j.quejas)));
    expect(r.at(-1)!.total).toBe(Math.max(...e.jugadores.map((j) => j.quejas)));
  });

  it('es determinista', () => {
    const jugar = () => hasta(empezar(5, 0, 'igual'), (x) => x.fase === 'final');
    expect(jugar()).toEqual(jugar());
  });

  it('rechaza lo que no va, sin romperse', () => {
    const e = mesa([[4], [20], [30], [40]], [[21, 50], [22, 60]]);
    expect(reducir(null, { t: 'vencio_fase' }).ok).toBe(false);
    expect(reducir(null, { t: 'empezar', semilla: 'x', jugadores: gente(1) }).ok).toBe(false);
    expect(reducir(e, { t: 'pasajero', jugador: 'j0', carta: 22, firme: true }).ok).toBe(false);
    expect(reducir(e, { t: 'pasajero', jugador: 'nadie', carta: 21, firme: true }).ok).toBe(false);
    expect(reducir(e, { t: 'vaciar', jugador: 'j0', bondi: 0 }).ok).toBe(false);
    expect(reducir(e, { t: 'revancha', jugador: 'j0', jugadores: gente(2) }).ok).toBe(false);
  });
});

describe('la revancha', () => {
  const final = (n: number) => hasta(empezar(n), (x) => x.fase === 'final');

  it('arranca cuando votan todos, reparte de nuevo y empieza de cero', () => {
    const antes = final(2);
    let e = correr(antes, { t: 'revancha', jugador: 'j0', jugadores: gente(2) });
    expect(e.fase).toBe('final');
    e = correr(e, { t: 'revancha', jugador: 'j1', jugadores: gente(2) });
    expect(e).toMatchObject({ fase: 'mano', mano: 1, turno: 1 });
    expect(e.jugadores.every((j) => j.quejas === 0 && j.cartas.length === REGLAS.cartas)).toBe(true);
  });

  it('pasada la espera se puede arrancar sin los que faltan, y el que se va no traba', () => {
    let e = final(3);
    e = correr(e, { t: 'revancha', jugador: 'j0', jugadores: gente(3) });
    expect(correr(e, { t: 'revancha', jugador: 'j0', jugadores: gente(3), forzar: true }).fase).toBe('final');
    e = vence(e);
    expect(correr(e, { t: 'revancha', jugador: 'j0', jugadores: gente(3), forzar: true }).fase).toBe('mano');
    e = correr(e, { t: 'revancha', jugador: 'j1', jugadores: gente(3) });
    e = correr(e, { t: 'se_fue', jugador: 'j2', jugadores: gente(2) });
    expect(e.fase).toBe('mano');
    expect(e.jugadores).toHaveLength(2);
  });
});
