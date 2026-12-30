import { describe, expect, it } from 'vitest';
import { PULSOS, REGLAS, VISTA, nuevoCuerpo, palomaEn } from './fisica.js';
import { irAlTanque, pilotear } from './piloto.js';
import { Partida, TIEMPOS, repartirPremios, type Aviso } from './partida.js';
import { TANQUES } from './terraza.js';

const PARED = 3;

const con = (gente: number) => {
  const p = new Partida();
  for (let i = 0; i < gente; i++) p.entra(i, `J${i}`);
  p.empezar();
  return p;
};
const correr = (p: Partida, segundos: number, cada?: (i: number) => void): Aviso[] => {
  const avisos: Aviso[] = [];
  for (let i = 0; i < segundos * PULSOS; i++) {
    cada?.(i);
    avisos.push(...p.pulso());
  }
  return avisos;
};
const llevar = (p: Partida, n: number, x: number, y = 3) => {
  p.jugadores[n]!.cuerpo = nuevoCuerpo(n, x, y);
  p.jugadores[n]!.firme = { x, y };
  // La cámara va con él: si no, lo frena el borde de la pantalla.
  if (x > 35) p.escena.camara = x - 12;
};
const cuerpo = (p: Partida, n: number) => p.jugadores[n]!.cuerpo;
/** Juegan los pilotos hasta que termina. */
const jugarSolos = (p: Partida, segundos: number) =>
  correr(p, segundos, (i) => {
    if (i % 3 !== 0 || p.fase !== 'jugando') return;
    const todos = p.jugadores.map((j) => j.cuerpo);
    todos.forEach((c, n) => {
      const { lleva, cerrado } = p.jugadores[n]!;
      const tanque = irAlTanque(c.x, lleva, cerrado, c.suelo);
      if (tanque !== null) return p.mueve(n, tanque);
      const o = pilotear(c, todos, n, p.escena);
      p.mueve(n, o.dir);
      if (o.salta) p.salta(n);
    });
  });

describe('la torre', () => {
  it('uno parado en la cabeza de otro viaja con él, y el de abajo va más lento', () => {
    const p = con(2);
    llevar(p, 0, 21);
    llevar(p, 1, 21, 4.4);
    cuerpo(p, 1).suelo = false;
    correr(p, 0.5);
    expect(cuerpo(p, 1)).toMatchObject({ sobre: 0, y: 4 });
    p.mueve(0, 1);
    correr(p, 1);
    expect(cuerpo(p, 0).x - 21).toBeCloseTo(REGLAS.cargado, 0);
    expect(cuerpo(p, 1).x).toBeCloseTo(cuerpo(p, 0).x, 1);
    expect(p.jugadores[0]!.cuenta.banco).toBeGreaterThan(50);
  });

  it('si salta el de abajo, el de arriba se cae', () => {
    const p = con(2);
    llevar(p, 0, 21);
    llevar(p, 1, 21, 4);
    cuerpo(p, 1).sobre = 0;
    p.salta(0);
    correr(p, 0.1);
    expect(cuerpo(p, 1).sobre).toBe(-1);
    correr(p, 1);
    expect(cuerpo(p, 1).y).toBe(3);
  });

  it.each([[2, 1], [3, 1], [4, 2], [10, 2]])('con %i jugadores la pared se sube con %i abajo, y no con uno menos', (gente, abajo) => {
    const intento = (cuantos: number) => {
      const p = con(gente);
      for (let i = 0; i < gente; i++) llevar(p, i, 20);
      for (let i = 0; i <= cuantos; i++) {
        llevar(p, i, 27.3, 3 + i);
        cuerpo(p, i).sobre = i - 1;
      }
      p.mueve(cuantos, 1);
      p.salta(cuantos);
      correr(p, 1);
      return p.escena.muros[0]!.soga;
    };
    expect(intento(abajo)).toBe(true);
    expect(intento(abajo - 1)).toBe(false);
  });

  it('el primero que sube tira la soga y los demás trepan solo con ir para la derecha', () => {
    const p = con(2);
    llevar(p, 0, 26);
    llevar(p, 1, 29, 7);
    cuerpo(p, 1).suelo = false;
    correr(p, 1);
    expect(p.escena.muros[0]!.soga).toBe(true);
    p.mueve(0, 1);
    correr(p, 1.6);
    expect(cuerpo(p, 0).y).toBe(p.escena.terrazas[PARED]!.techo);
  });

  it('solo, se empuja el cajón y se sube', () => {
    const p = con(1);
    llevar(p, 0, 21);
    p.mueve(0, 1);
    correr(p, 5);
    expect(p.escena.muros[0]!.cajon.x).toBeCloseTo(27.5, 1);
    p.salta(0);
    correr(p, 1);
    p.salta(0);
    correr(p, 1);
    expect(cuerpo(p, 0).y).toBe(6);
  });

  it('si uno se va y no alcanzan, aparece el cajón', () => {
    const p = con(4);
    p.sale(3);
    expect(p.escena.muros[0]!.cajon.alto).toBe(0);
    p.sale(2);
    expect(p.escena.muros[0]!.cajon.alto).toBe(1);
    p.sale(1);
    expect(p.escena.muros[0]!.cajon.alto).toBe(2);
    expect(p.escena.muros[1]!.cajon.alto).toBe(2);
  });
});

describe('las empanadas', () => {
  it('cuentan recién al llegar a un tanque, y se pierden al caer', () => {
    const p = con(2);
    llevar(p, 0, TANQUES[0] + 3);
    p.jugadores[0]!.lleva = 4;
    correr(p, 0.2);
    const llevaba = p.jugadores[0]!.lleva;
    expect(p.guardadas).toBe(0);
    llevar(p, 0, TANQUES[0]);
    correr(p, 0.4);
    expect(p.guardadas).toBe(0);
    correr(p, 0.4);
    expect(p.guardadas).toBe(llevaba);
    p.jugadores[0]!.lleva = 3;
    llevar(p, 0, 18, 1);
    cuerpo(p, 0).suelo = false;
    correr(p, 1);
    expect(p.jugadores[0]).toMatchObject({ lleva: 0, cuenta: { perdio: 3, cayo: 1 } });
    expect(p.guardadas).toBe(llevaba);
  });

  it('pasar corriendo no guarda: valen más, y a ese tanque ya no se vuelve', () => {
    const p = con(2);
    p.quedan.clear();
    p.escena.palomas = [];
    llevar(p, 0, 28.5, p.escena.terrazas[PARED]!.techo);
    p.escena.camara = 18;
    p.jugadores[0]!.lleva = 4;
    p.mueve(0, 1);
    expect(correr(p, 0.5)).toContainEqual({ t: 'siguio', n: 0, vale: 8 });
    expect(p.guardadas).toBe(0);
    p.mueve(0, 0);
    llevar(p, 0, TANQUES[0]);
    correr(p, 1);
    expect(p.guardadas).toBe(0);
    llevar(p, 0, TANQUES[1], p.escena.terrazas[4]!.techo);
    correr(p, 1);
    expect(p.guardadas).toBe(8);
    expect(p.jugadores[0]!.cuenta.jugo).toBe(4);
  });

  it('ir y volver por el mismo tanque no suma dos veces, y pasarse con el envión no cuenta', () => {
    const p = con(2);
    p.quedan.clear();
    p.escena.palomas = [];
    p.jugadores[0]!.lleva = 4;
    llevar(p, 0, TANQUES[0] + 5);
    correr(p, 0.1);
    expect(p.jugadores[0]!.extra).toBe(0);
    for (const x of [30, 19.5, 30, 19.5, 30]) {
      llevar(p, 0, x, x > 28 ? 6 : 3);
      correr(p, 0.1);
    }
    expect(p.jugadores[0]!.extra).toBe(4);
  });

  it('hay unas 40 más 6 por persona, y todas se alcanzan', () => {
    for (let gente = 1; gente <= 10; gente++) {
      const p = con(gente);
      expect(Math.abs(p.empanadas.length - (40 + 6 * gente))).toBeLessThanOrEqual(8);
      const e0 = p.escena;
      const recorre = e0.moviles.map((m) => ({ desde: m.desde, hasta: m.hasta + m.dx, techo: m.techo + m.dy }));
      const pisos = [...e0.terrazas, ...e0.cornisas, ...e0.chapas, ...recorre];
      for (const e of p.empanadas) {
        const abajo = Math.max(...pisos.filter((t) => t.desde - 0.4 < e.x && t.hasta + 0.4 > e.x && t.techo <= e.y).map((t) => t.techo));
        expect(e.y - abajo).toBeLessThan(REGLAS.alto + 1.3);
        expect(e.y).toBeLessThan(VISTA.alto - 1.5);
      }
    }
  });
});

describe('la burbuja', () => {
  const caer = (p: Partida, n: number) => {
    llevar(p, n, 18, 0);
    p.jugadores[n]!.firme = { x: 16, y: 3 };
    cuerpo(p, n).suelo = false;
  };
  it('el que se cae flota hasta que lo tocan', () => {
    const p = con(3);
    llevar(p, 0, 16);
    caer(p, 1);
    correr(p, 1);
    expect(cuerpo(p, 1).burbuja).toBe(true);
    const b = cuerpo(p, 1);
    llevar(p, 0, b.x, b.y);
    const avisos = correr(p, 0.1);
    expect(avisos).toContainEqual({ t: 'revento', n: 1, por: 0 });
    expect(cuerpo(p, 1).burbuja).toBe(false);
  });

  it('soplar sube', () => {
    const p = con(3);
    caer(p, 1);
    correr(p, 3);
    const y = cuerpo(p, 1).y;
    p.salta(1);
    correr(p, 0.4);
    expect(cuerpo(p, 1).y).toBeGreaterThan(y + 0.5);
  });

  it('solo, vuelve enseguida y sin multa', () => {
    const p = con(1);
    caer(p, 0);
    correr(p, 3.2);
    expect(cuerpo(p, 0).burbuja).toBe(false);
    expect(p.fuego / PULSOS).toBeCloseTo(TIEMPOS.fuego - 3.2, 1);
  });

  it('si caen todos, vuelven al último tanque y el fuego pierde la multa', () => {
    const p = con(3);
    llevar(p, 0, TANQUES[0]);
    correr(p, 0.1);
    for (const n of [0, 1, 2]) caer(p, n);
    const avisos = correr(p, 1);
    expect(avisos).toContainEqual({ t: 'todos_abajo' });
    expect(p.fuego / PULSOS).toBeCloseTo(TIEMPOS.fuego - 1.1 - TIEMPOS.multa, 1);
    for (const n of [0, 1, 2]) expect(Math.abs(cuerpo(p, n).x - TANQUES[0])).toBeLessThan(3);
  });

  it('el que queda fuera de la pantalla alcanza al grupo flotando, sin perder lo que lleva', () => {
    const p = con(4);
    llevar(p, 0, 1);
    p.jugadores[0]!.lleva = 2;
    for (const n of [1, 2, 3]) llevar(p, n, 34, 7);
    const avisos = correr(p, 6);
    expect(avisos).toContainEqual({ t: 'atras', n: 0 });
    expect(p.jugadores[0]!.lleva).toBe(2);
    expect(cuerpo(p, 0).x).toBeGreaterThan(p.escena.camara);
  });
});

describe('flotando no se saltea lo que hay que hacer entre todos', () => {
  it.each([[2, 0], [3, 0], [4, 0], [10, 0], [2, 1], [4, 1]])('con %i, la pared %i no se pasa en burbuja', (gente, cual) => {
    // Uno flota contra la pared y otro lo revienta de todas las alturas que alcanza, y el que sale salta enseguida.
    for (const alto of [0, 0.8, 1.6, 2.2]) {
      const p = con(gente);
      const muro = p.escena.muros[cual]!;
      const { desde } = p.escena.terrazas[muro.terraza]!;
      for (let n = 0; n < gente; n++) llevar(p, n, desde - 6);
      Object.assign(p.escena, { camara: desde - 14 });
      Object.assign(cuerpo(p, 1), { x: desde - 3, y: 5 + alto, burbuja: true, suelo: false });
      p.jugadores[1]!.flota = 60;
      p.mueve(1, 1);
      correr(p, 0.8, (i) => i % 12 === 0 && p.salta(1));
      expect(cuerpo(p, 1).x).toBeLessThan(desde);
      Object.assign(cuerpo(p, 0), { x: desde - 0.6, y: 3 + alto, suelo: false });
      p.mueve(0, 1);
      correr(p, 2, () => !cuerpo(p, 1).burbuja && cuerpo(p, 1).sobre < 0 && p.salta(1));
      expect(muro.soga).toBe(false);
    }
  });

  it('la reja cerrada frena la burbuja, y abierta no', () => {
    for (const abierta of [false, true]) {
      const p = con(3);
      const reja = p.escena.reja!;
      llevar(p, 0, abierta ? reja.botones[0]! : 57, reja.piso);
      llevar(p, 2, 57, reja.piso);
      p.escena.camara = 52;
      Object.assign(cuerpo(p, 1), { x: 65, y: 9, burbuja: true, suelo: false });
      p.mueve(1, 1);
      correr(p, 1.5);
      expect(cuerpo(p, 1).x > reja.x).toBe(abierta);
    }
  });
});

describe('el final', () => {
  it('si se apaga el fuego pierden todos, y se puede volver a empezar', () => {
    const p = con(2);
    expect(correr(p, TIEMPOS.fuego + 1)).toContainEqual({ t: 'fase', fase: 'perdio' });
    p.empezar();
    expect(p).toMatchObject({ fase: 'jugando', guardadas: 0, fuego: TIEMPOS.fuego * PULSOS });
  });

  const enLaParrilla = (p: Partida, n: number) => llevar(p, n, 136.5, p.escena.terrazas[9]!.techo);
  it('el fuego sigue hasta que llegan todos', () => {
    const p = con(2);
    enLaParrilla(p, 0);
    llevar(p, 1, 131, p.escena.terrazas[9]!.techo);
    cuerpo(p, 1).inmune = 9999;
    Object.assign(p.jugadores[0]!, { lleva: 2, cruzo: 2 });
    expect(correr(p, 12)).not.toContainEqual({ t: 'fase', fase: 'gano' });
    expect(p.fuego / PULSOS).toBeCloseTo(TIEMPOS.fuego - 12, 1);
    enLaParrilla(p, 1);
    correr(p, 0.1);
    expect(p).toMatchObject({ fase: 'gano', guardadas: 2, faltaron: [] });
    expect(p.estrellas()).toBe(1);
    expect(p.premios.map((x) => x.n).sort()).toEqual([0, 1]);
  });

  it('si se apaga con uno en la parrilla ganan, pero sin la tercera estrella', () => {
    const p = con(2);
    enLaParrilla(p, 0);
    p.guardadas = 500;
    correr(p, 0.1);
    p.fuego = 5;
    correr(p, 0.2);
    expect(p).toMatchObject({ fase: 'gano', faltaron: [1] });
    expect(p.estrellas()).toBe(2);
  });

  it('hay un premio para cada uno, también con diez y sin que haya pasado nada', () => {
    const p = con(10);
    expect(repartirPremios(p.jugadores)).toHaveLength(10);
  });

  it.each([1, 2, 3])('con %i se puede terminar, y sobra fuego aunque tarden el doble que los pilotos', (gente) => {
    const p = con(gente);
    jugarSolos(p, TIEMPOS.fuego);
    expect(p.fase).toBe('gano');
    expect(p.estrellas()).toBeGreaterThanOrEqual(2);
    expect(p.fuego / PULSOS).toBeGreaterThan(TIEMPOS.fuego * 0.4);
  }, 30_000);
});

describe('los obstáculos', () => {
  it('la chapa aguanta un ratito, se cae y vuelve', () => {
    const p = con(1);
    const chapa = p.escena.chapas[0]!;
    llevar(p, 0, 36.3, chapa.techo);
    p.jugadores[0]!.firme = { x: 31, y: p.escena.terrazas[PARED]!.techo };
    correr(p, 0.4);
    expect(cuerpo(p, 0).y).toBe(chapa.techo);
    correr(p, 0.6);
    expect(cuerpo(p, 0).y).toBeLessThan(chapa.techo - 0.5);
    correr(p, 3);
    expect(p.escena.pisadas[0]).toBe(-1);
  });

  it('el andamio lleva al que está parado, de costado y para arriba', () => {
    for (const i of [0, 1]) {
      const p = con(1);
      const m = p.escena.moviles[i]!;
      llevar(p, 0, (m.desde + m.hasta) / 2, m.techo);
      correr(p, m.ciclo / 2);
      expect(cuerpo(p, 0).x).toBeCloseTo((m.desde + m.hasta) / 2 + m.dx, 1);
      expect(cuerpo(p, 0).y).toBeCloseTo(m.techo + m.dy, 1);
    }
  });

  it('la reja pasa de a uno mientras otro sostiene, y del otro lado también se abre', () => {
    const cruza = (sostiene: number | null) => {
      const p = con(2);
      const reja = p.escena.reja!;
      llevar(p, 0, sostiene ?? 57, reja.piso);
      llevar(p, 1, 66, reja.piso);
      cuerpo(p, 1).inmune = 999;
      p.mueve(1, 1);
      correr(p, 1);
      return cuerpo(p, 1).x > reja.x;
    };
    const [antes, despues] = con(2).escena.reja!.botones as [number, number];
    expect(cruza(null)).toBe(false);
    expect(cruza(antes)).toBe(true);
    expect(cruza(despues)).toBe(true);
  });

  it('entre dos no se puede pisar el botón y pasar corriendo; solo, sí', () => {
    for (const [gente, pasa] of [[1, true], [2, false]] as const) {
      const p = con(gente);
      const reja = p.escena.reja!;
      llevar(p, 0, reja.botones[0]!, reja.piso);
      correr(p, 0.1);
      cuerpo(p, 0).inmune = 999;
      p.mueve(0, 1);
      correr(p, 2);
      expect(cuerpo(p, 0).x > reja.x).toBe(pasa);
    }
  });

  it('la paloma te revolea y te saca tres; si le caés arriba se va', () => {
    const p = con(1);
    const x = () => palomaEn(p.escena.palomas[0]!, p.escena.tick);
    llevar(p, 0, x() + 0.3);
    p.jugadores[0]!.lleva = 5;
    expect(correr(p, 0.1)).toContainEqual({ t: 'picotazo', n: 0, cuantas: 3, de: 'paloma' });
    expect(p.jugadores[0]!.lleva).toBe(2);
    llevar(p, 0, x(), 4.5);
    cuerpo(p, 0).suelo = false;
    expect(correr(p, 0.5).some((a) => a.t === 'picotazo')).toBe(false);
    expect(p.jugadores[0]!.cuenta.espanto).toBe(1);
  });
});

it.each([1, 2, 4, 10])('con %i apretando cualquier cosa, no se rompe nada', (gente) => {
  let s = 7 + gente;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = con(gente);
  for (let i = 0; i < 9000; i++) {
    const n = Math.floor(azar() * gente);
    if (azar() < 0.2) p.mueve(n, azar() < 0.65 ? 1 : azar() < 0.5 ? 0 : -1);
    if (azar() < 0.2) p.salta(n);
    if (p.fase !== 'jugando') p.empezar();
    p.pulso();
    for (const { cuerpo: c } of p.jugadores) {
      if (!Number.isFinite(c.x + c.y + c.vx + c.vy)) throw Error('número roto');
      if (c.burbuja) continue;
      const adentro = p.escena.terrazas.some((t) => c.x + REGLAS.medio > t.desde + 1e-6 && c.x - REGLAS.medio < t.hasta - 1e-6 && c.y < t.techo - 1e-6);
      if (adentro) throw Error(`adentro de una pared en ${c.x},${c.y} (pulso ${i})`);
      if (c.sobre >= 0 && p.jugadores.find((j) => j.n === c.sobre)?.cuerpo.sobre === c.n) throw Error('torre en círculo');
    }
  }
  expect(p.jugadores).toHaveLength(gente);
}, 20_000);
