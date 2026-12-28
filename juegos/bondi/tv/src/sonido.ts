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

/** Un soplido de ruido filtrado: sirve de motor, de frenada y de gente enojada. */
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

/** Una bocina: dos notas ásperas a la vez. */
const bocina = (en: number, dur: number, vol = 0.07) =>
  [311, 392].forEach((f) => tono(f, dur, { tipo: 'sawtooth', en, vol }));

/** `en` son segundos desde ahora: así suena cuando se lo ve llegar. */
export const sonidos = {
  /** Llegan los cuatro: motor, frenada y bocinazo. */
  llegan: () => {
    ruido(1.5, { freq: 90, hasta: 220, q: 1.2, vol: 0.5, sube: 0.6 });
    ruido(0.5, { freq: 2600, hasta: 900, q: 6, vol: 0.1, en: 1.1 });
    bocina(1.3, 0.14);
    bocina(1.5, 0.3);
  },
  aparece: (en: number, i: number) => tono(330 + i * 45, 0.09, { tipo: 'triangle', hasta: 520 + i * 60, vol: 0.13, en }),
  /** El bip de la tarjeta. Cuanto más lleno el bondi, más agudo. */
  tarjeta: (en: number, sentados: number) => tono(780 + sentados * 130, 0.13, { tipo: 'sine', vol: 0.22, en }),
  /** Se sentó el quinto: el próximo no entra. */
  lleno: (en: number) => notas([415, 392], 0.16, 0.26, 0.1, en),
  rechazada: (en: number) => [0, 0.17].forEach((d) => tono(210, 0.14, { tipo: 'square', vol: 0.09, en: en + d })),
  /** Todos hablan a la vez, y el chofer se apoya en la bocina. */
  lio: () => {
    ruido(0.8, { freq: 520, hasta: 900, q: 1.4, vol: 0.45, sube: 0.08 });
    [140, 187, 233].forEach((f, i) => tono(f, 0.5, { tipo: 'sawtooth', hasta: f * 1.35, vol: 0.06, en: i * 0.07 }));
    bocina(0.05, 0.6, 0.08);
  },
  baja: (en: number, i: number) => tono(620 - i * 70, 0.12, { tipo: 'triangle', hasta: 240, vol: 0.13, en }),
  golpe: () => {
    tono(130, 0.4, { tipo: 'sine', hasta: 45, vol: 0.45 });
    ruido(0.18, { freq: 260, q: 1, vol: 0.4 });
  },
  capicua: () => notas([784, 988, 1175, 1568], 0.08, 0.24),
  duda: () => notas([440, 415, 440], 0.16, 0.2, 0.09),
  final: () => {
    ruido(2.4, { freq: 650, hasta: 1200, q: 0.6, vol: 0.28, sube: 0.4 });
    notas([523, 659, 784, 1047, 784, 1047], 0.13, 0.3, 0.14);
    bocina(1, 0.12, 0.05);
    bocina(1.2, 0.3, 0.05);
  },
  /** Quedó andando el sonido. */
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
