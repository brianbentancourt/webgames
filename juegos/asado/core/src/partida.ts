/** Las reglas de la terraza. No sabe de red ni de relojes: cada `pulso()` es un sesentavo de segundo. */

import { DT, PULSOS, REGLAS, VISTA, avanzar, nuevoCuerpo, tocar, type Cuerpo, type Direccion, type Escena } from './fisica.js';
import { TIRO, centroPaloma, choca, elegir, pega, volar, type Blanco, type Tiro } from './tiro.js';
import { PARRILLA, TANQUES, VUELTAS, ajustarCajon, armarEmpanadas, armarEscena, type Punto } from './terraza.js';

const seg = (s: number) => Math.round(s * PULSOS);

export const TIEMPOS = {
  fuego: 100,
  /** Lo que se come del fuego que caigan todos. */
  multa: 10,
  /** Cuánto se espera en la burbuja si nadie la revienta, según cuántos juegan. */
  burbuja: { solo: 2.2, dos: 5, mas: 12 },
  /** Recién caído no se revienta: que se vea la burbuja. */
  reciente: 0.7,
  /** Fuera de la pantalla, hasta pasar a burbuja. */
  atras: 2.5,
  /** Lo que hay que quedarse quieto en el tanque para guardar. */
  guardar: 0.6,
} as const;

/**
 * Qué pide cada estrella, contra las empanadas que hay. La primera es por llegar. La segunda
 * deja aire para tirar algunas y para que te saquen otras. La
 * tercera pide más de las que hay: guardando siempre no alcanza, alguien se la tiene que jugar.
 */
export const ESTRELLAS = [0, 0.8, 1.6] as const;

/** Las que se te caen si te agarra una paloma. */
const PICOTAZO = 3;
/** Hasta dónde del tanque se puede guardar. */
const ALCANCE = 1.1;

export type FaseTerraza = 'practica' | 'jugando' | 'gano' | 'perdio';

export interface Cuenta {
  banco: number;
  rescato: number;
  comio: number;
  cayo: number;
  perdio: number;
  salto: number;
  /** Lo que ganó de más por no guardar. */
  jugo: number;
  espanto: number;
  soplo: number;
  floto: number;
  /** Las que le pasó a otro. */
  convido: number;
}

export interface Jugador {
  n: number;
  nombre: string;
  conectado: boolean;
  cuerpo: Cuerpo;
  lleva: number;
  /** Lo que valen de más por no haberlas guardado: una por cada una en cada tanque que pasó. */
  extra: number;
  /** Pulsos quieto en el tanque. */
  guardando: number;
  /** El último tanque que dejó atrás, y el último que dejó atrás cargado: a ese ya no puede volver. */
  cruzo: number;
  cerrado: number;
  llego: boolean;
  /** Pulsos en la burbuja, y fuera de la pantalla. */
  flota: number;
  atras: number;
  /** El último lugar firme que pisó. */
  firme: Punto;
  /** Para qué lado miró por última vez, y desde qué pulso puede volver a tirar. */
  mira: 1 | -1;
  tiraDesde: number;
  /** Cambia cuando aparece en otro lado: la tele no tiene que dibujar el viaje. */
  pasada: number;
  cuenta: Cuenta;
}

export type Aviso =
  | { t: 'cayo' | 'atras' | 'llego'; n: number }
  | { t: 'guardo'; n: number; cuantas: number }
  | { t: 'picotazo'; n: number; cuantas: number; de: 'paloma' | 'vapor' | 'maceta' }
  /** Pasó de largo cargado: ahora lo que lleva vale esto. */
  | { t: 'siguio'; n: number; vale: number }
  | { t: 'revento' | 'pase'; n: number; por: number }
  /** La empanada no le pegó a nada. */
  | { t: 'plaf'; n: number }
  | { t: 'perdido'; n: number; tarde: number | null }
  | { t: 'soga'; n: number }
  | { t: 'todos_abajo' }
  | { t: 'fase'; fase: FaseTerraza };

export interface Premio {
  n: number;
  icono: string;
  titulo: string;
  detalle: string;
}

/** Lo que se guardaría ahora. */
export const vale = (j: Pick<Jugador, 'lleva' | 'extra'>) => j.lleva + j.extra;
const SIN_NADA = { lleva: 0, extra: 0, guardando: 0, cruzo: -1, cerrado: -1 };

const sinCuenta = (): Cuenta => ({ banco: 0, rescato: 0, comio: 0, cayo: 0, perdio: 0, salto: 0, jugo: 0, espanto: 0, soplo: 0, floto: 0, convido: 0 });

export class Partida {
  fase: FaseTerraza = 'practica';
  escena: Escena = armarEscena(1);
  jugadores: Jugador[] = [];
  empanadas: Punto[] = [];
  /** Índices de las que siguen ahí. */
  quedan = new Set<number>();
  guardadas = 0;
  fuego = seg(TIEMPOS.fuego);
  /** Desde cuál de las vueltas se sigue si caen todos, o -1. */
  tanque = -1;
  camaraV = 0;
  tiros: Tiro[] = [];
  private ultimoTiro = 0;
  premios: Premio[] = [];
  /** Los que no llegaron antes de que se apagara el fuego. */
  faltaron: number[] = [];

  presentes = () => this.jugadores.filter((j) => j.conectado);
  private enPie = () => this.presentes().filter((j) => !j.cuerpo.burbuja);

  entra(n: number, nombre: string): Jugador {
    const p = this.salida(n);
    const j: Jugador = {
      n, nombre, conectado: true, cuerpo: nuevoCuerpo(n, p.x, p.y), ...SIN_NADA, llego: false, flota: 0, atras: 0, firme: p, mira: 1, tiraDesde: 0, pasada: 0, cuenta: sinCuenta(),
    };
    this.jugadores.push(j);
    if (this.fase === 'practica') this.rearmar();
    else this.cambioLaGente();
    // Llega con la partida andando: baja flotando adonde están todos.
    if (this.fase === 'jugando' && this.presentes().length > 1) this.embolsar(j, this.escena.camara + VISTA.ancho / 3, 9);
    return j;
  }

  sale(n: number): void {
    this.jugadores = this.jugadores.filter((j) => j.n !== n);
    this.cambioLaGente();
  }

  conecta(n: number, conectado: boolean): void {
    const j = this.jugadores.find((x) => x.n === n);
    if (j === undefined) return;
    j.conectado = conectado;
    j.cuerpo.dir = 0;
    this.cambioLaGente();
  }

  mueve(n: number, dir: Direccion): void {
    const j = this.jugadores.find((x) => x.n === n);
    if (j === undefined) return;
    j.cuerpo.dir = dir;
    if (dir !== 0) j.mira = dir;
  }

  salta(n: number): void {
    const j = this.jugadores.find((x) => x.n === n);
    if (j === undefined) return;
    if (j.cuerpo.burbuja) j.cuenta.soplo += 1;
    tocar(j.cuerpo);
  }

  /** Gasta una de las que lleva. Practicando es gratis: si no, no se podría probar el botón. */
  tira(n: number): void {
    const j = this.jugadores.find((x) => x.n === n);
    const e = this.escena;
    const gratis = this.fase === 'practica';
    if (j === undefined || !j.conectado || j.cuerpo.burbuja || e.tick < j.tiraDesde || (!gratis && (this.fase !== 'jugando' || j.lleva === 0))) return;
    j.tiraDesde = e.tick + TIRO.cada;
    if (!gratis) this.sacar(j, 1);
    const desde = { x: j.cuerpo.x, y: j.cuerpo.y + 0.7 };
    const seVe = (x: number) => x > e.camara - 0.5 && x < e.camara + VISTA.ancho + 0.5;
    const blancos: Blanco[] = [];
    const libre = (id: string) => !this.tiros.some((t) => t.a === id);
    e.palomas.forEach((_, i) => {
      if (e.espantadas[i]! <= e.tick && seVe(centroPaloma(e, i).x) && libre(`paloma${i}`)) blancos.push({ que: 'paloma', id: `paloma${i}`, donde: (s) => centroPaloma(e, i, e.tick + s * PULSOS) });
    });
    for (const { n: otro, cuerpo: c } of this.presentes()) {
      if (otro === n) continue;
      if (c.burbuja && libre(`burbuja${otro}`)) blancos.push({ que: 'burbuja', id: `burbuja${otro}`, donde: (s) => ({ x: c.x + c.vx * s, y: Math.max(REGLAS.burbuja.piso, c.y + Math.max(-REGLAS.burbuja.caida, c.vy) * s) + 0.5 }) });
      else if (!c.burbuja && seVe(c.x)) blancos.push({ que: 'compa', id: `compa${otro}`, donde: (s) => ({ x: c.x + c.vx * s, y: c.y + 0.5 }) });
    }
    const { vuelo, blanco } = elegir(e, desde, j.mira, blancos);
    this.tiros.push({ ...vuelo, id: ++this.ultimoTiro, n, vida: TIRO.dura, paraCompa: blanco === null || blanco.que === 'compa', a: blanco?.id ?? '' });
  }

  /** Le saca algunas, y con ellas lo que valían de más. */
  private sacar(j: Jugador, cuantas: number): number {
    const caen = Math.min(cuantas, j.lleva);
    if (caen > 0) j.extra = Math.floor((j.extra * (j.lleva - caen)) / j.lleva);
    j.lleva -= caen;
    return caen;
  }

  empezar(): Aviso[] {
    if (this.fase === 'jugando' || this.presentes().length === 0) return [];
    this.fase = 'jugando';
    this.rearmar();
    this.empanadas = armarEmpanadas(this.escena, this.presentes().length);
    this.quedan = new Set(this.empanadas.keys());
    return [{ t: 'fase', fase: 'jugando' }];
  }

  /** Cuántas hay que guardar para cada estrella. */
  metas = () => ESTRELLAS.map((e) => Math.ceil(e * this.empanadas.length));
  estrellas = () => (this.fase === 'gano' ? Math.min(this.faltaron.length > 0 ? 2 : 3, this.metas().filter((m) => this.guardadas >= m).length) : 0);

  pulso(): Aviso[] {
    if (this.fase === 'gano' || this.fase === 'perdio') return [];
    const avisos: Aviso[] = [];
    this.moverCamara();
    const cuerpos = this.jugadores.filter((j) => j.conectado).map((j) => j.cuerpo);
    for (const s of avanzar(cuerpos, this.escena)) {
      const j = this.jugadores.find((x) => x.n === s.n)!;
      if (s.t === 'perdido') avisos.push({ t: 'perdido', n: s.n, tarde: s.tarde });
      if (s.t === 'salto') j.cuenta.salto += 1;
      if (s.t === 'espanto') j.cuenta.espanto += 1;
      if (s.t === 'picotazo') {
        const caen = this.sacar(j, PICOTAZO);
        j.cuenta.perdio += caen;
        avisos.push({ t: 'picotazo', n: j.n, cuantas: caen, de: s.de });
      }
      if (s.t !== 'piso' || s.terraza < 0) continue;
      const t = this.escena.terrazas[s.terraza]!;
      j.firme = { x: Math.max(t.desde + 1, Math.min(t.hasta - 1, j.cuerpo.x)), y: t.techo };
      const muro = this.escena.muros.find((m) => m.terraza === s.terraza);
      if (muro !== undefined && !muro.soga) {
        muro.soga = true;
        avisos.push({ t: 'soga', n: j.n });
      }
    }
    for (const j of this.presentes()) this.revisar(j, avisos);
    this.moverTiros(avisos);
    this.revisarBurbujas(avisos);
    if (this.fase === 'jugando') this.revisarFinal(avisos);
    return avisos;
  }

  /** No queda nadie jugando: se apaga el fuego y listo. */
  rendirse(): Aviso[] {
    const avisos: Aviso[] = [];
    this.terminar('perdio', avisos);
    return avisos;
  }

  private salida = (n: number): Punto => ({ x: 1.2 + (n % 5) * 0.95 + (n >= 5 ? 0.45 : 0), y: 3 });

  private rearmar(): void {
    this.escena = armarEscena(Math.max(1, this.presentes().length));
    this.empanadas = [];
    this.quedan.clear();
    this.guardadas = 0;
    this.fuego = seg(TIEMPOS.fuego);
    this.tanque = -1;
    this.camaraV = 0;
    this.tiros = [];
    this.faltaron = [];
    this.premios = [];
    for (const j of this.jugadores) {
      const p = this.salida(j.n);
      Object.assign(j, { ...SIN_NADA, llego: false, flota: 0, atras: 0, firme: p, tiraDesde: 0, cuenta: sinCuenta() });
      this.poner(j, p);
    }
  }

  private cambioLaGente(): void {
    if (this.presentes().length > 0) ajustarCajon(this.escena, this.presentes().length);
  }

  private poner(j: Jugador, { x, y }: Punto): void {
    // El que vuelve tiene un segundo sin palomas.
    j.cuerpo = { ...nuevoCuerpo(j.n, x, y), dir: j.cuerpo.dir, inmune: PULSOS };
    j.flota = 0;
    j.atras = 0;
    j.pasada += 1;
  }

  private embolsar(j: Jugador, x: number, y: number): void {
    const cam = this.escena.camara;
    j.cuerpo = {
      ...nuevoCuerpo(j.n, Math.max(cam + 1, Math.min(cam + VISTA.ancho - 1, x)), y),
      dir: j.cuerpo.dir, vy: REGLAS.burbuja.soplido * 1.6, suelo: false, burbuja: true,
    };
    j.flota = 0;
    j.atras = 0;
    j.pasada += 1;
  }

  /** Sigue al grupo, no al primero ni al último. */
  private moverCamara(): void {
    const e = this.escena;
    const quienes = this.enPie().map((j) => j.cuerpo.x).sort((a, b) => a - b);
    let quiere = e.camara;
    if (quienes.length > 0) {
      const medio = (quienes[(quienes.length - 1) >> 1]! + quienes[quienes.length >> 1]!) / 2;
      quiere = Math.max(0, Math.min(e.ancho - VISTA.ancho, medio + 1.5 - VISTA.ancho / 2));
    }
    const v = Math.max(-9, Math.min(9, (quiere - e.camara) * 3));
    this.camaraV = Math.abs(v) < 0.02 ? 0 : this.camaraV + (v - this.camaraV) * 0.15;
    e.camara += this.camaraV * DT;
  }

  private revisar(j: Jugador, avisos: Aviso[]): void {
    const c = j.cuerpo;
    if (c.burbuja) {
      j.flota += 1;
      j.cuenta.floto += 1;
      // Pasar flotando no es jugársela.
      TANQUES.forEach((_, i) => c.x > this.salidaDe(i) && (j.cruzo = Math.max(j.cruzo, i)));
      return;
    }
    if (this.jugadores.some((o) => o.conectado && o.cuerpo.sobre === j.n)) j.cuenta.banco += 1;

    if (c.y < -1.2) {
      j.cuenta.cayo += 1;
      j.cuenta.perdio += j.lleva;
      Object.assign(j, { lleva: 0, extra: 0, guardando: 0 });
      this.embolsar(j, c.x, REGLAS.burbuja.piso);
      avisos.push({ t: 'cayo', n: j.n });
      return;
    }
    j.atras = c.x < this.escena.camara - REGLAS.medio ? j.atras + 1 : 0;
    if (j.atras > seg(TIEMPOS.atras) && this.enPie().length > 1) {
      // Quedarse atrás no cuesta lo que se lleva: solo se alcanza al resto flotando.
      this.embolsar(j, this.escena.camara + 1, 8);
      avisos.push({ t: 'atras', n: j.n });
      return;
    }
    if (this.fase !== 'jugando') return;

    for (const i of this.quedan) {
      const p = this.empanadas[i]!;
      if (Math.abs(p.x - c.x) > 0.7 || p.y < c.y - 0.3 || p.y > c.y + 1.3) continue;
      this.quedan.delete(i);
      j.lleva += 1;
    }
    if (c.suelo) this.tanque = Math.max(this.tanque, VUELTAS.findIndex((x) => Math.abs(x - c.x) < ALCANCE));
    const tanque = TANQUES.findIndex((x) => Math.abs(x - c.x) < ALCANCE);
    if (tanque > j.cerrado && c.suelo && c.dir === 0 && j.lleva > 0) {
      j.guardando += 1;
      if (j.guardando >= seg(TIEMPOS.guardar)) this.guardar(j, avisos);
    } else j.guardando = 0;
    // Irse de esa terraza cargado es jugársela: valen más, pero en ese tanque ya no se guarda.
    for (let i = j.cruzo + 1; c.suelo && i < TANQUES.length && c.x > this.salidaDe(i); i++) {
      j.cruzo = i;
      if (j.lleva === 0) continue;
      j.extra += j.lleva;
      j.cerrado = i;
      avisos.push({ t: 'siguio', n: j.n, vale: vale(j) });
    }
    if (c.suelo && c.x >= PARRILLA - 1 && !j.llego) {
      j.llego = true;
      this.guardar(j, avisos);
      avisos.push({ t: 'llego', n: j.n });
    }
  }

  /** Pasado esto ya se fue de la terraza del tanque. Los toldos de arriba todavía cuentan como ahí. */
  private salidaDe = (i: number) => this.escena.terrazas.find((t) => t.desde < TANQUES[i]! && TANQUES[i]! < t.hasta)!.hasta + 1.5;

  private guardar(j: Jugador, avisos: Aviso[]): void {
    if (j.lleva === 0) return;
    const cuantas = vale(j);
    this.guardadas += cuantas;
    j.cuenta.comio += cuantas;
    j.cuenta.jugo += j.extra;
    avisos.push({ t: 'guardo', n: j.n, cuantas });
    Object.assign(j, { lleva: 0, extra: 0, guardando: 0 });
  }

  private moverTiros(avisos: Aviso[]): void {
    this.tiros = this.tiros.filter((t) => {
      volar(t);
      if (this.acerto(t, avisos)) return false;
      if (--t.vida > 0 && !choca(this.escena, t)) return true;
      const j = this.jugadores.find((x) => x.n === t.n);
      if (this.fase === 'jugando' && j !== undefined) j.cuenta.perdio += 1;
      avisos.push({ t: 'plaf', n: t.n });
      return false;
    });
  }

  private acerto(t: Tiro, avisos: Aviso[]): boolean {
    const e = this.escena;
    const quien = this.jugadores.find((j) => j.n === t.n);
    const i = e.palomas.findIndex((_, k) => e.espantadas[k]! <= e.tick && pega(t, centroPaloma(e, k)));
    if (i >= 0) {
      e.espantadas[i] = e.tick + seg(REGLAS.paloma.vuelveMs / 1000);
      if (quien !== undefined) quien.cuenta.espanto += 1;
      return true;
    }
    for (const j of this.presentes()) {
      const c = j.cuerpo;
      if (j.n === t.n || !pega(t, { x: c.x, y: c.y + 0.5 })) continue;
      if (c.burbuja) {
        if (quien === undefined || j.flota < seg(TIEMPOS.reciente)) continue;
        this.reventar(j, quien, avisos);
        return true;
      }
      if (!t.paraCompa) continue;
      if (this.fase === 'jugando') {
        j.lleva += 1;
        if (quien !== undefined) quien.cuenta.convido += 1;
        avisos.push({ t: 'pase', n: j.n, por: t.n });
        // El que ya está en la parrilla no la va a llevar a ningún lado.
        if (j.llego) this.guardar(j, avisos);
      }
      return true;
    }
    return false;
  }

  private reventar(j: Jugador, quien: Jugador, avisos: Aviso[]): void {
    const { x, y } = j.cuerpo;
    // Al pie de una pared sin soga sale bajo: desde más arriba se la saltaría sin la torre.
    const pared = this.escena.muros.find((m) => !m.soga && x > this.escena.terrazas[m.terraza - 1]!.desde - 2 && x < this.escena.terrazas[m.terraza]!.desde);
    const tope = pared === undefined ? Infinity : this.escena.terrazas[pared.terraza - 1]!.techo + 0.3;
    // De lejos se lo puede reventar arriba de un hueco: ahí vuelve al lado del que lo rescató.
    const hayPiso = this.escena.terrazas.some((t) => x > t.desde && x < t.hasta) || Math.abs(quien.cuerpo.x - x) < 1.15;
    this.poner(j, hayPiso ? { x, y: Math.min(y, tope) } : { x: quien.firme.x, y: quien.firme.y + 0.5 });
    // Sale en el aire, y puede saltar apenas sale.
    Object.assign(j.cuerpo, { suelo: false });
    this.despegar(j.cuerpo);
    quien.cuenta.rescato += 1;
    avisos.push({ t: 'revento', n: j.n, por: quien.n });
  }

  private revisarBurbujas(avisos: Aviso[]): void {
    const gente = this.presentes().length;
    const enPie = this.enPie();
    if (gente > 1 && enPie.length === 0) {
      const x = this.tanque < 0 ? 1.2 : VUELTAS[this.tanque]! - 0.4;
      const y = this.escena.terrazas.find((t) => t.desde <= x && x <= t.hasta)!.techo;
      this.presentes().forEach((j, i) => {
        this.poner(j, { x: x + (i % 5) * 0.8, y });
        j.firme = { x: j.cuerpo.x, y };
      });
      this.escena.camara = Math.max(0, x - 8);
      this.camaraV = 0;
      if (this.fase === 'jugando') this.fuego = Math.max(0, this.fuego - seg(TIEMPOS.multa));
      avisos.push({ t: 'todos_abajo' });
      return;
    }
    const { solo, dos, mas } = TIEMPOS.burbuja;
    const limite = seg(gente === 1 ? solo : gente === 2 ? dos : mas);
    for (const j of this.presentes()) {
      const c = j.cuerpo;
      if (!c.burbuja) continue;
      const quien = j.flota < seg(TIEMPOS.reciente) ? undefined : enPie.find(({ cuerpo: o }) => Math.abs(o.x - c.x) < 1.15 && Math.abs(o.y - c.y) < 1.25);
      if (quien !== undefined) this.reventar(j, quien, avisos);
      else if (j.flota >= limite) {
        const cerca = [...enPie].sort((a, b) => Math.abs(a.cuerpo.x - c.x) - Math.abs(b.cuerpo.x - c.x))[0];
        this.poner(j, cerca?.firme ?? j.firme);
        j.firme = { x: j.cuerpo.x, y: j.cuerpo.y };
      }
    }
  }

  /** La burbuja atraviesa las terrazas: si se revienta adentro de una, sale por arriba. */
  private despegar(c: Cuerpo): void {
    for (const t of this.escena.terrazas) {
      if (c.x + REGLAS.medio > t.desde && c.x - REGLAS.medio < t.hasta && c.y < t.techo) c.y = t.techo + 0.05;
    }
  }

  private revisarFinal(avisos: Aviso[]): void {
    const todos = this.presentes();
    if (todos.length === 0) return;
    if (todos.every((j) => j.llego)) return this.terminar('gano', avisos);
    // El fuego corre hasta que estén todos. Si se apaga con alguno en la parrilla, se come igual.
    this.fuego -= 1;
    if (this.fuego > 0) return;
    const faltan = todos.filter((j) => !j.llego);
    const alguno = faltan.length < todos.length;
    if (alguno) this.faltaron = faltan.map((j) => j.n);
    this.terminar(alguno ? 'gano' : 'perdio', avisos);
  }

  private terminar(fase: 'gano' | 'perdio', avisos: Aviso[]): void {
    this.fase = fase;
    this.fuego = Math.max(0, this.fuego);
    this.premios = repartirPremios(this.jugadores);
    avisos.push({ t: 'fase', fase });
  }
}

const TITULOS: [clave: keyof Cuenta, icono: string, titulo: string, detalle: (v: number) => string][] = [
  ['rescato', '🫧', 'Quien más rescató', (v) => (v === 1 ? '1 burbuja' : `${v} burbujas`)],
  ['banco', '🧱', 'Quien más bancó', (v) => `${Math.max(1, Math.round(v / PULSOS))} s con alguien arriba`],
  ['convido', '🤝', 'Quien más convidó', (v) => (v === 1 ? 'pasó 1 empanada' : `pasó ${v} empanadas`)],
  ['jugo', '🎲', 'Quien más se la jugó', (v) => `+${v} por no guardar`],
  ['comio', '🥟', 'Quien más guardó', (v) => (v === 1 ? '1 empanada' : `${v} empanadas`)],
  ['perdio', '😭', 'Quien quiso una más', (v) => (v === 1 ? '1 empanada al vacío' : `${v} empanadas al vacío`)],
  ['cayo', '💦', 'Quien más se cayó', (v) => (v === 1 ? '1 porrazo' : `${v} porrazos`)],
  ['espanto', '🐦', 'Quien más palomas espantó', (v) => (v === 1 ? '1 paloma' : `${v} palomas`)],
  ['soplo', '🌬️', 'Quien más sopló', (v) => (v === 1 ? '1 soplido' : `${v} soplidos`)],
  ['floto', '🎈', 'Quien más paseó', (v) => `${Math.max(1, Math.round(v / PULSOS))} s en burbuja`],
  ['salto', '🦘', 'Quien más saltó', (v) => (v === 1 ? '1 salto' : `${v} saltos`)],
];

/** Uno para cada uno, sin repetir título mientras alcancen. */
export function repartirPremios(jugadores: readonly Pick<Jugador, 'n' | 'cuenta'>[]): Premio[] {
  const faltan = [...jugadores];
  const premios: Premio[] = [];
  for (const [clave, icono, titulo, detalle] of TITULOS) {
    const max = Math.max(0, ...jugadores.map((j) => j.cuenta[clave]));
    const i = faltan.findIndex((j) => max > 0 && j.cuenta[clave] === max);
    if (i < 0) continue;
    premios.push({ n: faltan[i]!.n, icono, titulo, detalle: detalle(max) });
    faltan.splice(i, 1);
  }
  for (const { n, cuenta } of faltan) {
    premios.push({ n, icono: '🎉', titulo: 'Puso onda', detalle: cuenta.comio > 0 ? `guardó ${cuenta.comio}` : `${cuenta.salto} saltos` });
  }
  return premios;
}
