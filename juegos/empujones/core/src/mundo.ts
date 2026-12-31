/** Un pulso del mundo. Modifica el estado en el lugar: corre 60 veces por segundo y nadie mira el anterior. */

import { pensar } from './bots.js';
import { ALTO, ANCHO, REGLAS, pulsos } from './config.js';
import { conParedes, conTablero, elMinijuego, jugando, porPuntos, tieneCarpincho, tienePapa, type Aviso, type EstadoPartida, type Jugador, type MinijuegoId, type Punto, type Rect, type Suceso } from './estado.js';
import { acelerar, adentro, apuntar, aturdir, avanzar, centroDe, contraParedes, contraParrilla, distancia, entre, golpes, radio, separar, volar } from './fisica.js';
import { SUELO_PELOTAZO, armarCarpinchos, armarPelotazo, bondi, carpincho, pelotazo, soltarCarpincho, tirarPelota } from './prestados.js';
import { crearRng, type Rng } from './rng.js';

const { empujon: EMPUJON, paloma: PALOMA, sumo: SUMO, papa: PAPA, manotazo: MANOTAZO, maldades: MALDAD } = REGLAS;

export function cambio(e: EstadoPartida, a: 'tele' | 'todos'): void {
  if (e.cambio !== 'todos') e.cambio = a;
}
export function pasa(e: EstadoPartida, s: Suceso): void {
  e.sucesos.push(s);
}
export function avisar(e: EstadoPartida, i: number, t: Aviso['t'], texto: string): void {
  e.jugadores[i]!.aviso = { n: e.serie++, t, texto };
  cambio(e, 'todos');
}
const nombre = (e: EstadoPartida, i: number) => e.jugadores[i]!.nombre;
export const enPractica = (e: EstadoPartida) => e.fase === 'practica';

/* Armar ------------------------------------------------------------------- */

const alMedio = (w: number, h: number): Rect => ({ x0: (ANCHO - w) / 2, y0: (ALTO - h) / 2, x1: (ANCHO + w) / 2, y1: (ALTO + h) / 2 });

/** Con más gente, más lugar. */
export function sueloPara(m: MinijuegoId, n: number): Rect {
  if (m === 'sumo') return alMedio(13.5 + n * 0.75, 8.4 + n * 0.28);
  if (m === 'papa') {
    // Un poco más abajo que el medio: la papa va arriba de la cabeza y se tiene que ver entera.
    const r = alMedio(12 + n * 0.9, 7.6 + n * 0.3);
    return { ...r, y0: r.y0 + 0.5, y1: r.y1 + 0.5 };
  }
  if (m === 'pelotazo') return SUELO_PELOTAZO;
  return alMedio(15 + n * 0.75, 9.2 + n * 0.23);
}

/** Puntos parejos alrededor del rectángulo, desde el medio de arriba. */
export function ronda(r: Rect, n: number, margen: number): Punto[] {
  const w = r.x1 - r.x0 - 2 * margen;
  const h = r.y1 - r.y0 - 2 * margen;
  return Array.from({ length: n }, (_, i) => {
    let d = (((i + 0.5) / n) * 2 * (w + h) + w / 2) % (2 * (w + h));
    const [x, y] = [r.x0 + margen, r.y0 + margen];
    if (d < w) return { x: x + d, y };
    if ((d -= w) < h) return { x: x + w, y: y + d };
    if ((d -= h) < w) return { x: x + w - d, y: y + h };
    return { x, y: y + h - (d - w) };
  });
}

/** Deja todo listo para arrancar: se usa antes de la práctica y otra vez antes de que cuente. */
export function armar(e: EstadoPartida): void {
  const m = elMinijuego(e);
  const rng = crearRng(`${e.semilla}:${e.revancha}:${e.ronda}:${e.fase}`);
  const n = e.jugadores.length;
  e.suelo = sueloPara(m, n);
  e.borde = null;
  e.van = 0;
  e.caidos = [];
  e.charcos = [];
  e.papas = [];
  e.chorizos = [];
  e.sucesos = [];
  e.proximoChorizo = 0;
  Object.assign(e, { mapa: '', pelotas: [], bondis: [], salen: pulsos(0.8), viaje: 0, carpinchos: [] });
  e.lados = rng.barajar(['n', 's', 'e', 'o', 'n', 's', 'e', 'o'] as const);
  e.mecha = m === 'papa' ? pulsos(0.6) : 0;
  e.mechaEntera = 1;
  const puestos = rng.barajar(e.jugadores.map((_, i) => i));
  const lugares = ronda(e.suelo, n, 1.7);
  e.platos = m === 'manotazo' ? ronda(e.suelo, n, 0.75) : [];
  const medio = centroDe(e.suelo);
  puestos.forEach((i, k) => {
    const j = e.jugadores[i]!;
    // En el manotazo cada uno arranca al lado de su plato.
    const p = m === 'manotazo' ? lugares[i]! : lugares[k]!;
    Object.assign(j, {
      x: p.x, y: p.y, vx: 0, vy: 0, a: Math.atan2(medio.y - p.y, medio.x - p.x),
      en: j.dormido ? 'fuera' : 'pista',
      arranque: 0, recarga: 0, aturdido: 0, patina: 0, vuelve: 0,
      culpa: null, carga: [], guardados: 0, tiempo: 0, inmune: 0, arriba: null,
    });
    // En el desempate los demás miran de arriba.
    if (e.desempate !== null && !e.desempate.includes(i) && !j.dormido) j.en = 'paloma';
    j.mando.toque = 0;
    j.mente = { x: 0, y: 0, repiensa: 0, empuja: e.tick + pulsos(0.8 + rng.siguiente() * 1.5) };
  });
  if (m === 'pelotazo') armarPelotazo(e, rng);
  if (m === 'carpincho') armarCarpinchos(e);
}

/* El pulso ---------------------------------------------------------------- */

export function pulsoDelMundo(e: EstadoPartida): void {
  const rng = crearRng(`${e.semilla}:${e.revancha}:${e.tick}`);
  const m = elMinijuego(e);
  e.tick += 1;
  e.van += 1;
  e.quedan -= 1;
  e.sucesos = [];
  e.cambio = 'nada';

  e.jugadores.forEach((j, i) => manejar(e, j, i, rng));
  pegar(e);
  e.jugadores.filter((j) => j.en !== 'cayendo' && j.en !== 'fuera').forEach(avanzar);

  const enPista = e.jugadores.filter(jugando);
  enPista.forEach((a, i) => enPista.slice(i + 1).forEach((b) => separar(a, b, radio(a) + radio(b))));
  if (conParedes(m)) for (const j of enPista) contraParedes(j, e.suelo);
  charcos(e);

  if (m === 'sumo') sumo(e);
  else if (m === 'papa') papa(e, rng);
  else if (m === 'pelotazo') pelotazo(e);
  else if (m === 'bondi') bondi(e, rng);
  else if (m === 'carpincho') carpincho(e);
  else manotazo(e, rng);
}

function manejar(e: EstadoPartida, j: Jugador, i: number, rng: Rng): void {
  const { mando } = j;
  if (!j.bot) {
    const dormido = e.tick - mando.ultimo > pulsos(REGLAS.dormirse);
    if (dormido !== j.dormido) {
      j.dormido = dormido;
      if (dormido) dormirse(e, j, i);
      else despertar(e, j);
      cambio(e, 'todos');
    }
  }
  if (j.en === 'fuera') return;
  if (j.en === 'cayendo') {
    if (--j.vuelve > 0) return;
    volver(e, j, i);
    return;
  }

  if (j.bot) pensar(e, i, rng);
  const cae = j.maldad === 'al_reves' && e.fase === 'jugando' && e.van < pulsos(MALDAD.alReves) ? -1 : 1;
  const empuje = Math.min(1, Math.hypot(mando.x, mando.y));
  const quieto = empuje < REGLAS.quieto;
  if (!quieto && j.aturdido <= 0 && j.arranque <= 0) j.a = Math.atan2(mando.y * cae, mando.x * cae);
  const v = quieto ? 0 : Math.max(0.45, empuje);
  const quiere = { x: Math.cos(j.a) * v, y: Math.sin(j.a) * v };
  j.recarga = Math.max(0, j.recarga - 1);

  if (j.en === 'paloma') {
    acelerar(j, { x: quiere.x * PALOMA.velocidad, y: quiere.y * PALOMA.velocidad }, 6);
    j.x = entre(j.x, 0.6, ANCHO - 0.6);
    j.y = entre(j.y, 0.8, ALTO - 0.4);
    if (mando.toque >= e.tick && j.recarga <= 0) {
      mando.toque = 0;
      j.recarga = pulsos(PALOMA.recarga);
      if (e.charcos.length >= PALOMA.charcosMax) e.charcos.shift();
      e.charcos.push({ id: e.serie++, x: j.x, y: j.y, de: i, hasta: e.tick + pulsos(PALOMA.charcoDura) });
      pasa(e, { t: 'charco', x: j.x, y: j.y, de: i });
      cambio(e, 'tele');
    }
    return;
  }

  j.aturdido = Math.max(0, j.aturdido - 1);
  j.patina = Math.max(0, j.patina - 1);
  if (j.arranque > 0) {
    // Va derecho y después queda un poco pasado de largo.
    if (--j.arranque === 0) {
      j.vx *= 0.5;
      j.vy *= 0.5;
    }
    return;
  }
  if (mando.toque >= e.tick && j.recarga <= 0 && j.aturdido <= 0) {
    mando.toque = 0;
    if (elMinijuego(e) === 'pelotazo') {
      tirarPelota(e, i);
      return;
    }
    j.a = apuntar(e, i, j.a);
    Object.assign(j, {
      vx: Math.cos(j.a) * EMPUJON.velocidad, vy: Math.sin(j.a) * EMPUJON.velocidad,
      arranque: pulsos(EMPUJON.dura), recarga: pulsos(EMPUJON.recarga),
    });
    pasa(e, { t: 'arranca', x: j.x, y: j.y, quien: i });
    return;
  }
  const rapido = REGLAS.velocidad * (1 - j.carga.length * MANOTAZO.peso) * (tienePapa(e, i) ? PAPA.apuro : 1) * (tieneCarpincho(e, i) ? REGLAS.carpincho.peso : 1) * (j.bot ? 0.9 : 1);
  const { agarre } = REGLAS;
  acelerar(
    j,
    { x: quiere.x * rapido, y: quiere.y * rapido },
    j.aturdido > 0 ? agarre.aturdido : j.patina > 0 || j.maldad === 'jabon' ? agarre.patina : agarre.normal,
  );
}

function pegar(e: EstadoPartida): void {
  const van = golpes(e).map(({ de, a }) => ({ de, a, v: volar(e.jugadores[de]!, e.jugadores[a]!) }));
  const pegaron = new Set(van.map((g) => g.a));
  for (const { de } of van) {
    if (pegaron.has(de)) continue;
    const j = e.jugadores[de]!;
    Object.assign(j, { vx: j.vx * 0.15, vy: j.vy * 0.15, arranque: 0 });
  }
  for (const { de, a, v } of van) {
    const [j, o] = [e.jugadores[de]!, e.jugadores[a]!];
    aturdir(o, v);
    o.culpa = { de, hasta: e.tick + pulsos(EMPUJON.culpa) };
    const pegame = o.maldad === 'pegame' && e.fase === 'jugando';
    if (e.fase === 'jugando') j.stats.empujones += 1;
    if (pegame) {
      o.maldad = null;
      // Con tablero los puntos son copas: se cobra en pasos.
      if (conTablero(e)) j.pasos += MALDAD.pegame;
      else j.puntos += MALDAD.pegame;
    }
    pasa(e, { t: 'golpe', x: (j.x + o.x) / 2, y: (j.y + o.y) / 2, quien: a, de, pegame });
    avisar(e, a, 'me_pegaron', `💥 Te empujó ${j.nombre}`);
    avisar(e, de, 'pegue', pegame ? `📌 ¡Le pegaste a ${o.nombre}! +${MALDAD.pegame}${conTablero(e) ? ' pasos' : ''}` : `👊 ¡Le diste a ${o.nombre}!`);
    soltarCarpincho(e, a);
    pasarPapa(e, de, a);
    soltarChorizos(e, a);
  }
}

/* Caerse, volar y volver --------------------------------------------------- */

/** Perdieron en este pulso: si son varios, comparten el puesto. */
function pierden(e: EstadoPartida, quienes: number[]): void {
  if (quienes.length === 0) return;
  e.caidos.push(quienes);
  cambio(e, 'todos');
}

function caer(e: EstadoPartida, i: number): void {
  const j = e.jugadores[i]!;
  Object.assign(j, { en: 'cayendo', vuelve: pulsos(PALOMA.vuelve), arranque: 0, aturdido: 0, patina: 0 });
}

function volver(e: EstadoPartida, j: Jugador, i: number): void {
  const c = centroDe(e.suelo);
  Object.assign(j, { en: enPractica(e) ? 'pista' : 'paloma', vx: 0, vy: 0, culpa: null, recarga: pulsos(1) });
  if (enPractica(e)) Object.assign(j, c);
  else Object.assign(j, { x: entre(j.x, 1, ANCHO - 1), y: entre(j.y, 1, ALTO - 1) });
  pasa(e, { t: 'vuelve', x: j.x, y: j.y, quien: i });
  cambio(e, 'todos');
}

function dormirse(e: EstadoPartida, j: Jugador, i: number): void {
  if (j.en === 'pista') {
    pasa(e, { t: 'dormido', x: j.x, y: j.y, quien: i });
    soltarChorizos(e, i);
    soltarCarpincho(e, i);
    if (e.fase === 'jugando' && !porPuntos(elMinijuego(e))) pierden(e, [i]);
  }
  // Su papa no desaparece: le toca al que tiene más cerca.
  for (const p of e.papas.filter((x) => x.quien === i)) {
    const otro = masCerca(e, i, (k) => !tienePapa(e, k));
    if (otro !== null) p.quien = otro;
  }
  e.papas = e.papas.filter((p) => p.quien !== i);
  j.en = 'fuera';
}

function despertar(e: EstadoPartida, j: Jugador): void {
  const i = e.jugadores.indexOf(j);
  const perdio = e.caidos.some((g) => g.includes(i)) || (e.desempate !== null && !e.desempate.includes(i));
  j.en = perdio ? 'paloma' : 'pista';
  if (!adentro(e.suelo, j, 0.5)) Object.assign(j, centroDe(e.suelo));
  Object.assign(j, { vx: 0, vy: 0 });
}

function masCerca(e: EstadoPartida, i: number, sirve: (k: number) => boolean): number | null {
  let mejor: number | null = null;
  e.jugadores.forEach((o, k) => {
    if (k === i || !jugando(o) || !sirve(k)) return;
    if (mejor === null || distancia(e.jugadores[i]!, o) < distancia(e.jugadores[i]!, e.jugadores[mejor]!)) mejor = k;
  });
  return mejor;
}

function charcos(e: EstadoPartida): void {
  const antes = e.charcos.length;
  e.charcos = e.charcos.filter((c) => c.hasta > e.tick);
  if (e.charcos.length !== antes) cambio(e, 'tele');
  e.jugadores.forEach((j, i) => {
    if (!jugando(j) || j.patina > 0) return;
    const c = e.charcos.find((x) => distancia(x, j) < PALOMA.charco);
    if (c === undefined) return;
    j.patina = pulsos(PALOMA.resbala);
    // Pisarlo de golpe se siente: sale con lo que traía y un poco más.
    j.vx *= 1.35;
    j.vy *= 1.35;
    j.culpa ??= { de: c.de, hasta: e.tick + pulsos(EMPUJON.culpa) };
    e.jugadores[c.de]!.stats.palomazos += 1;
    pasa(e, { t: 'resbala', x: j.x, y: j.y, quien: i });
  });
}

/* Sumo --------------------------------------------------------------------- */

/** El borde que se cae ahora. Entre los ocho dejan un cuadrado en el que apenas entran dos. */
function bordeDe(e: EstadoPartida, lado: 'n' | 's' | 'e' | 'o'): Rect {
  const entero = sueloPara('sumo', e.jugadores.length);
  const dx = (entero.x1 - entero.x0 - SUMO.queda) / 4;
  const dy = (entero.y1 - entero.y0 - SUMO.queda * 0.8) / 4;
  const s = e.suelo;
  if (lado === 'n') return { ...s, y1: s.y0 + dy };
  if (lado === 's') return { ...s, y0: s.y1 - dy };
  if (lado === 'o') return { ...s, x1: s.x0 + dx };
  return { ...s, x0: s.x1 - dx };
}

export function sinBorde(s: Rect, b: Rect | undefined): Rect {
  if (b === undefined) return s;
  if (b.x0 === s.x0 && b.x1 === s.x1) return b.y0 === s.y0 ? { ...s, y0: b.y1 } : { ...s, y1: b.y0 };
  return b.x0 === s.x0 ? { ...s, x0: b.x1 } : { ...s, x1: b.x0 };
}

function sumo(e: EstadoPartida): void {
  if (!enPractica(e)) {
    if (e.borde !== null && --e.borde.falta <= 0) {
      const b = e.borde.rect;
      e.suelo = sinBorde(e.suelo, b);
      e.borde = null;
      pasa(e, { t: 'derrumbe', ...centroDe(b), borde: b });
      cambio(e, 'tele');
    }
    const desde = e.van - pulsos(SUMO.primero - SUMO.avisa);
    if (e.borde === null && desde >= 0 && desde % pulsos(SUMO.cada) === 0 && e.lados.length > 0) {
      const rect = bordeDe(e, e.lados.shift()!);
      e.borde = { rect, falta: pulsos(SUMO.avisa) };
      pasa(e, { t: 'aviso_borde', ...centroDe(rect) });
      cambio(e, 'tele');
    }
  }

  const caen = e.jugadores.flatMap((j, i) => (jugando(j) && !adentro(e.suelo, j, -0.1) ? [i] : []));
  for (const i of caen) {
    const j = e.jugadores[i]!;
    const de = j.culpa !== null && j.culpa.hasta >= e.tick && j.culpa.de !== i ? j.culpa.de : null;
    if (!enPractica(e)) {
      if (de === null) j.stats.solo += 1;
      else e.jugadores[de]!.stats.tirados += 1;
    }
    pasa(e, { t: 'cayo', x: j.x, y: j.y, quien: i, de });
    avisar(e, i, 'cai', de === null ? '🕳️ ¡Te caíste sin ayuda!' : `🕳️ Te tiró ${nombre(e, de)}`);
    caer(e, i);
  }
  if (!enPractica(e)) pierden(e, caen);
}

/* La papa ------------------------------------------------------------------ */

function papa(e: EstadoPartida, rng: Rng): void {
  const vivos = e.jugadores.flatMap((j, i) => (jugando(j) ? [i] : []));
  if (--e.mecha > 0) return;
  if (e.papas.length === 0) {
    if (vivos.length < 2) return;
    const pocos = e.jugadores.length <= 3;
    const [min, max] = pocos ? PAPA.mechaPocos : PAPA.mecha;
    e.mecha = e.mechaEntera = pulsos(enPractica(e) ? 99 : min + rng.siguiente() * (max - min));
    for (const quien of rng.barajar(vivos).slice(0, Math.ceil(vivos.length / PAPA.cadaCuantos))) {
      e.papas.push({ id: e.serie++, quien, veda: null });
      avisar(e, quien, 'papa', '🥔 ¡La tenés vos! Empujá a alguien');
    }
    pasa(e, { t: 'papas', ...centroDe(e.suelo) });
    return;
  }
  const quienes = e.papas.map((p) => p.quien);
  e.papas = [];
  e.mecha = e.mechaEntera = pulsos(PAPA.respiro);
  for (const i of quienes) {
    const j = e.jugadores[i]!;
    pasa(e, { t: 'explota', x: j.x, y: j.y, quien: i });
    avisar(e, i, 'explote', '💥 ¡Explotó!');
    caer(e, i);
  }
  pierden(e, quienes);
}

function pasarPapa(e: EstadoPartida, de: number, a: number): void {
  const p = e.papas.find((x) => x.quien === de);
  if (p === undefined || tienePapa(e, a)) return;
  if (p.veda !== null && p.veda.quien === a && p.veda.hasta >= e.tick) return;
  p.quien = a;
  p.veda = { quien: de, hasta: e.tick + pulsos(PAPA.veda) };
  if (e.fase === 'jugando') e.jugadores[de]!.stats.papas += 1;
  const o = e.jugadores[a]!;
  pasa(e, { t: 'papa', x: o.x, y: o.y, quien: a, de });
  avisar(e, de, 'zafe', `😮‍💨 Se la pasaste a ${o.nombre}`);
  avisar(e, a, 'papa', `🥔 ¡Te la pasó ${nombre(e, de)}! Empujá a alguien`);
}

/* El manotazo -------------------------------------------------------------- */

function manotazo(e: EstadoPartida, rng: Rng): void {
  const medio = centroDe(e.suelo);
  for (const j of e.jugadores) if (jugando(j)) contraParrilla(j, medio);

  if (--e.proximoChorizo <= 0) {
    const presentes = Math.max(2, e.jugadores.filter(jugando).length);
    e.proximoChorizo = pulsos(1 / (MANOTAZO.salen * presentes));
    if (e.chorizos.length < presentes + 5) salta(e, medio, 1, rng);
  }
  if (e.fase === 'jugando' && e.quedan === pulsos(MANOTAZO.dorado.faltan)) {
    salta(e, medio, MANOTAZO.dorado.vale, rng);
    pasa(e, { t: 'dorado', ...medio });
  }

  e.jugadores.forEach((j, i) => {
    if (!jugando(j)) return;
    if (j.aturdido <= 0 && j.carga.length < MANOTAZO.carga) {
      const c = e.chorizos.find((x) => x.desde <= e.tick && distancia(x, j) < MANOTAZO.alcance);
      if (c !== undefined) {
        e.chorizos = e.chorizos.filter((x) => x !== c);
        j.carga.push(c.vale);
        pasa(e, { t: 'agarra', x: j.x, y: j.y, quien: i });
        cambio(e, 'todos');
      }
    }
    if (j.carga.length > 0 && distancia(j, e.platos[i]!) < MANOTAZO.plato) {
      const vale = j.carga.reduce((a, b) => a + b, 0);
      j.carga = [];
      j.guardados += vale;
      if (e.fase === 'jugando') j.stats.chorizos += vale;
      pasa(e, { t: 'guarda', ...e.platos[i]!, quien: i, vale });
      avisar(e, i, 'guarde', `🌭 ¡Al plato! +${vale}`);
    }
  });
}

/** Un chorizo sale despedido de la parrilla. */
function salta(e: EstadoPartida, medio: Punto, vale: number, rng: Rng): void {
  const a = rng.siguiente() * Math.PI * 2;
  const r = MANOTAZO.parrilla + 0.55 + rng.siguiente() * 0.8;
  e.chorizos.push({ id: e.serie++, x: medio.x + Math.cos(a) * r, y: medio.y + Math.sin(a) * r, vale, desde: e.tick + pulsos(0.2) });
  cambio(e, 'tele');
}

function soltarChorizos(e: EstadoPartida, i: number): void {
  const j = e.jugadores[i]!;
  if (j.carga.length === 0) return;
  const medio = centroDe(e.suelo);
  j.carga.forEach((vale, k) => {
    const a = (k / j.carga.length) * Math.PI * 2 + e.tick;
    const p = { x: entre(j.x + Math.cos(a) * 1.1, e.suelo.x0 + 0.5, e.suelo.x1 - 0.5), y: entre(j.y + Math.sin(a) * 1.1, e.suelo.y0 + 0.5, e.suelo.y1 - 0.5) };
    const d = distancia(p, medio) || 1;
    const minimo = MANOTAZO.parrilla + 0.45;
    if (d < minimo) Object.assign(p, { x: medio.x + ((p.x - medio.x) / d) * minimo, y: medio.y + ((p.y - medio.y) / d) * minimo });
    e.chorizos.push({ id: e.serie++, ...p, vale, desde: e.tick + pulsos(0.5) });
  });
  pasa(e, { t: 'solto', x: j.x, y: j.y, quien: i, cuantos: j.carga.length });
  j.carga = [];
  cambio(e, 'todos');
}

/* Se terminó? -------------------------------------------------------------- */

export function termino(e: EstadoPartida): boolean {
  if (porPuntos(elMinijuego(e))) return e.quedan <= 0;
  if (e.jugadores.filter(jugando).length <= 1) return true;
  return elMinijuego(e) === 'sumo' && e.quedan <= 0;
}

/** Los asientos por puesto, del primero al último. Los que empatan van juntos. */
export function puestos(e: EstadoPartida): number[][] {
  if (porPuntos(elMinijuego(e))) {
    // Al carpincho se lo cuenta en pulsos: en segundos enteros empatarían todos.
    const junto = (j: Jugador) => (elMinijuego(e) === 'carpincho' ? j.tiempo : j.guardados);
    const cuantos = [...new Set(e.jugadores.map(junto))].sort((a, b) => b - a);
    return cuantos.map((n) => e.jugadores.flatMap((j, i) => (junto(j) === n ? [i] : [])));
  }
  const perdieron = new Set(e.caidos.flat());
  const quedan = e.jugadores.flatMap((_, i) => (perdieron.has(i) || e.jugadores[i]!.en === 'fuera' ? [] : [i]));
  // El que ni arrancó, porque su celu callaba, sale último.
  const ausentes = e.jugadores.flatMap((j, i) => (!perdieron.has(i) && j.en === 'fuera' ? [i] : []));
  return [quedan, ...[...e.caidos].reverse(), ausentes].filter((g) => g.length > 0);
}
