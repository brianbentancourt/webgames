/**
 * El tablero, dibujado en un canvas: el patio de arriba con los casilleros, las copas y
 * los macacos parados encima. Mientras caminan reproduce la película que mandó el servidor.
 */

import {
  CASILLEROS, LUGAR, TIEMPOS, UNIONES, aplicar, cara, claseDe, escenaEn,
  type Aspecto, type Escena, type Foto, type Pelicula, type VistaConMesa,
} from '@empujones/core';
import { ALTO as ALTO_MACACO, ANCHO as ANCHO_MACACO, PIES, altoGorro, macaco } from '../../../asado/tv/src/macaco.js';

const LETRA = `ui-rounded, 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif`;
const EMOJI = `'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif`;
const CUERPO_DIBUJO = 80;

type Pincel = CanvasRenderingContext2D;
interface Lugar {
  x: number;
  y: number;
}
const suave = (t: number) => t * t * (3 - 2 * t);
const tramo = (v: number, desde: number, hasta: number) => Math.max(0, Math.min(1, (v - desde) / (hasta - desde)));
const mezcla = (a: Lugar, b: Lugar, t: number): Lugar => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Lo que está pasando ahora. La tele lo dice y le pone ruido. */
export interface Momento {
  escena: Escena | null;
  /** Cuántos casilleros van, si están caminando. */
  paso: number;
  foto: Foto;
}

export function momentoDe(p: Pelicula, ms: number): Momento & { va: number } {
  const { escena, foto, va } = escenaEn(p, ms);
  if (escena?.t !== 'caminan') return { escena, foto, va, paso: 0 };
  const paso = Math.floor(va / TIEMPOS.paso);
  return { escena, foto: aplicar(foto, escena, paso), va, paso };
}

export function crearTablero(tela: HTMLCanvasElement, leer: () => { vista: VistaConMesa; van: number }, alCambiar: (m: Momento) => void): () => void {
  const c = tela.getContext('2d', { alpha: false })!;
  let [W, H, u] = [0, 0, 0];
  let fondo: HTMLCanvasElement | null = null;
  let pedido = 0;
  let clave = '';
  const sellos = new Map<string, HTMLCanvasElement>();

  const enPantalla = (i: number): Lugar => {
    const l = LUGAR[i]!;
    return { x: W * (0.075 + (l.x / 8) * 0.85), y: H * (0.2 + (l.y / 4) * 0.68) };
  };

  const pintarFondo = () => {
    const el = document.createElement('canvas');
    el.width = W;
    el.height = H;
    const d = el.getContext('2d')!;
    d.fillStyle = '#2f6b3c';
    d.fillRect(0, 0, W, H);
    for (let i = 0; i < 420; i++) {
      const s = Math.sin(i * 127.1) * 43758.5;
      const q = Math.sin(i * 311.7) * 43758.5;
      d.fillStyle = i % 2 ? '#387a46' : '#285f35';
      d.fillRect((s - Math.floor(s)) * W, (q - Math.floor(q)) * H, u * 0.05, u * 0.16);
    }
    d.lineCap = 'round';
    for (const [ancho, color] of [[0.42, 'rgba(0,0,0,0.28)'], [0.32, '#d9b98a']] as const) {
      d.strokeStyle = color;
      d.lineWidth = u * ancho;
      d.beginPath();
      for (const [a, b] of UNIONES) {
        const [p, q] = [enPantalla(a), enPantalla(b)];
        d.moveTo(p.x, p.y);
        d.lineTo(q.x, q.y);
      }
      d.stroke();
    }
    for (let i = 0; i < CASILLEROS; i++) {
      const p = enPantalla(i);
      const clase = claseDe(i);
      const disco = (r: number, color: string, dy = 0) => {
        d.fillStyle = color;
        d.beginPath();
        d.ellipse(p.x, p.y + dy, r * u, r * 0.72 * u, 0, 0, 7);
        d.fill();
      };
      disco(0.44, 'rgba(0,0,0,0.35)', u * 0.07);
      disco(0.44, clase === 'caja' ? '#ffcb3d' : clase === 'maldad' ? '#a45cd6' : '#fff6e0');
      disco(0.35, clase === 'caja' ? '#e59b1c' : clase === 'maldad' ? '#6c2f9c' : '#ecdcb8');
      if (clase !== 'liso') emoji(d, clase === 'caja' ? '🎁' : '😈', p.x, p.y, 0.42);
    }
    fondo = el;
  };

  function emoji(d: Pincel, texto: string, x: number, y: number, lado: number): void {
    const k = `${texto}:${lado}`;
    let s = sellos.get(k);
    if (s === undefined) {
      s = document.createElement('canvas');
      s.width = s.height = Math.ceil(lado * u * 1.5);
      const e = s.getContext('2d')!;
      e.font = `${lado * u}px ${EMOJI}`;
      e.textAlign = 'center';
      const m = e.measureText(texto);
      e.fillText(texto, s.width / 2, s.height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      sellos.set(k, s);
    }
    d.drawImage(s, x - s.width / 2, y - s.height / 2);
  }
  const letras = (texto: string, x: number, y: number, alto: number, color: string) => {
    c.font = `900 ${alto * u}px ${LETRA}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = alto * u * 0.28;
    c.strokeStyle = 'rgba(12,14,24,0.9)';
    c.strokeText(texto, x, y);
    c.fillStyle = color;
    c.fillText(texto, x, y);
  };
  const macacoDe = (a: Aspecto): HTMLCanvasElement => {
    const k = `macaco:${a.bicho}:${a.color}:${a.gorro}:${a.detalle}:${a.extra}`;
    let s = sellos.get(k);
    if (s === undefined) sellos.set(k, (s = macaco(a, Math.max(0.3, (u * 0.95) / CUERPO_DIBUJO))));
    return s;
  };

  const medir = () => {
    const caja = tela.parentElement!.getBoundingClientRect();
    const puntos = Math.min(devicePixelRatio || 1, 1920 / Math.max(1, caja.width));
    [W, H] = [Math.max(1, Math.round(caja.width * puntos)), Math.max(1, Math.round(caja.height * puntos))];
    u = Math.min(W / 10.2, H / 6);
    tela.width = W;
    tela.height = H;
    sellos.clear();
    pintarFondo();
  };
  const vigia = new ResizeObserver(medir);
  vigia.observe(tela.parentElement!);
  medir();

  const cuadro = (ahora: number) => {
    pedido = requestAnimationFrame(cuadro);
    const { vista, van } = leer();
    const { jugadores } = vista.mesa;
    const t = vista.tablero!;
    const quieta: Foto = { pos: jugadores.map((j) => j.pos), puntos: jugadores.map((j) => j.puntos), objetos: jugadores.map((j) => j.objetos), copas: t.copas, bananas: t.bananas };
    const m = t.pelicula === null ? { escena: null, foto: quieta, va: 0, paso: 0 } : momentoDe(t.pelicula, van);
    const nueva = `${vista.paso}:${m.escena === null ? -1 : t.pelicula!.escenas.indexOf(m.escena)}:${m.paso}`;
    if (nueva !== clave) {
      clave = nueva;
      alCambiar(m);
    }
    const { escena: s, foto, va } = m;
    const f = s === null ? 0 : va / s.dura;
    const vale = vista.doble ? 2 : 1;

    c.drawImage(fondo!, 0, 0);

    const copa = (i: number, sube = 0, tam = 1) => {
      const p = enPantalla(i);
      const late = 1 + Math.sin(ahora / 260 + i) * 0.06;
      c.fillStyle = `rgba(255,220,90,${0.34 + Math.sin(ahora / 260 + i) * 0.12})`;
      c.beginPath();
      c.arc(p.x, p.y - u * 0.2, u * 0.62 * late * tam, 0, 7);
      c.fill();
      emoji(c, '🏆', p.x, p.y - u * (0.3 + sube) + Math.sin(ahora / 260 + i) * u * 0.05, 0.72);
      if (vale > 1) letras('x2', p.x + u * 0.42, p.y - u * 0.6, 0.3, '#ffcb3d');
    };
    for (const i of foto.bananas) {
      const p = enPantalla(i);
      emoji(c, '🍌', p.x, p.y + u * 0.05, 0.5);
    }
    if (s?.t === 'caminan') {
      // La banana se ve apenas quien la dejó salió de encima.
      for (const b of s.bananas) if (m.paso === 0 && f > 0) emoji(c, '🍌', enPantalla(b.en).x, enPantalla(b.en).y, 0.5);
    }

    /* Dónde está parado cada uno */
    const juntos = new Map<number, number[]>();
    foto.pos.forEach((p, i) => juntos.set(p, [...(juntos.get(p) ?? []), i]));
    const corrido = (p: number, i: number): Lugar => {
      const l = enPantalla(p);
      const g = juntos.get(p) ?? [i];
      if (g.length < 2) return l;
      const a = (Math.max(0, g.indexOf(i)) / g.length) * Math.PI * 2 + 0.5;
      return { x: l.x + Math.cos(a) * u * 0.34, y: l.y + Math.sin(a) * u * 0.2 };
    };
    const lugares = foto.pos.map((p, i) => corrido(p, i));
    const alto = foto.pos.map(() => 0);
    const giro = foto.pos.map(() => 0);

    if (s?.t === 'caminan') {
      const parte = tramo((va % TIEMPOS.paso) / TIEMPOS.paso, 0, 0.85);
      for (const w of s.caminatas) {
        const sigue = w.camino[m.paso];
        if (sigue !== undefined) {
          lugares[w.quien] = mezcla(lugares[w.quien]!, enPantalla(sigue), suave(parte));
          alto[w.quien] = Math.sin(parte * Math.PI) * 0.22;
        } else if (w.freno && m.paso < w.camino.length + 3) giro[w.quien] = Math.sin(ahora / 60) * 0.5;
      }
    }
    if (s?.t === 'guante' && s.camino.length > 0) {
      const k = tramo(f, 0.42, 0.9) * s.camino.length;
      const ruta = [foto.pos[s.a]!, ...s.camino];
      const n = Math.min(Math.floor(k), s.camino.length - 1);
      lugares[s.a] = mezcla(enPantalla(ruta[n]!), enPantalla(ruta[n + 1]!), Math.min(1, k - n));
      if (f > 0.42 && f < 0.9) giro[s.a] = k * 4;
    }
    if (s?.t === 'gancho' && !s.paro) {
      const k = suave(tramo(f, 0.35, 0.85));
      const [a, b] = [lugares[s.de]!, lugares[s.a]!];
      lugares[s.de] = mezcla(a, b, k);
      lugares[s.a] = mezcla(b, a, k);
      alto[s.de] = Math.sin(k * Math.PI) * 0.9;
      alto[s.a] = Math.sin(k * Math.PI) * 0.4;
    }

    for (const i of foto.copas) copa(i);
    if (s?.t === 'nacen') for (const i of s.copas) copa(i, (1 - suave(tramo(f, 0, 0.5))) * 3, tramo(f, 0, 0.5));

    const amontonados = jugadores.length > 6;
    const orden = jugadores.map((_, i) => i).sort((a, b) => lugares[a]!.y - lugares[b]!.y);
    for (const i of orden) {
      const j = jugadores[i]!;
      const { color } = cara(j.aspecto);
      const { x, y } = lugares[i]!;
      const pies = y + u * 0.08;
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.beginPath();
      c.ellipse(x, pies, u * 0.3, u * 0.13, 0, 0, 7);
      c.fill();
      c.strokeStyle = color;
      c.lineWidth = u * 0.055;
      c.stroke();
      const dibujo = macacoDe(j.aspecto);
      const k = (u * 0.82) / CUERPO_DIBUJO;
      c.save();
      c.translate(x, pies - alto[i]! * u);
      if (giro[i] !== 0) {
        c.translate(0, -u * 0.4);
        c.rotate(giro[i]!);
        c.translate(0, u * 0.4);
      }
      c.drawImage(dibujo, (-ANCHO_MACACO / 2) * k, -PIES * k, ANCHO_MACACO * k, ALTO_MACACO * k);
      c.restore();
      const cabeza = pies - alto[i]! * u - (CUERPO_DIBUJO + altoGorro(j.aspecto)) * k;
      if (s?.t === 'preparan' && (s.escudos.includes(i) || s.zapatillas.includes(i))) emoji(c, s.escudos.includes(i) ? '🛡️' : '👟', x, cabeza - u * 0.25 - Math.sin(f * Math.PI) * u * 0.2, 0.7);
      if (vista.fase === 'elegir') emoji(c, j.eligio ? '✅' : j.dormido ? '💤' : '🤔', x, cabeza - u * 0.12, 0.34);
      if (s?.t === 'cobran') {
        const flota = Math.max(u * 0.4, cabeza - u * (0.2 + suave(f) * 0.35));
        const caja = s.cajas.find((q) => q.quien === i);
        if (caja !== undefined) {
          if (caja.objeto === null) letras('mochila llena', x, flota, 0.2, '#fff6e0');
          else emoji(c, OBJETO[caja.objeto], x, flota, 0.62);
        }
        const mal = s.maldades.find((q) => q.para === i);
        if (mal !== undefined) emoji(c, '😈', x, flota, 0.6);
      }
      if (s?.t === 'caminan') {
        const w = s.caminatas.find((q) => q.quien === i)!;
        const paso = w.copas.filter((q) => q < m.paso).at(-1);
        if (paso !== undefined && m.paso - paso < 5) letras(`+${s.vale} 🏆`, x, cabeza - u * 0.25, 0.42, '#ffcb3d');
      }
    }

    // Al final, para que nadie tape un nombre. De a tres o más, uno debajo del otro.
    for (const i of orden) {
      const g = juntos.get(foto.pos[i]!)!;
      const enFila = g.length > 2 && lugares[i]!.x === corrido(foto.pos[i]!, i).x;
      const alto2 = amontonados ? 0.2 : 0.25;
      const p = enFila ? enPantalla(foto.pos[i]!) : lugares[i]!;
      letras(jugadores[i]!.nombre, p.x, p.y + u * (enFila ? 0.5 + g.indexOf(i) * alto2 * 1.1 : 0.35), alto2, enFila ? cara(jugadores[i]!.aspecto).color : '#fff6e0');
    }

    if (s?.t === 'guante' || s?.t === 'gancho') {
      const [a, b] = [corrido(foto.pos[s.de]!, s.de), corrido(foto.pos[s.a]!, s.a)];
      const k = suave(tramo(f, 0, 0.4));
      if (f < 0.45) {
        const p = mezcla(a, b, k);
        if (s.t === 'gancho') {
          c.strokeStyle = '#e8e2d2';
          c.lineWidth = u * 0.06;
          c.beginPath();
          c.moveTo(a.x, a.y - u * 0.4);
          c.lineTo(p.x, p.y - u * 0.4);
          c.stroke();
        }
        emoji(c, s.t === 'guante' ? '🥊' : '🪝', p.x, p.y - u * 0.4 - Math.sin(k * Math.PI) * u * 0.5, 0.8);
      } else if (s.paro) {
        emoji(c, '🛡️', b.x, b.y - u * 0.4, 1);
        letras('¡Lo paró!', b.x, b.y - u * 1.1, 0.4, '#8fd3ff');
      } else if (f < 0.6 && s.t === 'guante') emoji(c, '💥', b.x, b.y - u * 0.4, 1.1);
    }
  };
  pedido = requestAnimationFrame(cuadro);
  return () => {
    cancelAnimationFrame(pedido);
    vigia.disconnect();
  };
}

const OBJETO = { guante: '🥊', gancho: '🪝', banana: '🍌', escudo: '🛡️', zapatillas: '👟' } as const;
