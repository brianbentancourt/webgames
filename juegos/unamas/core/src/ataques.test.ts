/** Las cartas que se le tiran a otro: qué hacen, a quién le pueden caer y qué pasa cuando algo sale raro. */

import { describe, expect, it } from 'vitest';
import { apuntaBot } from './bots.js';
import { esAtaque, type Ataque, type Carta } from './cartas.js';
import { REGLAS } from './config.js';
import type { EstadoPartida, Jugador } from './estado.js';
import { hastaAhora } from './guion.js';
import { blancosDe, reducir, type Comando } from './maquina.js';
import { noticia, rastro } from './noticias.js';
import { cuentaDe, puntosDe } from './puntos.js';
import { crearRng } from './rng.js';
import { proyectarJugador, proyectarTV } from './vistas.js';

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}
const vencer = (e: EstadoPartida) => aplicar(e, { t: 'vencio_fase' });
const tirar = (e: EstadoPartida, a: number) => aplicar(e, { t: 'apuntar', jugador: 'j0', a: `j${a}` });

let ids = 1000;
const num = (n: number): Carta => ({ id: ids++, tipo: 'numero', n });
const otra = (tipo: 'trebol' | 'doble' | Ataque): Carta => ({ id: ids++, tipo });
const nums = (mano: Carta[]) => mano.map((c) => (c.tipo === 'numero' ? c.n : c.tipo));

/** Recién repartido: a `j0` le salieron estos ataques y todavía no los tiró. `que` pisa lo que haga falta de cada uno. */
function sale(ataques: Ataque[], manos: Carta[][], que: Partial<Jugador>[] = [], semilla = 's'): EstadoPartida {
  const jugadores = manos.map((_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: false }));
  const base = aplicar(null, { t: 'empezar', semilla, jugadores });
  return vencer({
    ...base,
    fase: 'repartir',
    ronda: 1,
    pendientes: ataques.map((tipo) => ({ de: 'j0', carta: { id: ids++, tipo }, a: null })),
    jugadores: base.jugadores.map((j, i) => ({ ...j, mano: manos[i]!, ...que[i] })),
  });
}
const plantado = { situacion: 'plantado' } as const;
const quemado = { situacion: 'quemado' } as const;
const opciones = (e: EstadoPartida) => proyectarJugador(e, 'j0', { restanteMs: 0 })!.yo.apuntar?.opciones;
const paso = (e: EstadoPartida) => e.eventos.map((x) => x.t);
const dicen = (e: EstadoPartida) => e.eventos.map((x) => noticia(x, (id) => id));

describe('el mosquito', () => {
  it('le saca puntos a la ronda del otro y se queda en su mano', () => {
    const e = tirar(sale(['mosquito'], [[num(1)], [num(9), num(8)], [num(3)]]), 1);
    expect(nums(e.jugadores[1]!.mano)).toEqual([9, 8, 'mosquito']);
    expect(puntosDe(e.jugadores[1]!.mano)).toBe(17 - REGLAS.mosquito);
    expect(e.jugadores[1]!.golpe).toEqual({ tipo: 'mosquito', de: 'j0' });
    expect(e.jugadores[1]!.situacion).toBe('jugando');
    expect(e.jugadores[0]!.stats.maldades).toBe(1);
    expect(dicen(e)).toEqual([`🦟 j0 le tiró el mosquito a j1: −${REGLAS.mosquito}`]);
  });

  it('resta al final, uno por cada mosquito, y nunca deja a nadie en menos de 0', () => {
    expect(puntosDe([num(7), num(9), otra('doble'), otra('mosquito')])).toBe(32 - REGLAS.mosquito);
    expect(puntosDe([num(10), num(9), otra('mosquito'), otra('mosquito')])).toBe(19 - 2 * REGLAS.mosquito);
    expect(cuentaDe([num(7), num(9), otra('doble'), otra('mosquito')])).toBe(`(7 + 9) ×2 − ${REGLAS.mosquito}`);
    expect(puntosDe([num(3), otra('mosquito')])).toBe(0);
    expect(puntosDe([otra('mosquito')])).toBe(0);
    // El 0 es de ahora: lo que venga después se sigue sumando a la cuenta entera.
    expect(puntosDe([num(3), otra('mosquito'), num(9)])).toBe(12 - REGLAS.mosquito);
  });

  it('nadie se lo puede tirar a sí mismo mientras haya otro', () => {
    const e = sale(['mosquito'], [[num(1)], [num(2)], [num(3)]]);
    expect(opciones(e)).toEqual(['j1', 'j2']);
    expect(reducir(e, { t: 'apuntar', jugador: 'j0', a: 'j0' })).toEqual({ ok: false, motivo: 'jugada_invalida' });
  });

  it('si no queda nadie más en la ronda, pica a quien lo sacó, sin preguntar', () => {
    const e = sale(['mosquito'], [[num(9)], [num(2)], [num(3)]], [{}, plantado, quemado]);
    expect(e.fase).toBe('repartir');
    expect(puntosDe(e.jugadores[0]!.mano)).toBe(9 - REGLAS.mosquito);
    expect(e.jugadores[0]!.stats.maldades).toBe(0);
    expect(dicen(e)[0]).toContain('se comió su propio mosquito');
  });

  it('si quien apunta se fue, al vencer el reloj le cae a otro', () => {
    const picados = Array.from({ length: 30 }, (_, s) => {
      const e = sale(['mosquito'], [[num(1)], [num(2)], [num(3)]], [], `ausente${s}`);
      // A mitad de partida nadie se levanta de la mesa: el asiento queda y decide el reloj.
      expect(reducir(e, { t: 'se_fue', jugador: 'j0', jugadores: [] }).ok).toBe(false);
      return vencer(e).jugadores.findIndex((j) => j.mano.some((c) => c.tipo === 'mosquito'));
    });
    expect(new Set(picados)).toEqual(new Set([1, 2]));
  });
});

describe('el mapache', () => {
  it('le saca una carta al otro y se la da a quien lo tiró', () => {
    const e = tirar(sale(['mapache'], [[num(1)], [num(9)], [num(3)]]), 1);
    expect(nums(e.jugadores[0]!.mano)).toEqual([1, 9]);
    expect(e.jugadores[1]!.mano).toEqual([]);
    expect(e.jugadores[1]!.golpe).toMatchObject({ tipo: 'mapache', de: 'j0', carta: { n: 9 } });
    expect(e.jugadores[0]!.stats.maldades).toBe(1);
    expect(dicen(e)).toEqual(['🦝 j0 le robó el 9 a j1']);
  });

  it('si repetís un número te quemás, y al otro no le vuelve', () => {
    const e = tirar(sale(['mapache'], [[num(5), num(9)], [num(5)], [num(3)]]), 1);
    expect(paso(e)).toEqual(['mapache', 'quemado']);
    expect(e.jugadores[0]).toMatchObject({ situacion: 'quemado', stats: { quemadas: 1 } });
    expect(e.jugadores[1]).toMatchObject({ situacion: 'jugando', mano: [] });
    expect(dicen(e)[1]).toBe('🔥 ¡j0 robó una de más!');
  });

  it('la carta sale al azar: con un repetido entre dos, a veces quema y a veces no', () => {
    const quemadas = Array.from({ length: 100 }, (_, s) =>
      tirar(sale(['mapache'], [[num(5)], [num(5), num(9)], [num(3)]], [], `azar${s}`), 1),
    ).filter((e) => e.jugadores[0]!.situacion === 'quemado').length;
    expect(quemadas).toBeGreaterThan(30);
    expect(quemadas).toBeLessThan(70);
  });

  it('el trébol también salva de un robo', () => {
    const e = tirar(sale(['mapache'], [[num(5), otra('trebol'), num(9)], [num(5)], [num(3)]]), 1);
    expect(paso(e)).toEqual(['mapache', 'salvado']);
    expect(e.jugadores[0]!.situacion).toBe('jugando');
    expect(nums(e.jugadores[0]!.mano)).toEqual([5, 9]);
  });

  it('robar el que te faltaba completa los distintos', () => {
    const e = tirar(sale(['mapache'], [[1, 2, 3, 4, 5].map(num), [num(6)], [num(3)]]), 1);
    expect(paso(e)).toEqual(['mapache', 'completo']);
    expect(e.jugadores[0]!.situacion).toBe('plantado');
    expect(puntosDe(e.jugadores[0]!.mano)).toBe(21 + REGLAS.premioCompleto);
  });

  it('se lleva cualquier carta, mosquito incluido', () => {
    const e = tirar(sale(['mapache'], [[num(9)], [otra('mosquito')], [num(3)]]), 1);
    expect(nums(e.jugadores[0]!.mano)).toEqual([9, 'mosquito']);
    expect(puntosDe(e.jugadores[0]!.mano)).toBe(9 - REGLAS.mosquito);
  });

  it('no vale robarse a sí mismo, ni a quien ya salió, ni a quien no tiene cartas', () => {
    const e = sale(['mapache'], [[num(1)], [num(2)], [num(3)], [], [num(4)]], [{}, {}, plantado]);
    expect(opciones(e)).toEqual(['j1', 'j4']);
    for (const a of ['j0', 'j2', 'j3', 'nadie']) {
      expect(reducir(e, { t: 'apuntar', jugador: 'j0', a })).toEqual({ ok: false, motivo: 'jugada_invalida' });
    }
  });

  it('si no queda a quién robarle, la carta se pierde sin frenar la mesa', () => {
    const e = sale(['mapache'], [[num(1)], [num(2)], []], [{}, plantado, {}]);
    expect(e.fase).toBe('repartir');
    expect(dicen(e)).toEqual(['🦝 El mapache de j0 no encontró nada']);
    expect(e.jugadores.map((j) => nums(j.mano))).toEqual([[1], [2], []]);
    expect(e.descarte.map((c) => c.tipo)).toEqual(['mapache']);
    expect(vencer(e).fase).toBe('elegir');
  });

  it('si quien apunta se fue, al vencer el reloj le roba a alguno', () => {
    const robados = Array.from({ length: 30 }, (_, s) => {
      const e = vencer(sale(['mapache'], [[num(1)], [num(2)], [num(3)]], [], `ausente${s}`));
      expect(e.jugadores[0]!.mano).toHaveLength(2);
      return e.jugadores.findIndex((j) => j.mano.length === 0);
    });
    expect(new Set(robados)).toEqual(new Set([1, 2]));
  });

  it('quien ya salió de la ronda le arruina la mano a otro, pero no se queda la carta', () => {
    for (const afuera of [plantado, quemado]) {
      const e = tirar(sale(['mapache'], [[num(1)], [num(9)], [num(3)]], [afuera]), 1);
      expect(nums(e.jugadores[0]!.mano)).toEqual([1]);
      expect(e.jugadores[0]!.situacion).toBe(afuera.situacion);
      expect(e.jugadores[1]!.mano).toEqual([]);
      expect(nums(e.descarte)).toEqual(['mapache', 9]);
    }
  });
});

describe('varios ataques juntos', () => {
  it('el hielo no salva de lo que ya venía, y el remolino llega tarde', () => {
    let e = sale(['remolino', 'hielo', 'mapache', 'mosquito'], [[num(1)], [num(9), num(8)], [num(3)]]);
    for (let i = 0; i < 4; i++) {
      expect(e.fase).toBe('apuntar');
      e = tirar(e, 1);
    }
    expect(paso(e)).toEqual(['mosquito', 'mapache', 'hielo', 'nada']);
    expect(e.jugadores[1]!.situacion).toBe('plantado');
    expect(e.jugadores[1]!.mano).toHaveLength(2);
    expect(dicen(e).at(-1)).toBe('🌪️ El remolino de j0 llegó tarde');
    // El que no hizo nada no cuenta como maldad.
    expect(e.jugadores[0]!.stats.maldades).toBe(3);
  });

  it('el segundo mapache no encuentra nada si el primero ya se llevó lo único que había', () => {
    let e = sale(['mapache', 'mapache'], [[num(1)], [num(9)], [num(3)]]);
    e = tirar(tirar(e, 1), 1);
    expect(paso(e)).toEqual(['mapache', 'nada']);
    expect(nums(e.jugadores[0]!.mano)).toEqual([1, 9]);
  });

  it('si la ronda se terminó, el ataque que quedaba vuelve al mazo sin caerle a nadie', () => {
    const e = sale(['mosquito', 'mapache'], [[num(1)], [num(9)]], [quemado, plantado]);
    expect(e.fase).toBe('resumen');
    expect(e.jugadores[1]!.total).toBe(9);
    expect(e.descarte.map((c) => c.tipo)).toEqual(['mosquito', 'mapache']);
  });
});

describe('la primera carta de la ronda', () => {
  it('nunca es un ataque', () => {
    for (let s = 0; s < 100; s++) {
      const jugadores = Array.from({ length: 10 }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: true }));
      const e = vencer(aplicar(null, { t: 'empezar', semilla: `primera${s}`, jugadores }));
      expect(e.pendientes).toEqual([]);
      expect(e.jugadores.every((j) => j.mano.length === 1 && !esAtaque(j.mano[0]!))).toBe(true);
    }
  });
});

describe('los bots apuntan con criterio', () => {
  const elige = (ataque: Ataque, manos: Carta[][], que: Partial<Jugador>[] = []) => {
    const e = sale([ataque], manos, que);
    const p = e.pendientes[0]!;
    return apuntaBot(e.jugadores[0]!, p, blancosDe(e, p), crearRng('bot'));
  };

  it('el mosquito, a quien va ganando', () => {
    expect(elige('mosquito', [[num(1)], [num(9)], [num(2)]], [{}, { total: 10 }, { total: 70 }])).toBe('j2');
  });

  it('el mapache, a la mejor mano que no los queme', () => {
    expect(elige('mapache', [[num(1)], [num(2), num(3)], [num(9), num(10)]])).toBe('j2');
    expect(elige('mapache', [[num(9), num(10)], [num(2), num(3)], [num(9), num(10)]], [{}, {}, { total: 80 }])).toBe('j1');
    // Con trébol el repetido no quema: vuelve a convenir la mano que más duele perder.
    expect(elige('mapache', [[num(9), num(10), otra('trebol')], [num(1)], [num(9), otra('doble')]])).toBe('j2');
  });
});

describe('queda escrito qué le tiraron a cada uno', () => {
  it('quién fue, y qué se llevó el mapache', () => {
    const queda = (e: EstadoPartida, i: number) => rastro(e.jugadores[i]!.golpe!, `j${i}`, (id) => id);
    expect(queda(tirar(sale(['mosquito'], [[num(1)], [num(2)], [num(3)]]), 1), 1)).toBe('🦟 Mosquito de j0');
    expect(queda(tirar(sale(['mapache'], [[num(1)], [num(9)], [num(3)]]), 1), 1)).toBe('🦝 Mapache de j0: se llevó el 9');
    expect(queda(tirar(sale(['hielo'], [[num(1)], [num(2)], [num(3)]]), 0), 0)).toBe('🧊 Hielo propio');
  });
});

describe('la tele cuenta el reparto de a poco', () => {
  it('con dos golpes a la misma persona, muestra el último que ya contó', () => {
    const e = tirar(tirar(sale(['mosquito', 'mapache'], [[num(1)], [num(9), num(8)], [num(3)]]), 1), 1);
    const golpe = (k: number) => hastaAhora(proyectarTV(e, { restanteMs: null }), k).jugadores[1]!.golpe;
    expect(golpe(0)).toBeNull();
    expect(golpe(1)).toEqual({ tipo: 'mosquito', de: 'j0' });
    expect(golpe(2)).toMatchObject({ tipo: 'mapache', de: 'j0' });
  });

  it('antes del primer evento la mesa está como estaba, y ninguna carta aparece dos veces', () => {
    const robos = { vistos: 0 };
    for (let s = 0; s < 60; s++) {
      const jugadores = Array.from({ length: 2 + (s % 9) }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: true }));
      let e = aplicar(null, { t: 'empezar', semilla: `guion${s}`, jugadores });
      while (e.fase !== 'final') {
        const antes = proyectarTV(e, { restanteMs: null });
        e = vencer(e);
        if (e.fase !== 'repartir') continue;
        const ahora = proyectarTV(e, { restanteMs: null });
        const nueva = ahora.ronda !== antes.ronda;
        const que = (v: typeof ahora) => v.jugadores.map((j) => ({ mano: j.mano, situacion: j.situacion, puntos: j.puntos }));
        expect(que(hastaAhora(ahora, 0))).toEqual(
          nueva ? jugadores.map(() => ({ mano: [], situacion: 'jugando', puntos: 0 })) : que(antes),
        );
        for (let k = 0; k <= ahora.eventos.length; k++) {
          const cartas = hastaAhora(ahora, k).jugadores.flatMap((j) => j.mano.map((c) => c.id));
          expect(new Set(cartas).size).toBe(cartas.length);
        }
        expect(hastaAhora(ahora, ahora.eventos.length)).toBe(ahora);
        robos.vistos += ahora.eventos.filter((x) => x.t === 'mapache').length;
      }
    }
    expect(robos.vistos).toBeGreaterThan(100);
  });
});
