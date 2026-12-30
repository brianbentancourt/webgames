import { describe, expect, it } from 'vitest';
import { PULSOS } from './fisica.js';
import { ESPERAS, reducir, type Comando, type Efecto, type EstadoPartida, type Participante } from './maquina.js';
import { irAlTanque, pilotear } from './piloto.js';
import { TIEMPOS } from './partida.js';
import { proyectarJugador, proyectarTV } from './vistas.js';

const gente = (n: number): Participante[] => Array.from({ length: n }, (_, i) => ({ id: `id${i}`, nombre: `J${i}`, bot: false }));
const ctx = { restanteMs: null };

/** Hace de servidor: guarda el estado y junta los efectos. */
function mesa(n: number) {
  const s = {
    e: null as EstadoPartida | null,
    efectos: [] as Efecto[],
    manda(c: Comando) {
      const r = reducir(s.e, c);
      if (r.ok) [s.e, s.efectos] = [r.estado, r.efectos];
      return r;
    },
    /** Pasan segundos; los que están apretando siguen avisando. */
    pasan(segundos: number, presentes = n, cada?: (i: number) => void) {
      for (let i = 0; i < segundos * PULSOS && s.e!.fase !== 'final'; i++) {
        if (i % PULSOS === 0) for (let k = 0; k < presentes; k++) s.manda({ t: 'ir', jugador: `id${k}`, v: s.e!.partida.jugadores[k]!.cuerpo.dir });
        cada?.(i);
        s.manda({ t: 'vencio_fase' });
      }
    },
  };
  s.manda({ t: 'empezar', semilla: 'x', jugadores: gente(n) });
  return s;
}
const jugar = (s: ReturnType<typeof mesa>, segundos: number, n: number) =>
  s.pasan(segundos, n, (i) => {
    const p = s.e!.partida;
    if (i % 3 !== 0 || p.fase !== 'jugando') return;
    const todos = p.jugadores.map((j) => j.cuerpo);
    todos.forEach((c, k) => {
      const { lleva, cerrado } = p.jugadores[k]!;
      const tanque = irAlTanque(c.x, lleva, cerrado, c.suelo);
      const o = tanque === null ? pilotear(c, todos, k, p.escena) : { dir: tanque, salta: false };
      s.manda({ t: 'ir', jugador: `id${k}`, v: o.dir });
      if (o.salta) s.manda({ t: 'saltar', jugador: `id${k}` });
    });
  });

describe('de punta a punta', () => {
  for (const n of [1, 3]) {
    it(`${n} calientan, juegan y llegan`, () => {
      const s = mesa(n);
      expect(s.e!.fase).toBe('calienta');
      s.pasan(ESPERAS.calienta - 1);
      expect(s.e!.partida.fuego).toBe(TIEMPOS.fuego * PULSOS);
      s.pasan(1.1);
      expect(s.e!.fase).toBe('jugando');
      jugar(s, TIEMPOS.fuego + 1, n);
      expect(s.e!.fase).toBe('final');
      // Terminada no pide más pulsos.
      expect(s.efectos).toEqual([{ t: 'publicar' }]);
      const v = proyectarJugador(s.e!, 'id0', ctx)!;
      expect(v.final).toMatchObject({ gano: true, voto: { otraVez: [] } });
      expect(v.final!.premio).not.toBeNull();
      expect(proyectarTV(s.e!, ctx).final!.premios).toHaveLength(n);
    });
  }

  it('cada pulso pide el que sigue y se lo muestra a la tele; al celu, solo si le cambió algo', () => {
    const s = mesa(2);
    s.manda({ t: 'vencio_fase' });
    s.manda({ t: 'vencio_fase' });
    expect(s.efectos).toEqual([{ t: 'agendar', enMs: 1000 / 60, compas: true }, { t: 'publicar', a: 'tv' }]);
    expect(proyectarTV(s.e!, ctx)).not.toHaveProperty('mesa');
  });

  it('la mesa va completa una vez por segundo, para la tele que recién se suma', () => {
    const s = mesa(2);
    let veces = 0;
    s.pasan(3, 2, () => { if (s.e!.reloj > 5 && proyectarTV(s.e!, ctx).mesa) veces += 1; });
    expect(veces).toBeGreaterThanOrEqual(2);
    expect(veces).toBeLessThanOrEqual(3);
  });
});

describe('los que faltan', () => {
  it('un celu mudo deja de correr, sale de la terraza y vuelve apenas toca', () => {
    const s = mesa(2);
    s.pasan(1);
    s.manda({ t: 'ir', jugador: 'id1', v: 1 });
    s.pasan(3, 1);
    expect(s.e!.partida.jugadores[1]!.cuerpo.dir).toBe(0);
    s.pasan(2, 1);
    expect(s.e!.partida.presentes().map((j) => j.n)).toEqual([0]);
    s.manda({ t: 'saltar', jugador: 'id1' });
    expect(s.e!.partida.presentes()).toHaveLength(2);
  });

  it('tirar una empanada se ve en la tele, y al que la recibe se lo dice su celu', () => {
    const s = mesa(2);
    s.pasan(ESPERAS.calienta + 0.1);
    const { partida } = s.e!;
    partida.escena.espantadas.fill(1e9);
    partida.quedan.clear();
    partida.jugadores.forEach((j, n) => Object.assign(j.cuerpo, { x: 2 + n * 4 }));
    partida.jugadores[0]!.lleva = 2;
    expect(s.manda({ t: 'tirar', jugador: 'id0' }).ok).toBe(true);
    s.pasan(0.05);
    expect(proyectarTV(s.e!, ctx).cuadro.t).toHaveLength(1);
    s.pasan(0.7);
    expect(proyectarTV(s.e!, ctx).cuadro.t).toBeUndefined();
    expect(proyectarJugador(s.e!, 'id1', ctx)!.yo).toMatchObject({ lleva: 1, paso: { que: 'pase', por: s.e!.asientos[0]!.nombre } });
  });

  it('si no queda nadie, espera y después termina', () => {
    const s = mesa(2);
    s.pasan(ESPERAS.calienta + 20, 0);
    expect(s.e!.fase).toBe('calienta');
    s.pasan(ESPERAS.nadie, 0);
    expect(s.e!.fase).toBe('final');
  });

  it('el que abandona no vuelve, y el resto sigue', () => {
    const s = mesa(3);
    s.pasan(ESPERAS.calienta + 1);
    s.manda({ t: 'abandona', jugador: 'id1' });
    expect(proyectarJugador(s.e!, 'id1', ctx)).toBeNull();
    expect(s.manda({ t: 'saltar', jugador: 'id1' }).ok).toBe(false);
    s.manda({ t: 'saltar', jugador: 'id2' });
    s.manda({ t: 'vencio_fase' });
    expect(s.e!.fase).toBe('jugando');
    expect(s.e!.partida.jugadores.map((j) => j.n)).toEqual([0, 2]);
    expect(proyectarJugador(s.e!, 'id2', ctx)!.jugadores.map((j) => j.id)).toEqual(['id0', 'id2']);
  });
});

describe('la revancha', () => {
  const terminada = (n: number) => {
    const s = mesa(n);
    s.pasan(200);
    expect(s.e!.partida.fase).toBe('perdio');
    return s;
  };

  it('arranca cuando la piden todos', () => {
    const s = terminada(2);
    s.manda({ t: 'revancha', jugador: 'id0', jugadores: gente(2) });
    expect(s.e!.fase).toBe('final');
    expect(proyectarTV(s.e!, ctx).final).toMatchObject({ quierenOtra: ['J0'], faltanVotar: 1 });
    s.manda({ t: 'revancha', jugador: 'id1', jugadores: gente(2) });
    expect(s.e!).toMatchObject({ fase: 'calienta', otraVez: [], arranca: ESPERAS.revancha * PULSOS });
  });

  it('se puede forzar recién después de esperar', () => {
    const s = terminada(2);
    const pedir = () => s.manda({ t: 'revancha', jugador: 'id0', jugadores: gente(2), forzar: true });
    pedir();
    pedir();
    expect(s.e!.fase).toBe('final');
    s.manda({ t: 'vencio_fase' });
    pedir();
    expect(s.e!.fase).toBe('calienta');
  });

  it('no espera al que se fue, y entran los que llegaron tarde', () => {
    const s = terminada(2);
    s.manda({ t: 'revancha', jugador: 'id0', jugadores: gente(2) });
    s.manda({ t: 'se_fue', jugador: 'id1', jugadores: [gente(1)[0]!, { id: 'tarde', nombre: 'Tarde', bot: false }] });
    expect(s.e!.asientos.map((a) => a.nombre)).toEqual(['J0', 'Tarde']);
  });
});
