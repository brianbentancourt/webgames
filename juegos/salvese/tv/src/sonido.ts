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

export const sonidos = {
  paso: () => tono(220, 0.08, { tipo: 'triangle', hasta: 330 }),
  moneda: () => [880, 1320].forEach((f, i) => tono(f, 0.12, { en: i * 0.07 })),
  choque: () => tono(160, 0.25, { tipo: 'sawtooth', hasta: 60, vol: 0.12 }),
  mecha: () => tono(1200, 0.5, { tipo: 'sawtooth', hasta: 300, vol: 0.04 }),
  boom: () => {
    tono(120, 0.7, { tipo: 'sawtooth', hasta: 30, vol: 0.25 });
    tono(70, 0.9, { tipo: 'square', hasta: 25, vol: 0.18 });
  },
  guardar: () => [659, 784, 1175].forEach((f, i) => tono(f, 0.18, { tipo: 'triangle', en: i * 0.08, vol: 0.12 })),
  agua: () => {
    tono(90, 1.3, { tipo: 'sawtooth', hasta: 260, vol: 0.12 });
    [420, 560, 380, 620].forEach((f, i) => tono(f, 0.25, { tipo: 'sine', hasta: f * 1.8, en: 0.2 + i * 0.22, vol: 0.1 }));
  },
  tic: () => tono(1000, 0.05, { vol: 0.05 }),
  turno: () => [392, 523].forEach((f, i) => tono(f, 0.15, { tipo: 'triangle', en: i * 0.1 })),
  fanfarria: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.35, { tipo: 'triangle', en: i * 0.18, vol: 0.12 })),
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
        sonidos.moneda(); // que se oiga que quedó andando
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
