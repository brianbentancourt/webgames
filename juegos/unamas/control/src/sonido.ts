/**
 * Los sonidos de la tele, para cuando el celular es la única pantalla. Con tele se
 * callan: suena ella. El navegador no deja sonar hasta que se toque la pantalla.
 *
 * Más agudos y fuertes que en la tele: el parlante de un celular casi no da graves.
 */

import { useEffect, useState } from 'react';
import type { Evento } from '@unamas/core';

const CLAVE = 'unamas.silencio';

let ctx: AudioContext | null = null;
let salida: AudioNode | null = null;
let esUnicaPantalla = false;
let silencio = localStorage.getItem(CLAVE) === '1';

function activar(): void {
  if (typeof AudioContext === 'undefined') return;
  if (!ctx) {
    ctx = new AudioContext();
    // Varios a la vez no saturan.
    const tope = ctx.createDynamicsCompressor();
    const volumen = ctx.createGain();
    volumen.gain.value = 3;
    volumen.connect(tope).connect(ctx.destination);
    salida = volumen;
  }
  // El iPhone lo corta al bloquear la pantalla o con una llamada.
  if (ctx.state !== 'running') void ctx.resume();
}

function tono(freq: number, dur: number, opts: { tipo?: OscillatorType; hasta?: number; vol?: number; en?: number } = {}) {
  if (!ctx || !salida || ctx.state !== 'running' || !esUnicaPantalla || silencio) return;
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

const planta = (en = 0) => [880, 1320].forEach((f, i) => tono(f, 0.12, { en: en + i * 0.07, vol: 0.05 }));
const completo = (en = 0) =>
  [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.3, { tipo: 'triangle', en: en + i * 0.1, vol: 0.12 }));

/** `en` son segundos desde ahora: así suena cuando la carta aparece. */
export function sonarEvento(e: Evento, en: number): void {
  switch (e.t) {
    case 'carta':
      return tono(620, 0.09, { tipo: 'triangle', hasta: 930, vol: 0.12, en });
    case 'planta':
      return planta(en);
    case 'quemado':
      return tono(520, 0.6, { tipo: 'sawtooth', hasta: 130, vol: 0.16, en });
    case 'hielo':
      return tono(1600, 0.4, { tipo: 'sine', hasta: 400, vol: 0.12, en });
    case 'completo':
      return completo(en);
    case 'mosquito':
      return [560, 640, 580, 660, 600, 700].forEach((f, i) =>
        tono(f, 0.1, { tipo: 'sawtooth', en: en + i * 0.08, vol: 0.09 }),
      );
    case 'mapache':
      tono(400, 0.16, { tipo: 'triangle', hasta: 1200, vol: 0.14, en });
      return tono(1200, 0.2, { tipo: 'triangle', hasta: 350, vol: 0.12, en: en + 0.2 });
  }
}

export const sonarFinal = () => completo();
export const sonarTic = () => tono(1000, 0.05, { vol: 0.06 });

/** Va en la raíz: el toque que entra a la sala ya deja el sonido listo. */
export function useSonido(unicaPantalla: boolean): void {
  useEffect(() => {
    esUnicaPantalla = unicaPantalla;
  }, [unicaPantalla]);
  useEffect(() => {
    const volver = () => {
      if (ctx && document.visibilityState === 'visible') activar();
    };
    window.addEventListener('click', activar);
    window.addEventListener('touchend', activar);
    document.addEventListener('visibilitychange', volver);
    return () => {
      window.removeEventListener('click', activar);
      window.removeEventListener('touchend', activar);
      document.removeEventListener('visibilitychange', volver);
    };
  }, []);
}

/** Si está callado, y cómo cambiarlo. Se recuerda para la próxima. */
export function useSilencio(): [boolean, () => void] {
  const [callado, setCallado] = useState(silencio);
  const cambiar = () => {
    silencio = !silencio;
    localStorage.setItem(CLAVE, silencio ? '1' : '0');
    setCallado(silencio);
    activar();
    planta(); // que se oiga que quedó andando
  };
  return [callado, cambiar];
}
