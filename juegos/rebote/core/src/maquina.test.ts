import { describe, expect, it } from 'vitest';
import { LIMITES, PULSOS, REGLAS, RONDAS, TIEMPOS, pulsos } from './config.js';
import { camino } from './bots.js';
import type { Bala, EstadoPartida } from './estado.js';
import { ALTO, ANCHO, MAPAS, celda, esPiso, indiceDe, pisos } from './mapas.js';
import { reducir, type Comando, type Participante } from './maquina.js';
import { premios, ranking } from './premios.js';
import { leerEntrante } from './esquema.js';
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

/** Una ronda ya andando en un piso sin nada, con cada uno donde se diga. */
function pelado(puestos: [number, number][], semilla = 's'): EstadoPartida {
  let e = vencer(vencer(hacer(null, { t: 'empezar', semilla, jugadores: mesa(puestos.length) })));
  e = structuredClone(e);
  e.mapa = '.'.repeat(ANCHO * ALTO);
  e.cajas = [];
  e.proximaCaja = 9999;
  e.jugadores.forEach((j, i) => Object.assign(j.tanque, { x: puestos[i]![0], y: puestos[i]![1], inmune: 0, a: 0, rumbo: 0 }));
  return e;
}

const conBala = (e: EstadoPartida, b: Partial<Bala>): EstadoPartida => ({
  ...e,
  balas: [...e.balas, { id: 900 + e.balas.length, de: 0, x: 1, y: 1, vx: 0, vy: 0, rebotes: 0, edad: 0, ...b }],
});

const pasar = (e: EstadoPartida, segundos: number) => {
  for (let i = 0; i < pulsos(segundos); i++) e = vencer(e);
  return e;
};

describe('mapas', () => {
  it.each(MAPAS)('$nombre: completo y sin lugares encerrados', ({ mapa }) => {
    expect(mapa).toHaveLength(ANCHO * ALTO);
    expect(mapa).toMatch(/^[.#+o]+$/);
    const libres = pisos(mapa);
    expect(libres.length).toBeGreaterThan(ANCHO * ALTO * 0.6);
    // Sin romper ningún ladrillo se llega a todos lados.
    for (const c of libres) if (c !== libres[0]) expect(camino(mapa, c, libres[0]!).length, `casilla ${c}`).toBeGreaterThan(0);
  });
});

describe('balas', () => {
  const v = REGLAS.bala.velocidad;

  it('un tiro derecho rompe, suma 1 y el roto vuelve solo', () => {
    let e = pelado([[3, 6.5], [9, 6.5], [20, 2]]);
    e = hacer(e, { t: 'gatillo', jugador: 'p0', v: true });
    e = hacer(e, { t: 'gatillo', jugador: 'p0', v: false });
    e = pasar(e, 1.2);
    expect(e.jugadores[0]!.puntos).toBe(REGLAS.puntos.directo);
    expect(e.jugadores[1]!.tanque.vuelve).not.toBeNull();
    expect(e.jugadores[1]!.aviso).toMatchObject({ t: 'me_rompieron', quien: 'P0' });
    e = pasar(e, REGLAS.reaparece);
    expect(e.jugadores[1]!.tanque.vuelve).toBeNull();
    expect(e.jugadores[1]!.tanque.inmune).toBeGreaterThan(0);
  });

  it('un toque corto tira una sola vez', () => {
    let e = pelado([[3, 6.5], [20, 2]]);
    e = hacer(e, { t: 'gatillo', jugador: 'p0', v: true });
    e = hacer(e, { t: 'gatillo', jugador: 'p0', v: false });
    e = pasar(e, 1);
    expect(e.jugadores[0]!.stats.tiros).toBe(1);
  });

  it('de rebote vale más', () => {
    let e = conBala(pelado([[3, 1], [20, 6.5]]), { x: 24, y: 6.5, vx: v });
    e = pasar(e, 1.3);
    expect(e.jugadores[0]!.puntos).toBe(REGLAS.puntos.rebote);
    expect(e.jugadores[0]!.stats.rebotes).toBe(1);
  });

  it('la propia no lastima al salir, pero sí cuando vuelve', () => {
    let e = conBala(pelado([[20, 6.5], [3, 1]]), { x: 20, y: 6.5, vx: v });
    e.jugadores[0]!.puntos = 5;
    e = pasar(e, 0.3);
    expect(e.jugadores[0]!.tanque.vuelve).toBeNull();
    e = pasar(e, 1.7);
    expect(e.jugadores[0]!.tanque.vuelve).not.toBeNull();
    expect(e.jugadores[0]!.puntos).toBe(4);
    expect(e.jugadores[0]!.aviso).toMatchObject({ t: 'solo' });
  });

  it('tirarle a la pared de al lado no es un suicidio', () => {
    let e = pelado([[24.8, 6.5], [3, 1]]);
    e = hacer(e, { t: 'gatillo', jugador: 'p0', v: true });
    e = hacer(e, { t: 'gatillo', jugador: 'p0', v: false });
    e = pasar(e, REGLAS.propia);
    expect(e.jugadores[0]!.stats).toMatchObject({ tiros: 1, solo: 0 });
  });

  it('romperse solo no deja en negativo', () => {
    const e = pasar(conBala(pelado([[20, 6.5], [3, 1]]), { x: 24, y: 6.5, vx: v }), 1.3);
    expect(e.jugadores[0]!.stats.solo).toBe(1);
    expect(e.jugadores[0]!.puntos).toBe(0);
  });

  it('pica dos veces y a la tercera se muere', () => {
    let e = conBala(pelado([[13, 1], [13, 11]]), { x: 12, y: 6.5, vx: v });
    const m = [...e.mapa];
    m[6 * ANCHO + 10] = m[6 * ANCHO + 14] = '#';
    e.mapa = m.join('');
    let picadas = 0;
    for (let i = 0; i < pulsos(1.5); i++) {
      e = vencer(e);
      picadas += e.sucesos.filter((s) => s.t === 'pica').length;
    }
    expect(e.balas).toHaveLength(0);
    expect(picadas).toBe(REGLAS.bala.rebotes);
  });

  it('dos balas de frente se anulan', () => {
    let e = pelado([[3, 1], [20, 11]]);
    e = conBala(conBala(e, { de: 0, x: 8, y: 6, vx: v }), { de: 1, x: 12, y: 6, vx: -v });
    e = pasar(e, 0.6);
    expect(e.balas).toHaveLength(0);
  });

  it('el ladrillo se rompe y el barril se lleva al que está al lado', () => {
    let e = pelado([[3, 6.5], [10.5, 5.4], [20, 2]]);
    const m = [...e.mapa];
    m[6 * ANCHO + 6] = '+';
    m[6 * ANCHO + 10] = 'o';
    e.mapa = m.join('');
    e = pasar(conBala(e, { x: 4, y: 6.5, vx: v }), 0.5);
    expect(celda(e.mapa, 6, 6)).toBe('.');
    expect(celda(e.mapa, 10, 6)).toBe('o');
    e = pasar(conBala(e, { x: 7, y: 6.5, vx: v }), 0.6);
    expect(celda(e.mapa, 10, 6)).toBe('.');
    expect(e.jugadores[1]!.tanque.vuelve).not.toBeNull();
    expect(e.jugadores[0]!.puntos).toBe(REGLAS.puntos.rebote);
  });

  it('el escudo aguanta un tiro; recién vuelto, todos', () => {
    let e = pelado([[3, 1], [12, 6.5]]);
    Object.assign(e.jugadores[1]!.tanque, { poder: 'escudo', dura: 999 });
    e = pasar(conBala(e, { x: 9, y: 6.5, vx: v }), 0.4);
    expect(e.jugadores[1]!.tanque).toMatchObject({ vuelve: null, poder: null });
    e = structuredClone(e);
    e.balas = [];
    e.jugadores[1]!.tanque.inmune = 99;
    e = pasar(conBala(e, { x: 9, y: 6.5, vx: v }), 0.4);
    expect(e.jugadores[1]!.tanque.vuelve).toBeNull();
  });

  it('si casi le apunta, le pega; si no, no', () => {
    const tirar = (angulo: number) => {
      let e = pelado([[4, 6.5], [10, 6.5]]);
      e.jugadores[0]!.tanque.rumbo = angulo;
      e = hacer(e, { t: 'gatillo', jugador: 'p0', v: true });
      e = hacer(e, { t: 'gatillo', jugador: 'p0', v: false });
      return pasar(e, 1).jugadores[1]!.stats.roto;
    };
    expect(tirar(REGLAS.ayuda.angulo * 0.8)).toBe(1);
    expect(tirar(REGLAS.ayuda.angulo * 2)).toBe(0);
  });
});

describe('puntos', () => {
  it('el que va primero solo tiene la corona, y bajarlo suma uno más', () => {
    let e = pelado([[3, 6.5], [9, 6.5], [20, 2]]);
    e.jugadores[1]!.puntos = 3;
    e = vencer(e);
    expect(e.corona).toBe(1);
    e = pasar(conBala(e, { de: 0, x: 5, y: 6.5, vx: REGLAS.bala.velocidad }), 0.8);
    expect(e.jugadores[0]!.puntos).toBe(REGLAS.puntos.directo + REGLAS.puntos.corona);
    expect(e.jugadores[0]!.stats.coronas).toBe(1);
  });

  it('en la última ronda todo vale doble', () => {
    let e = pelado([[3, 1], [9, 6.5]]);
    e.ronda = REGLAS.rondas;
    e = pasar(conBala(e, { x: 5, y: 6.5, vx: REGLAS.bala.velocidad }), 0.8);
    expect(e.jugadores[0]!.puntos).toBe(REGLAS.puntos.directo * RONDAS[REGLAS.rondas - 1]!.vale);
  });
});

describe('mandos', () => {
  it('no publican nada y se ven en el próximo pulso', () => {
    const e = pelado([[3, 6.5], [20, 2]]);
    const r = reducir(e, { t: 'palanca', jugador: 'p0', x: 100, y: 0 });
    expect(r.ok && r.efectos).toEqual([]);
    if (!r.ok) return;
    const x = r.estado.jugadores[0]!.tanque.x;
    expect(vencer(r.estado).jugadores[0]!.tanque.x).toBeCloseTo(x + REGLAS.tanque.velocidad / PULSOS);
  });

  it('el tiro sale para donde apunta el pulgar, sin esperar a que el tanque gire', () => {
    let e = pelado([[13, 6.5], [20, 2]]);
    e = hacer(e, { t: 'palanca', jugador: 'p0', x: -100, y: 0 });
    e = vencer(hacer(e, { t: 'gatillo', jugador: 'p0', v: true }));
    expect(e.balas).toHaveLength(1);
    expect(e.balas[0]!.vx).toBeCloseTo(-REGLAS.bala.velocidad);
  });

  it('un toque de palanca alcanza para darse vuelta', () => {
    let e = pelado([[13, 6.5], [20, 2]]);
    e = vencer(hacer(e, { t: 'palanca', jugador: 'p0', x: 0, y: -30 }));
    e = pasar(hacer(e, { t: 'palanca', jugador: 'p0', x: 0, y: 0 }), 0.3);
    expect(e.jugadores[0]!.tanque.a).toBeCloseTo(-Math.PI / 2);
  });

  it('empujar apenas gira sin moverse', () => {
    let e = pelado([[3, 6.5], [20, 2]]);
    e = pasar(hacer(e, { t: 'palanca', jugador: 'p0', x: 0, y: 25 }), 0.5);
    expect(e.jugadores[0]!.tanque).toMatchObject({ x: 3, y: 6.5 });
    expect(e.jugadores[0]!.tanque.a).toBeCloseTo(Math.PI / 2);
  });

  it('si el celu se corta apretado, el tanque frena; si nadie lo toca, se duerme y vuelve con un toque', () => {
    let e = pelado([[3, 6.5], [20, 2]]);
    e = hacer(e, { t: 'palanca', jugador: 'p0', x: 0, y: -100 });
    e = pasar(e, REGLAS.mandoVence + 0.2);
    expect(e.jugadores[0]!.mando.y).toBe(0);
    e = pasar(e, REGLAS.dormirse);
    expect(e.jugadores[0]!.dormido).toBe(true);
    expect(proyectarTV(e, { restanteMs: null }).cuadro.tanques.some(([i]) => i === 0)).toBe(false);
    e = pasar(hacer(e, { t: 'palanca', jugador: 'p0', x: 0, y: 0 }), 0.1);
    expect(e.jugadores[0]!.dormido).toBe(false);
    expect(e.jugadores[0]!.tanque.vuelve).toBeNull();
  });
});

/** Juega todo con diez que aprietan cualquier cosa y controla que el mundo siga entero. */
function jugar(semilla: string, participantes: Participante[], revisar = false) {
  let e = hacer(null, { t: 'empezar', semilla, jugadores: participantes });
  let azar = 7;
  const cualquiera = () => (azar = (azar * 16807) % 2147483647) / 2147483647;
  let pasos = 0;
  while (e.fase !== 'final') {
    if (++pasos > 20_000) throw new Error('no termina');
    if (e.fase === 'jugando' && pasos % 5 === 0) {
      for (const j of e.jugadores.filter((x) => !x.bot)) {
        const a = cualquiera() * 7;
        e = hacer(e, { t: 'palanca', jugador: j.id, x: Math.round(Math.cos(a) * 100), y: Math.round(Math.sin(a) * 100) });
        e = hacer(e, { t: 'gatillo', jugador: j.id, v: cualquiera() < 0.5 });
      }
    }
    e = vencer(e);
    if (revisar && e.fase === 'jugando') {
      for (const j of e.jugadores) {
        const { x, y, vuelve } = j.tanque;
        if (vuelve === null && !esPiso(e.mapa, Math.floor(x), Math.floor(y))) throw new Error(`tanque adentro de una pared: ${x},${y}`);
        if (j.puntos < 0) throw new Error('puntos negativos');
      }
      for (const b of e.balas) if (!Number.isFinite(b.x + b.y) || indiceDe(b) < 0) throw new Error('bala perdida');
    }
  }
  return e;
}

describe('partida', () => {
  it('dura lo que tiene que durar y termina con ranking y premios', () => {
    const e = jugar('larga', mesa(1, 3), true);
    expect(e.tick).toBe(REGLAS.rondas * pulsos(REGLAS.segundosRonda));
    expect(ranking(e)[0]!.total).toBeGreaterThan(0);
    expect(premios(e).length).toBeGreaterThan(0);
  });

  it('con diez apretando cualquier cosa, nadie queda adentro de una pared', () => {
    const e = jugar('diez', mesa(LIMITES.jugadoresMax), true);
    expect(e.jugadores).toHaveLength(10);
  });

  it('es determinista', () => {
    expect(jugar('igual', mesa(2, 2))).toEqual(jugar('igual', mesa(2, 2)));
  });

  it('no repite mapas ni en la revancha arranca igual', () => {
    let e = jugar('otra', mesa(1, 3));
    expect(new Set(e.mapas).size).toBe(REGLAS.rondas);
    const mapas = e.mapas;
    e = hacer(e, { t: 'revancha', jugador: 'p0', jugadores: mesa(1, 3) });
    expect(e).toMatchObject({ fase: 'listos', ronda: 1, revancha: 1 });
    expect(e.jugadores.every((j) => j.puntos === 0)).toBe(true);
    expect(e.mapas).not.toEqual(mapas);
  });

  it('la revancha espera a todas las personas o a que alguien la fuerce', () => {
    let e: EstadoPartida = { ...pelado([[3, 3], [9, 9]]), fase: 'final' };
    e = hacer(e, { t: 'revancha', jugador: 'p0', jugadores: mesa(2) });
    expect(e.fase).toBe('final');
    e = hacer(e, { t: 'vencio_fase' });
    expect(hacer(e, { t: 'revancha', jugador: 'p0', jugadores: mesa(2), forzar: true }).fase).toBe('listos');
    expect(hacer(e, { t: 'se_fue', jugador: 'p1', jugadores: mesa(1, 1) }).fase).toBe('listos');
  });
});

describe('vistas y mensajes', () => {
  it('la tele recibe la mesa cuando cambia algo y no en cada pulso', () => {
    let e = pelado([[3, 6.5], [20, 2]]);
    let conMesa = 0;
    for (let i = 0; i < pulsos(1); i++) {
      e = vencer(e);
      if (proyectarTV(e, { restanteMs: null }).mesa !== null) conMesa++;
    }
    expect(conMesa).toBeLessThanOrEqual(3);
    expect(conMesa).toBeGreaterThanOrEqual(2);
  });

  it('el pulso es liviano', () => {
    let e = vencer(vencer(hacer(null, { t: 'empezar', semilla: 'peso', jugadores: mesa(0, 10) })));
    let peso = 0;
    for (let i = 0; i < 300; i++) {
      e = vencer(e);
      peso += JSON.stringify(proyectarTV(e, { restanteMs: null })).length;
    }
    expect(peso / 300).toBeLessThan(1500);
  });

  it('el celular sabe cuánto falta para volver y qué le pasó', () => {
    const e = pasar(conBala(pelado([[3, 1], [9, 6.5]]), { x: 7, y: 6.5, vx: REGLAS.bala.velocidad }), 0.4);
    const v = proyectarJugador(e, 'p1', { restanteMs: null })!;
    expect(v.yo.vuelveMs).toBeGreaterThan(1000);
    expect(v.yo.aviso).toMatchObject({ t: 'me_rompieron', quien: 'P0' });
    expect(proyectarJugador(e, 'nadie', { restanteMs: null })).toBeNull();
  });

  it('el joystick no acepta cualquier cosa', () => {
    expect(leerEntrante('{"t":"palanca","x":100,"y":-40}').ok).toBe(true);
    expect(leerEntrante('{"t":"palanca","x":400,"y":0}').ok).toBe(false);
    expect(leerEntrante('{"t":"palanca","x":1.5,"y":0}').ok).toBe(false);
  });

  it('arranca con la explicación y después las rondas', () => {
    const r = reducir(null, { t: 'empezar', semilla: 'x', jugadores: mesa(1, 3) });
    expect(r.ok && r.efectos[0]).toEqual({ t: 'agendar', enMs: TIEMPOS.intro });
    expect(reducir(null, { t: 'empezar', semilla: 'x', jugadores: mesa(1) }).ok).toBe(false);
  });
});
