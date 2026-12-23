import { describe, expect, it } from 'vitest';
import { mazoCompleto, type Carta } from './cartas.js';
import { REGLAS } from './config.js';
import type { EstadoPartida } from './estado.js';
import { reducir, type Comando, type Participante } from './maquina.js';
import { cuentaDe, puntosDe } from './puntos.js';
import { proyectarJugador } from './vistas.js';

const mesa = (n: number, bot = false): Participante[] =>
  Array.from({ length: n }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot }));

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}

const vencer = (e: EstadoPartida) => aplicar(e, { t: 'vencio_fase' });
const num = (n: number, id = 1000 + n): Carta => ({ id, tipo: 'numero', n });
const otra = (tipo: 'trebol' | 'hielo' | 'remolino' | 'doble', id = 2000): Carta => ({ id, tipo });
const pedir = (e: EstadoPartida, i: number, si: boolean) => aplicar(e, { t: 'pedir', jugador: `j${i}`, otra: si });

/** Todos en `elegir`, con las manos dadas y el mazo en el orden en que van a salir. */
function escenario(manos: Carta[][], salen: Carta[]): EstadoPartida {
  const base = aplicar(null, { t: 'empezar', semilla: 's', jugadores: mesa(manos.length) });
  return {
    ...base,
    fase: 'elegir',
    ronda: 1,
    mazo: [...salen].reverse(),
    jugadores: base.jugadores.map((j, i) => ({ ...j, mano: manos[i]! })),
  };
}

describe('reglas', () => {
  it('puntúa números, doble, sumas y el premio por distintos', () => {
    expect(puntosDe([num(3), num(5), otra('doble'), { id: 1, tipo: 'mas', n: 4 }])).toBe(20);
    expect(puntosDe([1, 2, 3, 4, 5, 6].map((n) => num(n)))).toBe(21 + REGLAS.premioCompleto);
  });

  it('escribe la suma', () => {
    expect(cuentaDe([num(7), num(9), otra('doble'), { id: 1, tipo: 'mas', n: 4 }])).toBe('(7 + 9) ×2 + 4');
    expect(cuentaDe([])).toBe('');
  });

  it('el número repetido quema y no suma', () => {
    let e = escenario([[num(5)], [num(2)]], [num(5, 1)]);
    e = pedir(e, 0, true);
    e = pedir(e, 1, false);
    expect(e.jugadores[0]!.situacion).toBe('quemado');
    e = vencer(e);
    expect(e.fase).toBe('resumen');
    expect(e.jugadores.map((j) => j.total)).toEqual([0, 2]);
  });

  it('el trébol salva una vez', () => {
    let e = escenario([[num(5), otra('trebol')], [num(2)]], [num(5, 1)]);
    e = pedir(pedir(e, 0, true), 1, false);
    expect(e.jugadores[0]!.situacion).toBe('jugando');
    expect(e.jugadores[0]!.mano).toEqual([num(5)]);
  });

  it('con seis distintos se planta solo', () => {
    let e = escenario([[1, 2, 3, 4, 5].map((n) => num(n)), [num(2)]], [num(6, 1)]);
    e = pedir(pedir(e, 0, true), 1, false);
    expect(e.jugadores[0]!.situacion).toBe('plantado');
  });

  it('el hielo planta al elegido', () => {
    let e = escenario([[num(1)], [num(2)], [num(3)]], [otra('hielo'), num(7)]);
    e = pedir(pedir(pedir(e, 0, true), 1, true), 2, false);
    e = vencer(e);
    expect(e.fase).toBe('apuntar');
    expect(proyectarJugador(e, 'j0', { restanteMs: 0 })!.yo.apuntar?.tipo).toBe('hielo');
    e = aplicar(e, { t: 'apuntar', jugador: 'j0', a: 'j1' });
    expect(e.jugadores[1]!.situacion).toBe('plantado');
    expect(e.jugadores[1]!.golpe).toEqual({ tipo: 'hielo', de: 'j0' });
  });

  it('el remolino da tres cartas seguidas', () => {
    let e = escenario([[num(1)], [num(2)]], [otra('remolino'), num(7), num(8), num(9)]);
    e = pedir(pedir(e, 0, true), 1, false);
    e = vencer(e);
    // Queda uno solo jugando: el remolino le cae sin preguntar.
    expect(e.jugadores[0]!.mano.length).toBe(4);
  });

  it('no deja pedir al que ya se plantó', () => {
    let e = escenario([[num(1)], [num(2)], [num(3)]], [num(7), num(8)]);
    e = pedir(pedir(pedir(e, 0, false), 1, true), 2, true);
    e = vencer(e);
    expect(reducir(e, { t: 'pedir', jugador: 'j0', otra: true }).ok).toBe(false);
  });
});

describe('partidas enteras', () => {
  it('con bots terminan, sin perder ni duplicar cartas', () => {
    let rondas = 0;
    const partidas = 300;
    const ganadores = new Set<string>();
    for (let s = 0; s < partidas; s++) {
      const n = 2 + (s % 9);
      let e = aplicar(null, { t: 'empezar', semilla: `p${s}`, jugadores: mesa(n, true) });
      let pasos = 0;
      while (e.fase !== 'final') {
        e = vencer(e);
        const sueltas = e.pendientes.map((p) => p.carta);
        const ids = [...e.mazo, ...e.descarte, ...sueltas, ...e.jugadores.flatMap((j) => j.mano)].map((c) => c.id);
        expect(new Set(ids).size).toBe(mazoCompleto().length);
        expect(ids.length).toBe(mazoCompleto().length);
        expect(++pasos).toBeLessThan(600);
      }
      rondas += e.ronda;
      ganadores.add([...e.jugadores].sort((a, b) => b.total - a.total)[0]!.id);
    }
    console.log('rondas por partida', rondas / partidas);
    expect(rondas / partidas).toBeGreaterThan(3);
    expect(rondas / partidas).toBeLessThan(9);
    expect(ganadores.size).toBeGreaterThan(5);
  });
});

describe('revancha', () => {
  const mesa = ['j0', 'j1'].map((id) => ({ id, nombre: id, bot: false }));
  const terminada = () => ({ ...escenario([[num(1)], [num(2)]], []), fase: 'final' as const });

  it('arranca cuando votan todos, sin repetir la intro', () => {
    let e = aplicar(terminada(), { t: 'revancha', jugador: 'j0', jugadores: mesa });
    expect(e.fase).toBe('final');
    e = aplicar(e, { t: 'revancha', jugador: 'j1', jugadores: mesa });
    expect(e.fase).toBe('repartir');
    expect(e.ronda).toBe(1);
  });

  it('solo deja forzar después de la espera', () => {
    let e = aplicar(terminada(), { t: 'revancha', jugador: 'j0', jugadores: mesa, forzar: true });
    expect(e.fase).toBe('final');
    e = vencer(e);
    e = aplicar(e, { t: 'revancha', jugador: 'j0', jugadores: mesa, forzar: true });
    expect(e.fase).toBe('repartir');
  });

  it('no espera al que se fue', () => {
    const tres = [...mesa, { id: 'bot-0', nombre: 'Tuerca', bot: true }];
    let e = aplicar(terminada(), { t: 'revancha', jugador: 'j0', jugadores: tres });
    e = aplicar(e, { t: 'se_fue', jugador: 'j1', jugadores: [tres[0]!, tres[2]!] });
    expect(e.fase).toBe('repartir');
  });
});
