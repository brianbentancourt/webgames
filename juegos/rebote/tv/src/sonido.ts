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

/** Con diez tanques tirando a la vez los ruidos se suman y saturan: acá se emparejan. */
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

/** Un soplido de ruido filtrado: de acá salen los tiros y las explosiones. */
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

/** Diez tiros en el mismo instante suenan como uno, no como un ventilador. */
function cadaTanto(cual: string, ms: number, sonar: () => void): void {
  const ahora = performance.now();
  if (ahora - (ultimos.get(cual) ?? -Infinity) < ms) return;
  ultimos.set(cual, ahora);
  sonar();
}

export const sonidos = {
  tiro: () =>
    cadaTanto('tiro', 55, () => {
      ruido(0.08, { freq: 1900, hasta: 500, q: 0.8, vol: 0.16 });
      tono(260, 0.09, { tipo: 'square', hasta: 90, vol: 0.045 });
    }),
  pica: () => cadaTanto('pica', 70, () => tono(1700 + Math.random() * 500, 0.05, { tipo: 'triangle', hasta: 1100, vol: 0.05 })),
  ladrillo: () => cadaTanto('ladrillo', 80, () => ruido(0.2, { freq: 600, hasta: 180, q: 1, vol: 0.3 })),
  roto: () =>
    cadaTanto('roto', 60, () => {
      ruido(0.5, { freq: 900, hasta: 90, q: 0.6, vol: 0.5 });
      tono(170, 0.4, { tipo: 'sawtooth', hasta: 38, vol: 0.13 });
    }),
  barril: () => {
    ruido(1, { freq: 500, hasta: 45, q: 0.5, vol: 0.75 });
    tono(95, 0.8, { tipo: 'sine', hasta: 28, vol: 0.4 });
  },
  escudo: () => notas([1200, 1600], 0.05, 0.12, 0.09),
  caja: () => notas([523, 659, 784, 1047], 0.05, 0.12, 0.1),
  vuelve: () => cadaTanto('vuelve', 200, () => tono(300, 0.18, { tipo: 'sine', hasta: 620, vol: 0.07 })),
  corona: () => notas([784, 988, 1175, 1568], 0.07, 0.16, 0.11),
  racha: () => notas([523, 659, 784, 1047, 1319], 0.06, 0.18, 0.13),
  papelon: () => notas([392, 370, 349, 294], 0.11, 0.18, 0.1),
  /** Tres, dos, uno. */
  cuenta: () => tono(440, 0.16, { vol: 0.09 }),
  ya: () => tono(880, 0.5, { vol: 0.1 }),
  tic: () => tono(1000, 0.05, { vol: 0.05 }),
  campana: () => {
    tono(330, 1.4, { tipo: 'triangle', vol: 0.3 });
    tono(495, 1.1, { tipo: 'triangle', vol: 0.18 });
    tono(330, 1.4, { tipo: 'triangle', vol: 0.3, en: 0.3 });
  },
  triunfo: () => notas([523, 659, 784, 1047, 784, 1047, 1319], 0.13, 0.3, 0.14),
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
