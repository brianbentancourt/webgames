import { describe, expect, it } from 'vitest';
import type { Carta } from './cartas.js';
import { REGLAS, TIEMPOS } from './config.js';
import { leerEntrante } from './esquema.js';
import type { EstadoPartida, Evento, Situacion } from './estado.js';
import { ritmo } from './guion.js';
import { reducir, type Comando } from './maquina.js';
import { proyectarJugador, proyectarTV } from './vistas.js';

const num = (n: number, id = 1000 + n): Carta => ({ id, tipo: 'numero', n });
const probar = (e: EstadoPartida, c: Comando) => reducir(e, c);
function aplicar(e: EstadoPartida | null, c: Comando): EstadoPartida {
  const r = reducir(e, c);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}
const apostar = (e: EstadoPartida, i: number, a: number | null) =>
  aplicar(e, { t: 'apostar', jugador: `j${i}`, a: a === null ? null : `j${a}` });
const pedir = (e: EstadoPartida, i: number, otra: boolean) => aplicar(e, { t: 'pedir', jugador: `j${i}`, otra });

/** En `elegir`: cada uno con un 5 en la mano, y el mazo en el orden en que sale. */
function mesa(situaciones: Situacion[], salen: Carta[]): EstadoPartida {
  const jugadores = situaciones.map((_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: false }));
  const base = aplicar(null, { t: 'empezar', semilla: 's', jugadores });
  return {
    ...base,
    fase: 'elegir',
    ronda: 1,
    mazo: [...salen].reverse(),
    jugadores: base.jugadores.map((j, i) => ({ ...j, situacion: situaciones[i]!, mano: [num(5, 100 + i)] })),
  };
}
const cerrar = (e: EstadoPartida) => {
  while (e.fase !== 'resumen') e = aplicar(e, { t: 'vencio_fase' });
  return e;
};
const totales = (e: EstadoPartida) => e.jugadores.map((j) => j.total);

describe('apuestas de los que quedaron afuera', () => {
  it('acertar quién se quema suma, y errar no resta', () => {
    let e = mesa(['quemado', 'quemado', 'jugando', 'jugando'], [num(5, 1)]);
    e = apostar(apostar(e, 0, 2), 1, 3);
    e = cerrar(pedir(pedir(e, 2, true), 3, false));
    expect(totales(e)).toEqual([REGLAS.apuesta, 0, 0, 5]);
    expect(proyectarTV(e, { restanteMs: 0 }).jugadores.map((j) => j.apuesta?.acerto)).toEqual([true, false, undefined, undefined]);
  });

  it('«nadie más» no cuenta a los que ya estaban quemados', () => {
    let e = apostar(mesa(['quemado', 'plantado', 'jugando'], []), 1, null);
    e = cerrar(pedir(e, 2, false));
    expect(totales(e)).toEqual([0, 5 + REGLAS.apuesta, 5]);
  });

  it('«nadie más» pierde si alguno se quema', () => {
    let e = apostar(mesa(['quemado', 'jugando', 'jugando'], [num(5, 1)]), 0, null);
    e = cerrar(pedir(pedir(e, 1, true), 2, false));
    expect(totales(e)[0]).toBe(0);
  });

  it('no apuesta quien sigue jugando, ni dos veces, ni a uno que ya salió', () => {
    const e = mesa(['quemado', 'plantado', 'jugando', 'jugando'], []);
    expect(probar(e, { t: 'apostar', jugador: 'j2', a: 'j3' }).ok).toBe(false);
    expect(probar(e, { t: 'apostar', jugador: 'j0', a: 'j1' }).ok).toBe(false);
    expect(probar(e, { t: 'apostar', jugador: 'j0', a: 'nadie' }).ok).toBe(false);
    expect(probar(apostar(e, 0, 2), { t: 'apostar', jugador: 'j0', a: 'j3' }).ok).toBe(false);
  });

  it('apostar no corta la espera de los que eligen ni cambia el paso', () => {
    const e = mesa(['quemado', 'jugando'], []);
    const r = reducir(e, { t: 'apostar', jugador: 'j0', a: 'j1' });
    expect(r.ok && r.efectos).toEqual([{ t: 'publicar' }]);
    expect(r.ok && r.estado.paso).toBe(e.paso);
  });

  it('el celu ofrece apostar solo a quien puede, y la ronda siguiente empieza sin apuestas', () => {
    let e = mesa(['quemado', 'jugando', 'jugando'], []);
    const opciones = (i: number) => proyectarJugador(e, `j${i}`, { restanteMs: 0 })!.yo.apostar;
    expect([opciones(0), opciones(1)]).toEqual([['j1', 'j2'], []]);
    e = apostar(e, 0, 1);
    expect(opciones(0)).toEqual([]);
    e = cerrar(pedir(pedir(e, 1, false), 2, false));
    expect(aplicar(e, { t: 'vencio_fase' }).jugadores.every((j) => j.apuesta === null)).toBe(true);
  });

  it('el servidor entiende el mensaje', () => {
    expect(leerEntrante('{"t":"apostar_quema","a":null}').ok).toBe(true);
    expect(leerEntrante('{"t":"apostar_quema"}').ok).toBe(false);
  });
});

describe('ritmo del reparto', () => {
  it('las comunes van rápido, y la que quema cae antes de que se diga', () => {
    const eventos: Evento[] = [
      { t: 'planta', jugador: 'a' },
      { t: 'carta', jugador: 'b', carta: num(3) },
      { t: 'carta', jugador: 'c', carta: num(5) },
      { t: 'quemado', jugador: 'c' },
      { t: 'carta', jugador: 'd', carta: { id: 1, tipo: 'hielo' } },
    ];
    const { porCarta: c, porEvento: l } = TIEMPOS;
    expect(ritmo(eventos)).toEqual({ demoras: [0, c, 2 * c, 2 * c + l, 2 * c + 2 * l], total: 2 * c + 3 * l });
  });
});
