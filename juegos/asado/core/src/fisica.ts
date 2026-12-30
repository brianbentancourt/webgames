/**
 * Cómo se mueve todo. La usan el servidor, que manda, y la tele, que con la misma cuenta
 * adelanta lo que todavía no le llegó: así el dibujo sabe de gravedad, de piso y de torres.
 *
 * Distancias en cuerpos (un personaje mide 1 de alto), con la altura para arriba.
 */

export const PULSOS = 60;
export const PULSO_MS = 1000 / PULSOS;
export const DT = 1 / PULSOS;
export const pulsos = (ms: number) => Math.round(ms / PULSO_MS);

/** Todo lo que se calibra jugando. */
export const REGLAS = {
  velocidad: 5,
  /** Con alguien parado en la cabeza. */
  cargado: 2,
  /** Segundos hasta ir a fondo, y hasta frenar. */
  arranque: 0.07,
  frenada: 0.05,
  /** En el aire se corrige, pero menos. */
  enElAire: 0.6,

  alto: 2.2,
  subida: 0.4,
  bajada: 0.35,

  /** Saltar apenas pasado el borde vale. */
  bordeMs: 160,
  /** Tocar un poco antes de aterrizar, también. */
  antesMs: 120,
  /** Si el pie pega en el filo a esta distancia del techo, sube solo. */
  filo: 0.25,

  /** Medio ancho del cuerpo. */
  medio: 0.38,
  /** Hasta dónde se puede estar corrido sobre una cabeza. */
  cabeza: 0.62,
  soga: 4.5,
  cajon: 2,

  /** Una chapa floja aguanta esto pisada, y tarda esto otro en volver. */
  chapa: { aguantaMs: 550, vuelveMs: 2600 },
  paloma: { empuje: 6, salto: 6.5, rebote: 9, inmuneMs: 1100, vuelveMs: 6000 },

  /** Un caño que larga vapor cada tanto: no se salta, se espera. Antes de salir, avisa. */
  vapor: { avisaMs: 600, saleMs: 1000, medio: 0.35, alto: 3.4 },
  /** Primero se ve la sombra, y después cae. */
  maceta: { avisaMs: 900, caeMs: 500, desde: 9, medio: 0.4 },

  burbuja: { lado: 4, arranque: 9, soplido: 3.4, baja: 5, caida: 1.3, piso: 3, techo: 11.5 },
} as const;

const IMPULSO = (2 * REGLAS.alto) / REGLAS.subida;
const SUBE = (2 * REGLAS.alto) / REGLAS.subida ** 2;
const BAJA = (2 * REGLAS.alto) / REGLAS.bajada ** 2;
const BORDE = pulsos(REGLAS.bordeMs);
const ANTES = pulsos(REGLAS.antesMs);

/** Lo que entra en la pantalla. */
export const VISTA = { ancho: 24, alto: 13.5 } as const;

export interface Terraza {
  desde: number;
  hasta: number;
  techo: number;
}

/** Va y viene entre su lugar y ese lugar más (dx, dy). */
export interface Movil extends Terraza {
  dx: number;
  dy: number;
  /** Segundos de ida y vuelta. */
  ciclo: number;
}

export interface Paloma {
  desde: number;
  hasta: number;
  y: number;
  ciclo: number;
}

/** Vapor o maceta: todo sale del pulso, así la tele los dibuja sin que nadie se los cuente. */
export interface Trampa {
  x: number;
  /** El piso donde está. */
  y: number;
  /** Segundos entre uno y otro, y con cuánto arranca corrido. */
  ciclo: number;
  corrido: number;
}

export interface Muro {
  /** Cuál terraza empieza con esta pared. */
  terraza: number;
  soga: boolean;
  /** Ayuda para cuando no alcanzan para la torre. `alto` 0 es que no hay. */
  cajon: { x: number; alto: number };
}

export interface Reja {
  x: number;
  piso: number;
  /** Uno de cada lado: el que se quedó sosteniendo también tiene que poder pasar. */
  botones: readonly number[];
  /** Pulsos que sigue abierta después de soltar. */
  dura: number;
  /** Pulsos que le quedan abierta. */
  queda: number;
}

export interface Escena {
  terrazas: readonly Terraza[];
  /** Se atraviesan de abajo y se pisan de arriba. Igual que las chapas y los andamios. */
  cornisas: readonly Terraza[];
  chapas: readonly Terraza[];
  /** En qué pulso pisaron cada chapa, o -1. */
  pisadas: number[];
  moviles: readonly Movil[];
  palomas: readonly Paloma[];
  vapores: readonly Trampa[];
  macetas: readonly Trampa[];
  /** Hasta qué pulso anda espantada cada una. */
  espantadas: number[];
  muros: Muro[];
  reja: Reja | null;
  tick: number;
  /** El borde izquierdo de la pantalla: nadie se escapa por el derecho. */
  camara: number;
  ancho: number;
}

/** De 0 a 1 y vuelta, frenando en las puntas. */
const vaiven = (tick: number, ciclo: number) => (1 - Math.cos((tick / PULSOS / ciclo) * 2 * Math.PI)) / 2;
export function movilEn(m: Movil, tick: number): Terraza {
  const f = vaiven(tick, m.ciclo);
  return { desde: m.desde + m.dx * f, hasta: m.hasta + m.dx * f, techo: m.techo + m.dy * f };
}
export const palomaEn = (p: Paloma, tick: number): number => p.desde + (p.hasta - p.desde) * vaiven(tick, p.ciclo);
/** Segundos dentro del ciclo. */
const enCiclo = (t: Trampa, tick: number) => (tick / PULSOS + t.corrido) % t.ciclo;
/** El vapor: `avisa` de 0 a 1 antes de salir, y si está saliendo. */
export function vaporEn(t: Trampa, tick: number): { avisa: number; sale: boolean } {
  const { avisaMs, saleMs } = REGLAS.vapor;
  const falta = t.ciclo - enCiclo(t, tick) - (avisaMs + saleMs) / 1000;
  return { avisa: falta > 0 ? 0 : Math.min(1, -falta / (avisaMs / 1000)), sale: -falta >= avisaMs / 1000 };
}
/** La maceta: qué tan marcada está la sombra, y a qué altura viene, o `null` si todavía no cae. */
export function macetaEn(t: Trampa, tick: number): { avisa: number; y: number | null } {
  const { avisaMs, caeMs, desde } = REGLAS.maceta;
  const falta = t.ciclo - enCiclo(t, tick) - (avisaMs + caeMs) / 1000;
  if (falta > 0) return { avisa: 0, y: null };
  const cae = (-falta - avisaMs / 1000) / (caeMs / 1000);
  return { avisa: Math.min(1, -falta / (avisaMs / 1000)), y: cae < 0 ? null : t.y + desde * (1 - cae * cae) };
}

const AGUANTA = pulsos(REGLAS.chapa.aguantaMs);
const VUELVE = AGUANTA + pulsos(REGLAS.chapa.vuelveMs);
export const chapaFirme = (pisada: number, tick: number) => pisada < 0 || tick - pisada < AGUANTA;
export const ALTO_REJA = 5;

export type Direccion = -1 | 0 | 1;

export interface Cuerpo {
  n: number;
  x: number;
  /** Dónde están los pies. */
  y: number;
  vx: number;
  vy: number;
  dir: Direccion;
  suelo: boolean;
  /** Pulsos desde que dejó el piso. */
  aire: number;
  /** Está en el aire porque saltó, no porque se le acabó la terraza. */
  salto: boolean;
  /** Pulsos que le quedan al toque guardado. */
  pide: number;
  /** En la cabeza de quién está parado, o -1. */
  sobre: number;
  burbuja: boolean;
  /** Pulsos sin que lo toque otra paloma. */
  inmune: number;
}

export type Suceso =
  | { t: 'salto'; n: number; aire: number }
  | { t: 'piso'; n: number; terraza: number }
  | { t: 'espanto'; n: number }
  | { t: 'picotazo'; n: number; de: 'paloma' | 'vapor' | 'maceta' }
  | { t: 'cabeza'; n: number; de: number }
  /** Tocó y no saltó: `tarde` dice cuántos ms después del borde, o null si fue en pleno salto. */
  | { t: 'perdido'; n: number; tarde: number | null };

export const nuevoCuerpo = (n: number, x: number, y: number): Cuerpo =>
  ({ n, x, y, vx: 0, vy: 0, dir: 0, suelo: true, aire: 0, salto: false, pide: 0, sobre: -1, burbuja: false, inmune: 0 });

export function tocar(c: Cuerpo): void {
  if (c.burbuja) c.vy = REGLAS.burbuja.soplido;
  else c.pide = ANTES + 1;
}

const cerca = (a: number, b: number) => Math.abs(a - b) < 0.003;
const encima = (t: Terraza, x: number) => x + REGLAS.medio > t.desde && x - REGLAS.medio < t.hasta;
const hacia = (v: number, a: number, paso: number) => v + Math.max(-paso, Math.min(paso, a - v));

const cajonDe = (e: Escena, { terraza, cajon }: Muro): Terraza | null =>
  cajon.alto === 0 ? null : { desde: cajon.x - 0.5, hasta: cajon.x + 0.5, techo: e.terrazas[terraza - 1]!.techo + cajon.alto };

function paredes(e: Escena): Terraza[] {
  const lista = [...e.terrazas];
  for (const m of e.muros) {
    const c = cajonDe(e, m);
    if (c !== null) lista.push(c);
  }
  if (e.reja !== null && e.reja.queda === 0) lista.push({ desde: e.reja.x - 0.2, hasta: e.reja.x + 0.2, techo: e.reja.piso + ALTO_REJA });
  return lista;
}

/** Corre hasta `x` sin meterse en ninguna pared. Empuja el cajón si está en el piso. */
function correrse(c: Cuerpo, x: number, e: Escena): void {
  const bordeDerecho = Math.min(e.ancho, e.camara + VISTA.ancho) - REGLAS.medio;
  // Al que ya quedó afuera no se lo trae de un tirón: solo no puede seguir.
  x = Math.max(REGLAS.medio, x > c.x ? Math.max(c.x, Math.min(x, bordeDerecho)) : x);
  for (const m of e.muros) {
    const cajon = cajonDe(e, m);
    if (cajon === null || !c.suelo || c.dir === 0 || c.y >= cajon.techo - REGLAS.filo || !encima(cajon, x) || (m.cajon.x - c.x) * c.dir <= 0) continue;
    const piso = e.terrazas[m.terraza - 1]!;
    if (c.y < piso.techo - 0.01) continue;
    m.cajon.x = Math.max(piso.desde + 1.5, Math.min(piso.hasta - 0.5, m.cajon.x + c.dir * REGLAS.cajon * DT));
  }
  for (const t of paredes(e)) {
    if (!encima(t, x) || c.y >= t.techo) continue;
    if (c.vy <= 0 && t.techo - c.y <= REGLAS.filo) {
      c.y = t.techo;
      continue;
    }
    x = c.x < (t.desde + t.hasta) / 2 ? t.desde - REGLAS.medio : t.hasta + REGLAS.medio;
    c.vx = 0;
  }
  c.x = x;
}

function flotar(c: Cuerpo, e: Escena): void {
  const b = REGLAS.burbuja;
  c.vx = hacia(c.vx, c.dir * b.lado, b.arranque * DT);
  c.vy = Math.max(-b.caida, c.vy - b.baja * DT);
  let x = c.x + c.vx * DT;
  // Flotando no se pasa lo que hay que pasar entre todos: ni la pared sin soga ni la reja cerrada.
  const topes = e.muros.filter((m) => !m.soga).map((m) => e.terrazas[m.terraza]!.desde);
  if (e.reja !== null && e.reja.queda === 0) topes.push(e.reja.x - 0.2);
  for (const t of topes) {
    const tope = t - REGLAS.medio - 0.01;
    if (c.x <= tope && x > tope) x = tope;
  }
  c.x = Math.max(e.camara + 1, Math.min(e.camara + VISTA.ancho - 1, x));
  c.y = Math.max(b.piso, Math.min(b.techo, c.y + c.vy * DT));
}

/** Pisarla la espanta; chocarla de costado te revolea. Devuelve si lo revoleó. */
function picotear(c: Cuerpo, e: Escena, sucesos: Suceso[]): boolean {
  const r = REGLAS.paloma;
  for (const [i, p] of e.palomas.entries()) {
    if (e.espantadas[i]! > e.tick) continue;
    const x = palomaEn(p, e.tick);
    if (Math.abs(x - c.x) > 0.72 || c.y > p.y + 0.8 || c.y + 0.95 < p.y) continue;
    if (c.vy < 0 && c.y > p.y + 0.25) {
      e.espantadas[i] = e.tick + pulsos(r.vuelveMs);
      Object.assign(c, { vy: r.rebote, suelo: false, salto: true, sobre: -1 });
      sucesos.push({ t: 'espanto', n: c.n });
      return false;
    }
    if (c.inmune > 0) continue;
    return revolear(c, x, 'paloma', sucesos);
  }
  if (c.inmune > 0) return false;
  const { vapor, maceta } = REGLAS;
  for (const t of e.vapores) {
    if (Math.abs(t.x - c.x) < vapor.medio + REGLAS.medio && c.y < t.y + vapor.alto && c.y > t.y - 1 && vaporEn(t, e.tick).sale) return revolear(c, t.x, 'vapor', sucesos);
  }
  for (const t of e.macetas) {
    const { y } = macetaEn(t, e.tick);
    if (y !== null && Math.abs(t.x - c.x) < maceta.medio + REGLAS.medio && y < c.y + 1 && y + 0.8 > c.y) return revolear(c, t.x, 'maceta', sucesos);
  }
  return false;
}

/** Lo tira para el lado de donde venía. */
function revolear(c: Cuerpo, x: number, de: 'paloma' | 'vapor' | 'maceta', sucesos: Suceso[]): true {
  const r = REGLAS.paloma;
  Object.assign(c, { vx: (c.x < x ? -1 : 1) * r.empuje, vy: r.salto, suelo: false, salto: true, sobre: -1, pide: 0, inmune: pulsos(r.inmuneMs) });
  sucesos.push({ t: 'picotazo', n: c.n, de });
  return true;
}

/** Un pulso de todos. Cambia los cuerpos y la escena, y cuenta lo que pasó. */
export function avanzar(cuerpos: readonly Cuerpo[], e: Escena): Suceso[] {
  const sucesos: Suceso[] = [];
  e.tick += 1;
  e.pisadas.forEach((p, i) => {
    if (p >= 0 && e.tick - p > VUELVE) e.pisadas[i] = -1;
  });
  const antesMoviles = e.moviles.map((m) => movilEn(m, e.tick - 1));
  const moviles = e.moviles.map((m) => movilEn(m, e.tick));
  const de = new Map(cuerpos.map((c) => [c.n, c]));
  const piso = (c: Cuerpo): number => {
    let alto = 0;
    for (let o = de.get(c.sobre); o !== undefined && alto < cuerpos.length; o = de.get(o.sobre)) alto += 1;
    return alto;
  };
  // De abajo para arriba: el de la cabeza va adonde ya fue el que lo lleva.
  const orden = cuerpos.map((c) => ({ c, alto: piso(c), x: c.x })).sort((a, b) => a.alto - b.alto);
  const antes = new Map(orden.map(({ c, x }) => [c.n, x]));

  if (e.reja !== null) {
    const { reja } = e;
    const pisan = cuerpos.some((c) => !c.burbuja && c.suelo && cerca(c.y, reja.piso) && reja.botones.some((b) => Math.abs(b - c.x) < 0.8));
    reja.queda = pisan ? reja.dura : Math.max(0, reja.queda - 1);
  }

  for (const { c } of orden) {
    if (c.burbuja) {
      flotar(c, e);
      continue;
    }
    if (c.inmune > 0) c.inmune -= 1;
    if (c.suelo && c.sobre < 0) {
      // El andamio se lleva al que está parado arriba.
      const i = antesMoviles.findIndex((m) => cerca(m.techo, c.y) && encima(m, c.x));
      if (i >= 0) {
        c.y = moviles[i]!.techo;
        correrse(c, c.x + moviles[i]!.desde - antesMoviles[i]!.desde, e);
      }
    }
    const arriba = cuerpos.find((o) => o.sobre === c.n);

    if (c.sobre >= 0) {
      const base = de.get(c.sobre);
      if (base === undefined || base.burbuja || !base.suelo || Math.abs(base.x - c.x) > REGLAS.cabeza + REGLAS.velocidad * DT) {
        Object.assign(c, { sobre: -1, suelo: false, vy: 0, aire: 0, salto: false });
      } else {
        c.y = base.y + 1;
        correrse(c, c.x + base.x - antes.get(base.n)!, e);
      }
    }

    if (c.pide > 0) {
      if (c.suelo || (!c.salto && c.aire <= BORDE)) {
        sucesos.push({ t: 'salto', n: c.n, aire: c.aire });
        Object.assign(c, { vy: IMPULSO, suelo: false, salto: true, pide: 0, sobre: -1 });
        // Si salta el de abajo, el de arriba sale volando para un costado.
        if (arriba !== undefined) {
          Object.assign(arriba, { sobre: -1, suelo: false, salto: true, vy: 5, vx: arriba.n % 2 ? 4 : -4 });
        }
      } else if (--c.pide === 0) {
        const pasados = c.aire - ANTES - BORDE;
        sucesos.push({ t: 'perdido', n: c.n, tarde: c.salto ? null : Math.max(0, Math.round(pasados * PULSO_MS)) });
      }
    }

    const quiere = c.dir * (arriba !== undefined && c.suelo ? REGLAS.cargado : REGLAS.velocidad);
    const frena = c.dir === 0 || Math.sign(c.vx) === -c.dir;
    const paso = (REGLAS.velocidad / (frena ? REGLAS.frenada : REGLAS.arranque)) * (c.suelo ? 1 : REGLAS.enElAire) * DT;
    c.vx = hacia(c.vx, quiere, paso);
    correrse(c, c.x + c.vx * DT, e);

    if (picotear(c, e, sucesos)) continue;

    const muro = e.muros.find((m) => {
      const t = e.terrazas[m.terraza]!;
      return m.soga && c.y < t.techo && c.y > e.terrazas[m.terraza - 1]!.techo - 0.5 && Math.abs(c.x - (t.desde - REGLAS.medio)) < 0.05;
    });
    if (muro !== undefined && c.dir === 1) {
      const { techo } = e.terrazas[muro.terraza]!;
      Object.assign(c, { y: c.y + REGLAS.soga * DT, vy: 0, suelo: false, salto: false, aire: 0, sobre: -1 });
      if (c.y >= techo) {
        Object.assign(c, { y: techo, x: c.x + 0.1, suelo: true });
        sucesos.push({ t: 'piso', n: c.n, terraza: muro.terraza });
      }
      continue;
    }

    if (c.sobre >= 0) {
      if (Math.abs(de.get(c.sobre)!.x - c.x) <= REGLAS.cabeza) {
        c.aire = 0;
        continue;
      }
      c.sobre = -1;
    }
    const pisos: { t: Terraza; antes: number; chapa: number }[] = [...e.terrazas, ...e.cornisas].map((t) => ({ t, antes: t.techo, chapa: -1 }));
    for (const m of e.muros) {
      const t = cajonDe(e, m);
      if (t !== null) pisos.push({ t, antes: t.techo, chapa: -1 });
    }
    e.chapas.forEach((t, i) => chapaFirme(e.pisadas[i]!, e.tick) && pisos.push({ t, antes: t.techo, chapa: i }));
    moviles.forEach((t, i) => pisos.push({ t, antes: antesMoviles[i]!.techo, chapa: -1 }));
    const pisar = (chapa: number) => {
      if (chapa >= 0 && e.pisadas[chapa]! < 0) e.pisadas[chapa] = e.tick;
    };
    const firme = c.suelo ? pisos.find(({ t }) => cerca(t.techo, c.y) && encima(t, c.x)) : undefined;
    if (firme !== undefined) {
      c.y = firme.t.techo;
      c.aire = 0;
      pisar(firme.chapa);
      continue;
    }

    c.suelo = false;
    c.aire += 1;
    const g = c.vy > 0 ? SUBE : BAJA;
    const y = c.y + c.vy * DT - (g * DT * DT) / 2;
    c.vy -= g * DT;
    if (c.vy <= 0) {
      let donde = -Infinity;
      let chapa = -1;
      for (const p of pisos) {
        if (!encima(p.t, c.x) || c.y < p.antes - 0.001 || y > p.t.techo || p.t.techo <= donde) continue;
        donde = p.t.techo;
        chapa = p.chapa;
      }
      const cabeza = cuerpos.find(
        (o) => o !== c && !o.burbuja && o.suelo && Math.abs(o.x - c.x) <= REGLAS.cabeza && c.y >= o.y + 1 - REGLAS.filo &&
          y <= o.y + 1 && o.y + 1 > donde && !cuerpos.some((q) => q.sobre === o.n),
      );
      if (cabeza !== undefined || donde > -Infinity) {
        Object.assign(c, { y: cabeza ? cabeza.y + 1 : donde, vy: 0, suelo: true, salto: false, aire: 0, sobre: cabeza ? cabeza.n : -1 });
        if (!cabeza) pisar(chapa);
        if (cabeza) sucesos.push({ t: 'cabeza', n: c.n, de: cabeza.n });
        else sucesos.push({ t: 'piso', n: c.n, terraza: e.terrazas.findIndex((t) => t.techo === donde && encima(t, c.x)) });
        continue;
      }
    }
    c.y = y;
  }
  return sucesos;
}
