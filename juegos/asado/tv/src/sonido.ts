/**
 * Efectos sintetizados: sin archivos que cargar ni licencias. El navegador no deja
 * sonar nada hasta que alguien toque esta pantalla o apriete una tecla, salvo que
 * se haya llegado con un clic desde la portada.
 */

import { useEffect, useState } from 'react';

let ctx: AudioContext | null = null;
let salida: AudioNode | null = null;

function activarSonido(): void {
  // Hay teles viejas sin Web Audio: ahí no hay nada que encender.
  if (typeof AudioContext === 'undefined') return;
  ctx ??= new AudioContext();
  salida ??= conTope(ctx);
  void ctx.resume();
}

/** Con diez saltando a la vez los sonidos se suman y saturan: acá se emparejan. */
function conTope(audio: AudioContext): AudioNode {
  const tope = audio.createDynamicsCompressor();
  tope.threshold.value = -20;
  tope.ratio.value = 12;
  tope.attack.value = 0.002;
  tope.release.value = 0.15;
  const volumen = audio.createGain();
  volumen.gain.value = 0.5;
  tope.connect(volumen).connect(audio.destination);
  return tope;
}

function tono(freq: number, dur: number, opts: { tipo?: OscillatorType; hasta?: number; vol?: number; en?: number } = {}) {
  if (!ctx || !salida || ctx.state !== 'running') return;
  const t = ctx.currentTime + (opts.en ?? 0);
  const osc = ctx.createOscillator();
  const gan = ctx.createGain();
  osc.type = opts.tipo ?? 'square';
  osc.frequency.setValueAtTime(freq, t);
  if (opts.hasta) osc.frequency.exponentialRampToValueAtTime(opts.hasta, t + dur);
  gan.gain.setValueAtTime(opts.vol ?? 0.08, t);
  gan.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gan).connect(salida);
  osc.start(t);
  osc.stop(t + dur);
}

let siseo: AudioBuffer | null = null;

/** Un soplido de ruido filtrado: de acá salen las alas, las chapas y el fuego. */
function ruido(dur: number, opts: { freq: number; hasta?: number; q?: number; vol?: number; en?: number }) {
  if (!ctx || !salida || ctx.state !== 'running') return;
  if (siseo === null) {
    // Un segundo de ruido alcanza para todos: cada uno arranca en otro lugar.
    siseo = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const datos = siseo.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + (opts.en ?? 0);
  const fuente = ctx.createBufferSource();
  fuente.buffer = siseo;
  fuente.loop = true;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.Q.value = opts.q ?? 1;
  filtro.frequency.setValueAtTime(opts.freq, t);
  if (opts.hasta) filtro.frequency.exponentialRampToValueAtTime(opts.hasta, t + dur);
  const gan = ctx.createGain();
  gan.gain.setValueAtTime(opts.vol ?? 0.2, t);
  gan.gain.exponentialRampToValueAtTime(0.001, t + dur);
  fuente.connect(filtro).connect(gan).connect(salida);
  fuente.start(t, Math.random());
  fuente.stop(t + dur);
}

const notas = (fs: number[], paso: number, dur: number, vol = 0.12, en = 0) =>
  fs.forEach((f, i) => tono(f, dur, { tipo: 'triangle', en: en + i * paso, vol }));

const ultimos = new Map<string, number>();

/** Diez iguales en el mismo instante suenan como uno, no como un ventilador. */
function cadaTanto(cual: string, ms: number, sonar: () => void): void {
  const ahora = performance.now();
  if (ahora - (ultimos.get(cual) ?? -Infinity) < ms) return;
  ultimos.set(cual, ahora);
  sonar();
}

/** Do, re, mi, sol, la y de nuevo: cada empanada que se suma suena un escalón más arriba. */
const ESCALA = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];

export const sonidos = {
  /** Cada persona salta con su nota, para reconocerse sin mirar los nombres. */
  salto: (n: number) => cadaTanto(`salto${n}`, 80, () => tono(230 + n * 22, 0.13, { hasta: 460 + n * 44, vol: 0.05 })),
  soplido: () => cadaTanto('soplido', 90, () => ruido(0.16, { freq: 500, hasta: 1100, q: 1.2, vol: 0.4 })),
  /** Subirse a alguien: más agudo cuanto más alta la torre. */
  cabeza: (alto: number) => cadaTanto('cabeza', 80, () => tono(200 + alto * 90, 0.16, { tipo: 'sine', hasta: 340 + alto * 140, vol: 0.16 })),
  empanada: (lleva: number) =>
    cadaTanto('empanada', 45, () => tono(ESCALA[Math.min(lleva, ESCALA.length) - 1]!, 0.12, { tipo: 'triangle', vol: 0.12 })),
  tira: () => cadaTanto('tira', 60, () => ruido(0.14, { freq: 900, hasta: 2400, q: 1.5, vol: 0.3 })),
  pase: () => notas([988, 1319], 0.05, 0.1, 0.1),
  plaf: () => cadaTanto('plaf', 80, () => ruido(0.09, { freq: 420, hasta: 160, q: 1, vol: 0.4 })),
  guardo: (cuantas: number) => {
    notas([784, 988, 1319, 1568].slice(0, Math.min(4, 2 + Math.floor(cuantas / 4))), 0.06, 0.18, 0.15);
    ruido(0.07, { freq: 3500, q: 2, vol: 0.12 });
  },
  siguio: () => notas([440, 554, 698], 0.07, 0.14, 0.12),
  picotazo: () => {
    tono(1500, 0.12, { tipo: 'sawtooth', hasta: 700, vol: 0.1 });
    tono(1300, 0.14, { tipo: 'sawtooth', hasta: 500, vol: 0.1, en: 0.1 });
  },
  vapor: () => ruido(0.5, { freq: 3800, hasta: 1800, q: 0.7, vol: 0.4 }),
  maceta: () => {
    ruido(0.18, { freq: 1100, hasta: 300, q: 0.8, vol: 0.5 });
    [0.05, 0.11, 0.16].forEach((en, i) => tono(2100 - i * 350, 0.06, { tipo: 'triangle', vol: 0.09, en }));
  },
  espanto: () => [0, 0.07, 0.14, 0.21].forEach((en) => ruido(0.05, { freq: 1500, hasta: 700, q: 1, vol: 0.22, en })),
  cayo: () => cadaTanto('cayo', 120, () => tono(760, 0.5, { tipo: 'triangle', hasta: 130, vol: 0.14 })),
  atras: () => tono(400, 0.3, { tipo: 'sine', hasta: 800, vol: 0.1 }),
  revento: () => {
    ruido(0.06, { freq: 2200, hasta: 700, q: 0.8, vol: 0.4 });
    notas([659, 988], 0.07, 0.16, 0.13, 0.05);
  },
  chapa: () => cadaTanto('chapa', 90, () => [0, 0.08, 0.16].forEach((en) => ruido(0.06, { freq: 2600, hasta: 1500, q: 6, vol: 0.3, en }))),
  rejaSube: () => tono(120, 0.35, { tipo: 'sawtooth', hasta: 300, vol: 0.07 }),
  rejaBaja: () => {
    ruido(0.25, { freq: 700, hasta: 150, q: 0.8, vol: 0.45 });
    tono(160, 0.25, { tipo: 'triangle', hasta: 70, vol: 0.2 });
  },
  soga: () => notas([523, 659, 784, 1047], 0.05, 0.14, 0.12),
  llego: () => notas([784, 988, 1175, 1568], 0.07, 0.18, 0.13),
  todosAbajo: () => notas([392, 370, 349, 294], 0.13, 0.22, 0.14),
  /** Queda poco fuego: chisporrotea una vez, y después cuenta los últimos segundos. */
  pocoFuego: () => {
    ruido(0.7, { freq: 3200, hasta: 900, q: 0.7, vol: 0.2 });
    notas([659, 523], 0.16, 0.2, 0.14);
  },
  tic: () => tono(1000, 0.06, { vol: 0.06 }),
  /** Tres, dos, uno. */
  cuenta: () => tono(440, 0.16, { vol: 0.09 }),
  ya: () => tono(880, 0.5, { vol: 0.1 }),
  /** Una nota más por estrella. */
  gano: (estrellas: number) => {
    notas([523, 659, 784, 1047, 784, 1047, 1319], 0.13, 0.3, 0.14);
    notas([1319, 1568, 2093].slice(0, estrellas), 0.22, 0.35, 0.12, 1);
  },
  perdio: () => {
    ruido(1.4, { freq: 2600, hasta: 300, q: 0.6, vol: 0.25 });
    notas([440, 415, 392, 330], 0.22, 0.35, 0.14);
  },
  entra: () => notas([659, 880], 0.07, 0.12, 0.08),
  /** Que se oiga que quedó andando. */
  prendido: () => notas([880, 1320], 0.07, 0.12, 0.06),
};

/** Enciende el sonido apenas se pueda. `true` mientras siga mudo, para avisarlo. */
export function useSonido(): boolean {
  const [mudo, setMudo] = useState(false);

  useEffect(() => {
    activarSonido();
    const audio = ctx;
    if (!audio) return;
    let conToque = false;
    const mirar = () => {
      setMudo(audio.state !== 'running');
      if (audio.state === 'running' && conToque) {
        conToque = false;
        sonidos.prendido();
      }
    };
    const tocar = () => {
      if (audio.state === 'running') return;
      conToque = true;
      activarSonido();
    };
    // Arrancar tarda un instante: se mira después, para no mostrar el aviso de gusto.
    const luego = setTimeout(mirar, 400);
    audio.addEventListener('statechange', mirar);
    window.addEventListener('click', tocar);
    window.addEventListener('keydown', tocar);
    return () => {
      clearTimeout(luego);
      audio.removeEventListener('statechange', mirar);
      window.removeEventListener('click', tocar);
      window.removeEventListener('keydown', tocar);
    };
  }, []);

  return mudo;
}
