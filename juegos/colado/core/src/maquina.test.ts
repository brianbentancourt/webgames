import { describe, expect, it } from 'vitest';
import { REGLAS } from './config.js';
import type { EstadoPartida, Punto } from './estado.js';
import { dibuja, reducir, turnos, type Comando, type Participante } from './maquina.js';
import { CATEGORIAS } from './palabras.js';
import { leerEntrante } from './protocolo.js';
import { simplificar } from './trazo.js';
import { proyectarJugador, proyectarTV, ranking } from './vistas.js';

const mesa = (n: number): Participante[] =>
  Array.from({ length: n }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: false }));

const ctx = { restanteMs: null };
const linea: Punto[] = [[0, 0], [1000, 1000]];

function aplicar(estado: EstadoPartida | null, comando: Comando): EstadoPartida {
  const r = reducir(estado, comando);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}

const vencer = (e: EstadoPartida) => aplicar(e, { t: 'vencio_fase' });
const empezar = (n: number, semilla = 's') => aplicar(null, { t: 'empezar', semilla, jugadores: mesa(n) });

/** Una ronda llevada hasta `votar`, con todos los trazos hechos. */
function hastaVotar(e: EstadoPartida): EstadoPartida {
  while (e.fase !== 'dibujar') e = vencer(e);
  while (e.fase === 'dibujar') e = aplicar(e, { t: 'trazo', jugador: dibuja(e)!, puntos: linea });
  return e;
}

const inocentes = (e: EstadoPartida) => e.jugadores.map((j) => j.id).filter((id) => id !== e.colado);

/** Todos los inocentes votan al colado y él vota a uno de ellos. */
function atrapar(e: EstadoPartida): EstadoPartida {
  for (const id of inocentes(e)) e = aplicar(e, { t: 'votar', jugador: id, a: e.colado });
  return aplicar(e, { t: 'votar', jugador: e.colado, a: inocentes(e)[0]! });
}

describe('mesa y turnos', () => {
  it('pide tres personas', () => {
    expect(reducir(null, { t: 'empezar', semilla: 's', jugadores: mesa(2) })).toMatchObject({ ok: false });
  });

  it('da dos vueltas hasta seis jugadores y una con más', () => {
    expect(turnos(vencer(empezar(6)))).toBe(12);
    expect(turnos(vencer(empezar(7)))).toBe(7);
  });

  it('pasa a dibujar cuando todos vieron la palabra', () => {
    let e = vencer(empezar(3));
    for (const j of e.jugadores) e = aplicar(e, { t: 'visto', jugador: j.id });
    expect(e.fase).toBe('dibujar');
  });

  it('solo dibuja el que tiene el turno, y con un trazo válido', () => {
    const e = vencer(vencer(empezar(3)));
    const otro = e.jugadores.find((j) => j.id !== dibuja(e))!.id;
    expect(reducir(e, { t: 'trazo', jugador: otro, puntos: linea }).ok).toBe(false);
    for (const puntos of [[[0, 0]], [[0, 0], [1001, 0]], [[0, 0], [1.5, 0]]] as Punto[][]) {
      expect(reducir(e, { t: 'trazo', jugador: dibuja(e)!, puntos }).ok).toBe(false);
    }
  });

  it('si vence el turno, se pierde y sigue el otro', () => {
    const e = vencer(vencer(empezar(3)));
    const despues = vencer(e);
    expect(despues.turno).toBe(1);
    expect(despues.trazos).toEqual([]);
    expect(dibuja(despues)).not.toBe(dibuja(e));
  });
});

describe('trazo', () => {
  it('lo que sale del dedo siempre entra en el protocolo', () => {
    const casos: Punto[][] = [
      [[5.4, -20]],
      Array.from({ length: 3000 }, (_, i): Punto => [(i * 37) % 1100, (i * 91) % 1100]),
    ];
    for (const crudo of casos) {
      expect(leerEntrante(JSON.stringify({ t: 'trazo', puntos: simplificar(crudo) })).ok).toBe(true);
    }
    expect(simplificar([])).toEqual([]);
    expect(simplificar([[10, 10], [11, 11], [12, 12], [500, 500]])).toEqual([[10, 10], [500, 500]]);
  });
});

describe('votos y puntos', () => {
  const p = REGLAS.puntos;

  it('nadie se vota a sí mismo', () => {
    const e = hastaVotar(empezar(3));
    expect(reducir(e, { t: 'votar', jugador: 'j0', a: 'j0' }).ok).toBe(false);
  });

  it('con empate el colado zafa', () => {
    let e = hastaVotar(empezar(4));
    const [a, b, c] = inocentes(e) as [string, string, string];
    e = aplicar(e, { t: 'votar', jugador: a, a: e.colado });
    e = aplicar(e, { t: 'votar', jugador: b, a: e.colado });
    e = aplicar(e, { t: 'votar', jugador: c, a });
    e = aplicar(e, { t: 'votar', jugador: e.colado, a });
    expect(e.desenlace?.que).toBe('zafa');
    expect(e.desenlace?.sumas[e.colado]).toBe(p.zafa);
    expect(e.desenlace?.sumas[a]).toBe(0);
  });

  it('sin votos el colado zafa', () => {
    expect(vencer(hastaVotar(empezar(3))).desenlace?.que).toBe('zafa');
  });

  it('atrapado que adivina', () => {
    let e = atrapar(hastaVotar(empezar(4)));
    expect(e.fase).toBe('adivinar');
    expect(e.opciones).toHaveLength(REGLAS.opciones);
    expect(new Set(e.opciones).size).toBe(REGLAS.opciones);
    e = aplicar(e, { t: 'adivinar', jugador: e.colado, palabra: e.palabra });
    expect(e.desenlace?.que).toBe('adivina');
    expect(e.desenlace?.sumas[e.colado]).toBe(p.adivina);
    expect(inocentes(e).map((id) => e.desenlace!.sumas[id])).toEqual([1, 1, 1].map(() => p.votoConAdivinanza));
  });

  it('atrapado que no adivina: el que lo votó suma más', () => {
    let e = hastaVotar(empezar(4));
    const [a, b, c] = inocentes(e) as [string, string, string];
    e = aplicar(e, { t: 'votar', jugador: a, a: e.colado });
    e = aplicar(e, { t: 'votar', jugador: b, a: e.colado });
    e = aplicar(e, { t: 'votar', jugador: c, a });
    e = vencer(e);
    e = vencer(e);
    expect(e.desenlace?.sumas).toMatchObject({
      [e.colado]: 0,
      [a]: p.votoSinAdivinanza,
      [c]: p.restoSinAdivinanza,
    });
  });
});

describe('secretos', () => {
  it('ni la tele ni el colado reciben la palabra antes de revelar', () => {
    let e = vencer(empezar(4));
    const sinPalabra = () => {
      // En `adivinar` la palabra está entre las opciones, sin marcar.
      expect(JSON.stringify({ ...proyectarTV(e, ctx), opciones: [] })).not.toContain(`"${e.palabra}"`);
      expect(JSON.stringify({ ...proyectarJugador(e, e.colado, ctx), opciones: [] })).not.toContain(`"${e.palabra}"`);
      expect(proyectarTV(e, ctx).resultado).toBeNull();
    };
    sinPalabra();
    e = vencer(e);
    sinPalabra();
    expect(proyectarTV(e, ctx).colado).toBeNull();
    expect(proyectarJugador(e, inocentes(e)[0]!, ctx)!.yo.palabra).toBe(e.palabra);
    e = hastaVotar(e);
    e = aplicar(e, { t: 'votar', jugador: inocentes(e)[0]!, a: e.colado });
    sinPalabra();
    expect(JSON.stringify(proyectarTV(e, ctx))).not.toContain('"votos"');
    e = vencer(e);
    expect(e.fase).toBe('adivinar');
    sinPalabra();
    e = vencer(e);
    expect(proyectarTV(e, ctx).resultado?.palabra).toBe(e.palabra);
  });
});

describe('partida entera', () => {
  it('juega las rondas sin repetir categoría, llega al final y permite revancha', () => {
    for (let n = 3; n <= 10; n++) {
      let e = empezar(n, `partida-${n}`);
      const categorias: string[] = [];
      for (let ronda = 1; ronda <= REGLAS.rondas; ronda++) {
        e = atrapar(hastaVotar(e));
        categorias.push(e.categoria);
        expect(CATEGORIAS[e.categoria]).toContain(e.palabra);
        e = vencer(vencer(e));
      }
      expect(e.fase).toBe('final');
      expect(new Set(categorias).size).toBe(REGLAS.rondas);
      expect(ranking(e)[0]!.puesto).toBe(1);

      for (const j of mesa(n)) e = aplicar(e, { t: 'revancha', jugador: j.id, jugadores: mesa(n) });
      expect(e).toMatchObject({ fase: 'ver', ronda: 1, revancha: 1 });
      expect(e.jugadores.every((j) => j.total === 0)).toBe(true);
    }
  });

  it('el colado puede repetir', () => {
    const repite = Array.from({ length: 200 }, (_, i) => {
      const uno = vencer(empezar(3, `r${i}`));
      const dos = vencer(vencer(vencer(hastaVotar(uno))));
      return dos.colado === uno.colado || dos.ronda !== 2;
    });
    expect(repite.some(Boolean)).toBe(true);
    expect(repite.every(Boolean)).toBe(false);
  });

  it('las palabras alcanzan y no se repiten', () => {
    const todas = Object.values(CATEGORIAS).flat();
    expect(new Set(todas).size).toBe(todas.length);
    expect(Object.keys(CATEGORIAS).length).toBeGreaterThanOrEqual(REGLAS.rondas);
    for (const lista of Object.values(CATEGORIAS)) expect(lista.length).toBeGreaterThanOrEqual(30);
  });

  it('el protocolo rechaza trazos fuera del lienzo', () => {
    expect(leerEntrante(JSON.stringify({ t: 'trazo', puntos: linea })).ok).toBe(true);
    expect(leerEntrante(JSON.stringify({ t: 'trazo', puntos: [[0, 0], [2000, 0]] })).ok).toBe(false);
  });
});
