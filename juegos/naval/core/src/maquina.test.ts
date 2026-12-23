import { describe, expect, it } from 'vitest';
import { REGLAS, TIEMPOS } from './config.js';
import type { EstadoPartida } from './estado.js';
import { reducir, tripulacion, type Comando, type Participante, type Resultado } from './maquina.js';
import { crearRng } from './rng.js';
import { CELDAS, sortearFlota, vecinas } from './tablero.js';
import { proyectarJugador, proyectarTV } from './vistas.js';

const mesa = (n: number, bots = 0): Participante[] =>
  Array.from({ length: n }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: i >= n - bots }));

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}
const vencer = (e: EstadoPartida) => aplicar(e, { t: 'vencio_fase' });
const empezar = (n: number, bots = 0, semilla = 's') =>
  aplicar(null, { t: 'empezar', semilla, jugadores: mesa(n, bots) });
const enTurno = (n: number) => vencer(empezar(n));
const ctx = { restanteMs: 0 };

/** Una casilla con barco y otra sin, del mar que está recibiendo. */
function blancos(e: EstadoPartida) {
  const rival = e.equipos[e.turno === 0 ? 1 : 0];
  const ocupadas = new Set(rival.barcos.flat());
  const libres = Array.from({ length: CELDAS }, (_, c) => c).filter((c) => !e.equipos[e.turno].tiros.includes(c));
  return { barco: libres.find((c) => ocupadas.has(c))!, agua: libres.find((c) => !ocupadas.has(c))! };
}

const tirarTodos = (e: EstadoPartida, celda: number) =>
  tripulacion(e, e.turno).reduce((x, j) => (x.fase === 'turno' ? aplicar(x, { t: 'fuego', jugador: j.id, celda }) : x), e);

describe('flota', () => {
  it('entra entera y sin barcos pegados', () => {
    for (let s = 0; s < 200; s++) {
      const barcos = sortearFlota(crearRng(`f${s}`));
      expect(barcos.map((b) => b.length)).toEqual([...REGLAS.flota]);
      for (const [i, a] of barcos.entries()) {
        const cerca = new Set(a.flatMap((c) => [c, ...vecinas(c, true)]));
        for (const b of barcos.slice(i + 1)) expect(b.some((c) => cerca.has(c))).toBe(false);
      }
    }
  });
});

describe('equipos', () => {
  it('reparte parejo', () => {
    const e = empezar(5);
    expect(tripulacion(e, 0).length).toBe(3);
    expect(tripulacion(e, 1).length).toBe(2);
  });

  it('nunca deja un equipo vacío', () => {
    const e = empezar(2);
    expect(reducir(e, { t: 'cambiar_equipo', jugador: 'j0' }).ok).toBe(false);
    const conBot = aplicar(empezar(2, 1), { t: 'cambiar_equipo', jugador: 'j0' });
    expect(conBot.jugadores.map((j) => j.equipo)).toEqual([1, 0]);
  });

  it('zarpan cuando están todos listos', () => {
    let e = aplicar(empezar(2), { t: 'zarpar', jugador: 'j0' });
    expect(e.fase).toBe('armar');
    e = aplicar(e, { t: 'zarpar', jugador: 'j1' });
    expect(e.fase).toBe('turno');
  });
});

describe('turnos', () => {
  it('espera a todo el equipo y tira donde dice la mayoría', () => {
    let e = enTurno(6);
    const [a, b, c] = tripulacion(e, e.turno);
    e = aplicar(e, { t: 'fuego', jugador: a!.id, celda: 10 });
    e = aplicar(e, { t: 'fuego', jugador: b!.id, celda: 20 });
    expect(e.fase).toBe('turno');
    e = aplicar(e, { t: 'fuego', jugador: c!.id, celda: 20 });
    expect(e.fase).toBe('disparo');
    expect(e.ultimo!.celda).toBe(20);
  });

  it('el que acierta repite y el agua pasa el turno', () => {
    let e = enTurno(4);
    const equipo = e.turno;
    e = vencer(tirarTodos(e, blancos(e).barco));
    expect(e.turno).toBe(equipo);
    e = vencer(tirarTodos(e, blancos(e).agua));
    expect(e.turno).not.toBe(equipo);
  });

  it('no deja tirar al otro equipo ni dos veces en la misma casilla', () => {
    let e = enTurno(2);
    const rival = e.jugadores.find((j) => j.equipo !== e.turno)!;
    expect(reducir(e, { t: 'fuego', jugador: rival.id, celda: 0 }).ok).toBe(false);
    const { barco } = blancos(e);
    e = vencer(tirarTodos(e, barco));
    const yo = tripulacion(e, e.turno)[0]!;
    expect(reducir(e, { t: 'fuego', jugador: yo.id, celda: barco }).ok).toBe(false);
  });

  it('sin votos igual tira', () => {
    expect(vencer(enTurno(2)).equipos.flatMap((x) => x.tiros).length).toBe(1);
  });
});

describe('quien deja el celu', () => {
  /** Un turno con su disparo: tiran todos al agua menos los ausentes. */
  function turnoSin(e: EstadoPartida, ausentes: string[]) {
    const { agua } = blancos(e);
    let x = e;
    for (const j of tripulacion(e, e.turno)) {
      if (!ausentes.includes(j.id) && x.fase === 'turno') x = aplicar(x, { t: 'fuego', jugador: j.id, celda: agua });
    }
    const espero = x.fase === 'turno';
    return { espero, e: vencer(espero ? vencer(x) : x) };
  }
  const dormir = (e: EstadoPartida, ...ids: string[]): EstadoPartida => ({
    ...e,
    jugadores: e.jugadores.map((j) => (ids.includes(j.id) ? { ...j, dormido: REGLAS.dormidoTras } : j)),
  });
  const duerme = (e: EstadoPartida, id: string) => proyectarTV(e, ctx).jugadores.find((j) => j.id === id)!.dormido;
  const reloj = (r: Resultado) => (r.ok ? r.efectos.find((x) => x.t === 'agendar')?.enMs : undefined);
  /** Deja la partida en el disparo previo a que le toque al equipo de `id`. */
  function antesDeQueLeToque(e: EstadoPartida, id: string) {
    const equipo = e.jugadores.find((j) => j.id === id)!.equipo;
    let x = e;
    while (x.turno === equipo) x = turnoSin(x, [id]).e;
    return tirarTodos(x, blancos(x).agua);
  }

  it('tras dos turnos sin tocar nada no se lo espera, y con tocar algo vuelve', () => {
    let e = enTurno(4);
    const [ausente] = tripulacion(e, 0).map((j) => j.id);
    const esperas: boolean[] = [];
    while (esperas.length < 3) {
      const leToca = e.turno === 0;
      const r = turnoSin(e, [ausente!]);
      if (leToca) esperas.push(r.espero);
      e = r.e;
    }
    expect(esperas).toEqual([true, true, false]);
    expect(duerme(e, ausente!)).toBe(true);

    e = aplicar(e, { t: 'volvi', jugador: ausente! });
    expect(duerme(e, ausente!)).toBe(false);
    while (e.turno !== 0) e = turnoSin(e, []).e;
    expect(turnoSin(e, [ausente!]).espero).toBe(true);
  });

  it('marcar una casilla sin confirmarla ya es estar', () => {
    let e = enTurno(2);
    const yo = tripulacion(e, e.turno)[0]!.id;
    e = dormir(e, yo);
    e = vencer(aplicar(e, { t: 'mira', jugador: yo, celda: blancos(e).agua }));
    expect(duerme(e, yo)).toBe(false);
  });

  it('un equipo dormido entero tira solo y enseguida; si alguien vuelve, tiene su turno completo', () => {
    const leToca = reducir(antesDeQueLeToque(dormir(enTurno(2), 'j0'), 'j0'), { t: 'vencio_fase' });
    expect(reloj(leToca)).toBe(TIEMPOS.turnoBot);
    if (!leToca.ok) throw new Error(leToca.motivo);
    expect(reloj(reducir(leToca.estado, { t: 'volvi', jugador: 'j0' }))).toBe(TIEMPOS.turno);
    const { agua } = blancos(leToca.estado);
    expect(reloj(reducir(leToca.estado, { t: 'mira', jugador: 'j0', celda: agua }))).toBe(TIEMPOS.turno);
  });

  it('si no queda nadie despierto no hay apuro', () => {
    const antes = antesDeQueLeToque(enTurno(2), 'j0');
    expect(reloj(reducir(dormir(antes, 'j0', 'j1'), { t: 'vencio_fase' }))).toBe(TIEMPOS.turno);
  });

  it('la revancha arranca sin esperarlo', () => {
    let e: EstadoPartida = { ...dormir(enTurno(2), 'j0'), fase: 'final', ganador: 0 };
    e = aplicar(e, { t: 'revancha', jugador: 'j1', jugadores: mesa(2) });
    expect(e.fase).toBe('armar');
    e = aplicar(e, { t: 'zarpar', jugador: 'j1' });
    expect(e.fase).toBe('turno');
  });
});

describe('secretos', () => {
  it('la tele no ve flotas y el rival no ve las miras', () => {
    let e = enTurno(4);
    const [a] = tripulacion(e, e.turno);
    e = aplicar(e, { t: 'mira', jugador: a!.id, celda: 5 });
    const rival = e.jugadores.find((j) => j.equipo !== e.turno)!;
    expect(proyectarTV(e, ctx).flotas).toBeNull();
    expect(JSON.stringify(proyectarTV(e, ctx))).not.toContain('"barcos"');
    expect(proyectarJugador(e, rival.id, ctx)!.yo.miras).toEqual([]);
    expect(proyectarJugador(e, a!.id, ctx)!.yo.miras).toHaveLength(1);
  });
});

describe('partidas enteras', () => {
  it('con bots terminan y los dos lados ganan', () => {
    const ganadores = [0, 0];
    let tiros = 0;
    for (let s = 0; s < 300; s++) {
      let e = empezar(2, 2, `p${s}`);
      for (let pasos = 0; e.fase !== 'final'; pasos++) {
        expect(pasos).toBeLessThan(300);
        e = vencer(e);
      }
      for (const equipo of e.equipos) expect(new Set(equipo.tiros).size).toBe(equipo.tiros.length);
      ganadores[e.ganador!]! += 1;
      tiros += e.equipos[0].tiros.length + e.equipos[1].tiros.length;
    }
    console.log('tiros por partida', tiros / 300, ganadores);
    expect(Math.min(...ganadores)).toBeGreaterThan(100);
  });

  it('la revancha conserva los equipos', () => {
    let e = empezar(2, 1);
    e = aplicar(e, { t: 'cambiar_equipo', jugador: 'j0' });
    for (let k = 0; e.fase !== 'final' && k < 300; k++) e = vencer(e);
    e = aplicar(e, { t: 'revancha', jugador: 'j0', jugadores: mesa(2, 1) });
    expect(e.fase).toBe('armar');
    expect(e.jugadores.map((j) => j.equipo)).toEqual([1, 0]);
    expect(e.equipos[0].tiros).toEqual([]);
  });
});
