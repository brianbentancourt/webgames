/**
 * Efectos sintetizados: sin archivos que cargar ni licencias. El navegador no deja
 * sonar nada hasta que alguien toque esta pantalla o apriete una tecla, salvo que
 * se haya llegado con un clic desde la portada.
 */

import { useEffect, useState } from 'react';

let ctx: AudioContext | null = null;

function activarSonido(): void {
  // Hay teles viejas sin Web Audio: ahí no hay nada que encender.
  if (typeof AudioContext === 'undefined') return;
  ctx ??= new AudioContext();
  void ctx.resume();
}

function tono(freq: number, dur: number, opts: { tipo?: OscillatorType; hasta?: number; vol?: number; en?: number } = {}) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + (opts.en ?? 0);
  const osc = ctx.createOscillator();
  const gan = ctx.createGain();
  osc.type = opts.tipo ?? 'square';
  osc.frequency.setValueAtTime(freq, t);
  if (opts.hasta) osc.frequency.exponentialRampToValueAtTime(opts.hasta, t + dur);
  gan.gain.setValueAtTime(opts.vol ?? 0.08, t);
  gan.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gan).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

/** `en` son segundos desde ahora: así suena cuando la carta aparece. */
export const sonidos = {
  carta: (en = 0) => tono(520, 0.09, { tipo: 'triangle', hasta: 780, en }),
  planta: (en = 0) => [880, 1320].forEach((f, i) => tono(f, 0.12, { en: en + i * 0.07, vol: 0.05 })),
  quemado: (en = 0) => tono(180, 0.6, { tipo: 'sawtooth', hasta: 45, vol: 0.18, en }),
  hielo: (en = 0) => tono(1600, 0.4, { tipo: 'sine', hasta: 400, vol: 0.12, en }),
  completo: (en = 0) => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.3, { tipo: 'triangle', en: en + i * 0.1, vol: 0.12 })),
  /** Zumba, va y viene. */
  mosquito: (en = 0) =>
    [560, 640, 580, 660, 600, 700].forEach((f, i) => tono(f, 0.1, { tipo: 'sawtooth', en: en + i * 0.08, vol: 0.09 })),
  /** Manotea y se escapa. */
  mapache: (en = 0) => {
    tono(260, 0.16, { tipo: 'triangle', hasta: 950, vol: 0.14, en });
    tono(950, 0.2, { tipo: 'triangle', hasta: 220, vol: 0.12, en: en + 0.2 });
  },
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
