/**
 * Doscientas partidas por mesa con personas simuladas: juegan como los bots, pero
 * tardan en tocar. Cuida que el juego no se alargue y que las cartas de ataque
 * aparezcan seguido sin decidir solas. Los números de `docs/diseno.md` salen de acá.
 */

import { describe, expect, it } from 'vitest';
import { apuntaBot, pideBot } from './bots.js';
import { esAtaque, type Ataque } from './cartas.js';
import type { EstadoPartida } from './estado.js';
import { acerto, activos, apostables, blancosDe, reducir, type Comando } from './maquina.js';
import { numeros } from './puntos.js';
import { crearRng } from './rng.js';

const PARTIDAS = 200;
/** Lo que tarda una persona en tocar, en ms: de tanto a tanto. */
const TARDA = { elegir: [2_000, 7_000], apuntar: [2_500, 7_500], apostar: [1_500, 5_500] } as const;

/** Las cartas de cada ataque que sacó (o que recibió) cada uno. */
type Cuenta = Map<string, Record<Ataque, number>>;

function jugar(n: number, semilla: string) {
  const azar = crearRng(`gente:${semilla}`);
  const tarda = ([min, max]: readonly [number, number]) => min + azar.siguiente() * (max - min);
  const jugadores = Array.from({ length: n }, (_, i) => ({ id: `j${i}`, nombre: `J${i}`, bot: false }));
  const vacia = (): Cuenta => new Map(jugadores.map((j) => [j.id, { hielo: 0, remolino: 0, mosquito: 0, mapache: 0 }]));
  const saco = vacia();
  const recibio = vacia();
  let robos = 0;
  let quemados = 0;
  let ms = 0;
  let reloj = 0;
  let e: EstadoPartida | null = null;
  let apuestas = 0;
  let aciertos = 0;
  // Desde cuándo está cada uno sin decidir nada, y la vez que más esperó.
  const ultima = new Map<string, number>();
  const espera = new Map(jugadores.map((j) => [j.id, 0]));
  const decide = (id: string, cuando: number) => {
    espera.set(id, Math.max(espera.get(id)!, cuando - (ultima.get(id) ?? cuando)));
    ultima.set(id, cuando);
  };

  const correr = (c: Comando): EstadoPartida => {
    const r = reducir(e, c);
    if (!r.ok) throw new Error(`${c.t}: ${r.motivo}`);
    if (r.estado.paso !== e?.paso) {
      for (const x of r.estado.eventos) {
        if (x.t === 'carta' && esAtaque(x.carta)) saco.get(x.jugador)![x.carta.tipo] += 1;
        if (x.t === 'hielo' || x.t === 'remolino' || x.t === 'mosquito' || x.t === 'mapache') recibio.get(x.jugador)![x.t] += 1;
        if (x.t === 'mapache') robos += 1;
        if (x.t === 'quemado' && x.robando) quemados += 1;
      }
    }
    for (const f of r.efectos) if (f.t === 'agendar') reloj = f.enMs;
    return (e = r.estado);
  };

  let ahora = correr({ t: 'empezar', semilla, jugadores });
  while (ahora.fase !== 'final') {
    if (ahora.fase === 'elegir') {
      const vivos = activos(ahora);
      // Deciden todos antes de que nadie toque.
      const piden = vivos.map((j) => pideBot(ahora, j, azar));
      const tardan = vivos.map(() => tarda(TARDA.elegir));
      vivos.forEach((j, i) => decide(j.id, ms + tardan[i]!));
      // Quien no llegó a apostar antes de que se cierre, prueba en la próxima.
      for (const j of ahora.jugadores) {
        const siguen = apostables(ahora, j);
        const demora = tarda(TARDA.apostar);
        if (siguen.length === 0 || demora > Math.max(...tardan)) continue;
        const suma = (x: (typeof siguen)[number]) => numeros(x.mano).reduce((a, b) => a + b, 0);
        // Seis de cada diez le apuestan al que más números tiene; el resto, a cualquiera o a nadie.
        const alAzar = [...siguen.map((x) => x.id), null];
        const a = azar.siguiente() < 0.6 ? [...siguen].sort((x, y) => suma(y) - suma(x))[0]!.id : azar.elegir(alAzar);
        ahora = correr({ t: 'apostar', jugador: j.id, a });
        decide(j.id, ms + demora);
        apuestas += 1;
      }
      ms += Math.max(...tardan);
      vivos.forEach((j, i) => (ahora = correr({ t: 'pedir', jugador: j.id, otra: piden[i]! })));
    } else if (ahora.fase === 'apuntar') {
      const tiros = ahora.pendientes.filter((p) => p.a === null);
      const demora = new Map<string, number>();
      // Quien tiene dos los tira uno después del otro.
      for (const p of tiros) demora.set(p.de, (demora.get(p.de) ?? 0) + tarda(TARDA.apuntar));
      for (const [id, d] of demora) decide(id, ms + Math.min(reloj, d));
      ms += Math.min(reloj, Math.max(...demora.values()));
      for (const p of tiros) {
        const yo = ahora.jugadores.find((j) => j.id === p.de)!;
        ahora = correr({ t: 'apuntar', jugador: p.de, a: apuntaBot(yo, p, blancosDe(ahora, p), azar) });
      }
    } else {
      ms += reloj;
      ahora = correr({ t: 'vencio_fase' });
      if (ahora.fase === 'resumen') aciertos += ahora.jugadores.filter((j) => j.apuesta && acerto(ahora, j.apuesta)).length;
    }
  }
  const orden = [...ahora.jugadores].sort((a, b) => b.total - a.total);
  return { minutos: ms / 60_000, rondas: ahora.ronda, gana: orden[0]!.id, ventaja: orden[0]!.total - orden[1]!.total, saco, recibio, robos, quemados, apuestas, aciertos, espera: promedio([...espera.values()]) / 1000 };
}

type Partida = ReturnType<typeof jugar>;

const promedio = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const total = (c: Cuenta, tipos: readonly Ataque[]) => [...c].map(([id, x]) => ({ id, n: tipos.reduce((a, t) => a + x[t], 0) }));

/** Cuántas veces gana quien más tuvo de esas cartas. Si empatan varios, se reparte. */
function ganaElDeMas(partidas: Partida[], de: 'saco' | 'recibio', tipos: readonly Ataque[]): number {
  return promedio(
    partidas.map((p) => {
      const cuantas = total(p[de], tipos);
      const max = Math.max(...cuantas.map((x) => x.n));
      const punta = cuantas.filter((x) => x.n === max);
      return punta.some((x) => x.id === p.gana) ? 1 / punta.length : 0;
    }),
  );
}

const NUEVAS = ['mosquito', 'mapache'] as const;
const VIEJAS = ['hielo', 'remolino'] as const;

describe('doscientas partidas con gente que tarda en tocar', () => {
  it.each([
    [2, 4, 6],
    [4, 5.5, 7],
    [6, 6, 8],
    [10, 7.5, 9.5],
  ])('de a %i duran entre %d y %d minutos, y los ataques aparecen sin decidir solos', (n, desde, hasta) => {
    const partidas = Array.from({ length: PARTIDAS }, (_, s) => jugar(n, `${n}:${s}`));
    const minutos = promedio(partidas.map((p) => p.minutos));
    const porPartida = (t: Ataque) => partidas.map((p) => total(p.saco, [t]).reduce((a, x) => a + x.n, 0));
    const pct = (x: number) => `${Math.round(x * 100)}%`;

    console.log(
      `${n} personas: ${minutos.toFixed(1)} min, ${promedio(partidas.map((p) => p.rondas)).toFixed(1)} rondas · ` +
        [...VIEJAS, ...NUEVAS].map((t) => `${t} ${promedio(porPartida(t)).toFixed(1)}`).join(', ') +
        ` · robos que queman ${pct(partidas.reduce((a, p) => a + p.quemados, 0) / partidas.reduce((a, p) => a + p.robos, 0))}` +
        ` · gana quien más saca ${pct(ganaElDeMas(partidas, 'saco', NUEVAS))} (hielo y remolino ${pct(ganaElDeMas(partidas, 'saco', VIEJAS))})` +
        `, quien más recibe ${pct(ganaElDeMas(partidas, 'recibio', NUEVAS))}, al azar ${pct(1 / n)}` +
        ` · peor espera ${promedio(partidas.map((p) => p.espera)).toFixed(0)} s, apuestas ${promedio(partidas.map((p) => p.apuestas / n)).toFixed(1)} por persona, aciertan ${pct(promedio(partidas.map((p) => p.aciertos)) / promedio(partidas.map((p) => p.apuestas)))}` +
        ` · primero a segundo ${promedio(partidas.map((p) => p.ventaja)).toFixed(0)} puntos`,
    );

    expect(minutos).toBeGreaterThan(desde);
    expect(minutos).toBeLessThan(hasta);
    for (const t of NUEVAS) {
      expect(promedio(porPartida(t))).toBeGreaterThan(1.5);
      expect(porPartida(t).filter((x) => x > 0).length / PARTIDAS).toBeGreaterThan(0.85);
    }
    // Sacar más ayuda, pero lejos de alcanzar para ganar.
    expect(ganaElDeMas(partidas, 'saco', NUEVAS)).toBeLessThan(1 / n + 0.2);
  });
});
