/**
 * Efectos sintetizados: sin archivos que cargar ni licencias. El navegador no deja
 * sonar nada hasta que alguien toque esta pantalla o apriete una tecla, salvo que
 * se haya llegado con un clic desde la portada.
 */

import { useEffect, useState } from 'react';

let ctx: AudioContext | null = null;
let salida: AudioNode | null = null;
/** Hasta dónde baja: el parlante de un celular casi no da graves. */
let piso = 0;

/** El celular, cuando es la única pantalla, pone su propia salida. Con `null` se calla. */
export function sonarPor(audio: AudioContext | null, nodo: AudioNode | null): void {
  ctx = audio;
  salida = nodo;
  piso = 200;
}

/** La misma nota, las octavas más arriba que hagan falta. */
function altura(freq: number): number {
  let f = freq;
  while (f < piso) f *= 2;
  return f;
}

function activarSonido(): void {
  // Hay teles viejas sin Web Audio: ahí no hay nada que encender.
  if (typeof AudioContext === 'undefined') return;
  ctx ??= new AudioContext();
  salida ??= ctx.destination;
  void ctx.resume();
}

function tono(freq: number, dur: number, opts: { tipo?: OscillatorType; hasta?: number; vol?: number; en?: number } = {}) {
  if (!ctx || !salida || ctx.state !== 'running') return;
  const t = ctx.currentTime + (opts.en ?? 0);
  const osc = ctx.createOscillator();
  const gan = ctx.createGain();
  osc.type = opts.tipo ?? 'square';
  osc.frequency.setValueAtTime(altura(freq), t);
  if (opts.hasta) osc.frequency.exponentialRampToValueAtTime(altura(opts.hasta), t + dur);
  gan.gain.setValueAtTime(opts.vol ?? 0.08, t);
  gan.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gan).connect(salida);
  osc.start(t);
  osc.stop(t + dur);
}

/** Un soplido de ruido filtrado: sirve de dado, de barro y de tribuna. */
function ruido(dur: number, opts: { freq: number; hasta?: number; q?: number; vol?: number; en?: number; sube?: number }) {
  if (!ctx || !salida || ctx.state !== 'running') return;
  const t = ctx.currentTime + (opts.en ?? 0);
  const muestras = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const datos = muestras.getChannelData(0);
  for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  const fuente = ctx.createBufferSource();
  fuente.buffer = muestras;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.Q.value = opts.q ?? 1;
  filtro.frequency.setValueAtTime(altura(opts.freq), t);
  if (opts.hasta) filtro.frequency.exponentialRampToValueAtTime(altura(opts.hasta), t + dur);
  const gan = ctx.createGain();
  gan.gain.setValueAtTime(0.0001, t);
  gan.gain.exponentialRampToValueAtTime(opts.vol ?? 0.2, t + (opts.sube ?? 0.01));
  gan.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  fuente.connect(filtro).connect(gan).connect(salida);
  fuente.start(t);
}

const notas = (fs: number[], paso: number, dur: number, vol = 0.12, en = 0) =>
  fs.forEach((f, i) => tono(f, dur, { tipo: 'triangle', en: en + i * paso, vol }));

export const sonidos = {
  dado: () => [0, 0.09, 0.2, 0.28, 0.41, 0.5, 0.63, 0.72].forEach((en, i) => ruido(0.05, { freq: 1700 + (i % 3) * 500, q: 4, vol: 0.35, en })),
  sale: () => notas([660, 990], 0.08, 0.14),
  salto: () => tono(190, 0.13, { tipo: 'sine', hasta: 90, vol: 0.35 }),
  barro: () => {
    ruido(0.45, { freq: 700, hasta: 160, q: 2, vol: 0.5 });
    tono(300, 0.5, { tipo: 'sawtooth', hasta: 70, vol: 0.1 });
  },
  pasto: () => notas([523, 784, 1047], 0.07, 0.14),
  /** La tribuna grita: ruido grave que sube y se apaga. */
  hinchada: () => {
    ruido(1.5, { freq: 700, hasta: 1100, q: 0.7, vol: 0.22, sube: 0.25 });
    notas([392, 523], 0.12, 0.2, 0.08);
  },
  largada: () => notas([392, 392, 523, 523, 659, 784], 0.13, 0.2, 0.14),
  meta: () => {
    ruido(2.6, { freq: 650, hasta: 1200, q: 0.6, vol: 0.32, sube: 0.4 });
    notas([523, 659, 784, 1047, 784, 1047], 0.13, 0.3, 0.14);
  },
  moneda: (en = 0) => notas([1319, 1760], 0.06, 0.16, 0.07, en),
  /** Un grito: pasa muy seguido, así que casi no se oye. */
  aliento: () => ruido(0.16, { freq: 900, hasta: 1500, q: 2, vol: 0.12 }),
  trampa: () => tono(420, 0.18, { tipo: 'square', hasta: 210, vol: 0.06 }),
  /** Se cerraron las apuestas. */
  planta: () => notas([880, 1320], 0.07, 0.12, 0.06),
  tic: () => tono(1000, 0.05, { vol: 0.05 }),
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
        sonidos.planta(); // que se oiga que quedó andando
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
