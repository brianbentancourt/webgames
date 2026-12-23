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

function tono(freq: number, dur: number, hasta: number, tipo: OscillatorType = 'sine', vol = 0.12, en = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + en;
  const osc = ctx.createOscillator();
  const gan = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  gan.gain.setValueAtTime(vol, t);
  gan.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gan).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export const sonidos = {
  agua: () => tono(500, 0.4, 120),
  tocado: () => tono(200, 0.5, 40, 'sawtooth', 0.2),
  hundido: () => [0, 0.18, 0.36].forEach((en) => tono(160, 0.5, 35, 'sawtooth', 0.2, en)),
  victoria: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.3, f, 'triangle', 0.12, i * 0.12)),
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
        sonidos.victoria(); // que se oiga que quedó andando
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
