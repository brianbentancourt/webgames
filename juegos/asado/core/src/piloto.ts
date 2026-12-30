/**
 * Juega solo, para probar y para calibrar: prueba con la física qué pasaría si saltara,
 * corriera o esperara, y elige lo que lo deja más lejos sin caerse.
 */

import { REGLAS, avanzar, palomaEn, tocar, type Cuerpo, type Direccion, type Escena } from './fisica.js';
import { TANQUES } from './terraza.js';

export interface Orden {
  dir: Direccion;
  salta: boolean;
}

export const copiarEscena = (e: Escena): Escena => ({
  ...e,
  pisadas: [...e.pisadas],
  espantadas: [...e.espantadas],
  muros: e.muros.map((m) => ({ ...m, cajon: { ...m.cajon } })),
  reja: e.reja === null ? null : { ...e.reja },
});

/** [para dónde, en qué pulso salta (-1 nunca), cuántos pulsos sigue antes de frenar] */
const PLANES: [Direccion, number, number][] = [
  [1, -1, 60], [1, 0, 60], [1, 4, 60], [1, 9, 60], [1, 0, 22], [1, 0, 32], [1, -1, 8], [0, -1, 0], [0, 0, 0], [-1, -1, 18], [-1, 0, 25],
];
const HORIZONTE = 58;

function mirarAdelante(c: Cuerpo, e: Escena): Orden {
  let mejor: { puntos: number; plan: [Direccion, number, number] } = { puntos: -Infinity, plan: PLANES[7]! };
  for (const plan of PLANES) {
    const [dir, salto, hasta] = plan;
    const yo = { ...c, sobre: -1 };
    const mundo = copiarEscena(e);
    let puntos = 0;
    for (let i = 0; i < HORIZONTE; i++) {
      yo.dir = i < hasta ? dir : 0;
      if (i === salto) tocar(yo);
      for (const s of avanzar([yo], mundo)) if (s.t === 'picotazo') puntos -= 12;
      if (yo.y < 1.5) break;
    }
    if (yo.y < 1.5) puntos -= 100;
    // Terminar en el aire puede ser una caída que todavía no se ve.
    else if (!yo.suelo) puntos -= yo.vy < -6 ? 60 : 4;
    puntos += yo.x - c.x - (salto >= 0 ? 0.05 : 0);
    if (puntos > mejor.puntos + 0.01) mejor = { puntos, plan };
  }
  return { dir: mejor.plan[2] === 0 ? 0 : mejor.plan[0], salta: mejor.plan[1] === 0 };
}

const rumbo = (desde: number, hasta: number, margen = 0.15): Direccion => (hasta - desde > margen ? 1 : hasta - desde < -margen ? -1 : 0);

/** Para dónde ir si quiere guardar, o `null` si no hay tanque a mano. Se pasa con el envión y vuelve, como cualquiera. */
export function irAlTanque(x: number, lleva: number, cerrado: number, suelo: boolean): Direccion | null {
  const t = lleva === 0 || !suelo ? undefined : TANQUES.find((t, i) => i > cerrado && x > t - 0.8 && x < t + 3);
  return t === undefined ? null : rumbo(x, t, 0.8);
}

/** Qué aprieta uno ahora. `puesto` es su lugar en el grupo: los primeros hacen de base. */
export function pilotear(c: Cuerpo, todos: readonly Cuerpo[], puesto: number, e: Escena): Orden {
  const enPie = todos.filter((o) => !o.burbuja);
  if (c.burbuja) {
    const otro = enPie.filter((o) => o.suelo).sort((p, q) => Math.abs(p.x - c.x) - Math.abs(q.x - c.x))[0];
    if (otro === undefined) return { dir: 0, salta: c.y < 5 && e.tick % 25 === 0 };
    return { dir: rumbo(c.x, otro.x, 0.4), salta: c.y < otro.y + 0.4 && e.tick % 18 === 0 };
  }
  const solo = todos.length === 1;

  const muro = e.muros.find((m) => {
    const t = e.terrazas[m.terraza - 1]!;
    return c.x > t.desde + 0.6 && c.x < t.hasta && c.y < e.terrazas[m.terraza]!.techo - 0.01;
  });
  if (muro !== undefined && !muro.soga) return enLaPared(c, todos, puesto, e, muro.terraza, solo);
  if (muro !== undefined) return { dir: 1, salta: muro.cajon.alto > 0 && c.suelo };

  if (e.reja !== null && c.x < e.reja.x && Math.abs(c.y - e.reja.piso) < 3 && c.x > e.terrazas[5]!.desde) {
    const { reja } = e;
    const [cerca, lejos] = [reja.botones[0]!, reja.botones[1]!];
    if (solo) {
      const alcanza = reja.queda > 0 && (reja.x + 0.6 - c.x) / REGLAS.velocidad < reja.queda / 60;
      if (!alcanza && c.suelo && c.x < cerca + 0.5) return { dir: rumbo(c.x, cerca), salta: false };
      if (!alcanza && c.suelo) return { dir: -1, salta: false };
    } else {
      // Sostiene el que tenga el puesto más bajo de los que siguen de este lado.
      const deAca = todos.filter((o) => !o.burbuja && o.x < reja.x && o.x > cerca - 1.5);
      const sostiene = !enPie.some((o) => Math.abs(o.x - lejos) < 0.8 && o.suelo) && deAca[0]?.n === c.n;
      if (sostiene) return { dir: rumbo(c.x, cerca), salta: false };
    }
  }
  if (e.reja !== null && !solo && c.x > e.reja.x && c.x < e.reja.botones[1]! + 1) {
    // Del otro lado, el primero que pasa sostiene hasta que pasen todos.
    const faltan = enPie.some((o) => o.x < e.reja!.x && o.x > e.reja!.x - 16);
    const yaHay = enPie.some((o) => o.n !== c.n && o.n < c.n && Math.abs(o.x - e.reja!.botones[1]!) < 0.8);
    if (faltan && !yaHay) return { dir: rumbo(c.x, e.reja.botones[1]!), salta: false };
  }
  return mirarAdelante(c, e);
}

function enLaPared(c: Cuerpo, todos: readonly Cuerpo[], puesto: number, e: Escena, terraza: number, solo: boolean): Orden {
  const pared = e.terrazas[terraza]!;
  const piso = e.terrazas[terraza - 1]!;
  const lugar = pared.desde - 0.5;
  const muro = e.muros.find((m) => m.terraza === terraza)!;
  if (solo) {
    const puesto = muro.cajon.x > pared.desde - 0.55;
    // Si quedó del lado de la pared, vuelve por arriba del cajón para empujarlo.
    if (!puesto && c.x > muro.cajon.x - 0.8 && (c.y > piso.techo + 0.2 || c.x > muro.cajon.x)) return { dir: -1, salta: c.suelo && c.y < piso.techo + 0.2 && c.x < muro.cajon.x + 1.6 };
    return { dir: 1, salta: c.suelo && puesto };
  }
  const presentes = todos.filter((o) => !o.burbuja && o.x > piso.desde && o.x < pared.desde && o.y < pared.techo);
  const mio = presentes.findIndex((o) => o.n === c.n);
  const pide = Math.round(pared.techo - piso.techo) - 1;
  if (puesto < 0 || presentes.length < pide || mio >= pide) return { dir: rumbo(c.x, piso.desde + 4.8 + (mio % 3) * 0.4), salta: false };
  if (mio === 0) return { dir: rumbo(c.x, lugar), salta: false };
  const abajo = presentes[mio - 1]!;
  if (c.sobre === abajo.n) return mio === pide - 1 ? { dir: 1, salta: true } : { dir: 0, salta: false };
  const lista = Math.abs(abajo.x - lugar) < 0.4 && abajo.suelo && (mio === 1 || abajo.sobre === presentes[mio - 2]!.n);
  if (!lista) return { dir: rumbo(c.x, lugar - 2.6), salta: false };
  const falta = abajo.x - c.x;
  if (!c.suelo) return { dir: rumbo(c.x, abajo.x), salta: false };
  if (falta < 1.2) return { dir: -1, salta: false };
  return { dir: 1, salta: falta < 2.4 };
}

/** Si le conviene tirar: una paloma adelante o alguien en la burbuja. */
export const tiraria = (c: Cuerpo, lleva: number, todos: readonly Cuerpo[], e: Escena): boolean =>
  lleva > 0 && !c.burbuja &&
  (e.palomas.some((p, i) => e.espantadas[i]! <= e.tick && Math.abs(p.y - c.y) < 3 && palomaEn(p, e.tick) - c.x > 0.5 && palomaEn(p, e.tick) - c.x < 6) ||
    todos.some((o) => o.burbuja && Math.hypot(o.x - c.x, o.y - c.y) < 7));

/** La paloma más cercana, para las capturas. */
export const hayPaloma = (e: Escena, x: number) => e.palomas.some((p, i) => e.espantadas[i]! <= e.tick && Math.abs(palomaEn(p, e.tick) - x) < 2);
