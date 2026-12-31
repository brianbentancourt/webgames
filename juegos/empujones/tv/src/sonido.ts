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

/** Con diez empujándose a la vez los ruidos se suman y saturan: acá se emparejan. */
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

/** Un soplido de ruido filtrado: de acá salen los golpes y las explosiones. */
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

/** Diez golpes en el mismo instante suenan como uno, no como un ventilador. */
function cadaTanto(cual: string, ms: number, sonar: () => void): void {
  const ahora = performance.now();
  if (ahora - (ultimos.get(cual) ?? -Infinity) < ms) return;
  ultimos.set(cual, ahora);
  sonar();
}

export const sonidos = {
  arranca: () => cadaTanto('arranca', 70, () => ruido(0.13, { freq: 500, hasta: 1500, q: 1.2, vol: 0.1 })),
  golpe: () =>
    cadaTanto('golpe', 60, () => {
      ruido(0.14, { freq: 420, hasta: 120, q: 0.7, vol: 0.45 });
      tono(210, 0.16, { tipo: 'triangle', hasta: 70, vol: 0.3 });
    }),
  /** El silbido del que se va para abajo. */
  cayo: () => tono(1100, 0.95, { tipo: 'sine', hasta: 160, vol: 0.13 }),
  explota: () => {
    ruido(0.9, { freq: 600, hasta: 50, q: 0.5, vol: 0.7 });
    tono(110, 0.7, { tipo: 'sine', hasta: 30, vol: 0.4 });
  },
  derrumbe: () => ruido(0.9, { freq: 260, hasta: 60, q: 0.6, vol: 0.6 }),
  alarma: () => notas([660, 520, 660, 520], 0.16, 0.13, 0.1),
  mecha: (m: number) => tono(520 + m * 620, 0.05, { tipo: 'square', vol: 0.035 + m * 0.03 }),
  papa: () => notas([740, 990], 0.05, 0.1, 0.12),
  pisada: () => tono(300, 0.06, { tipo: 'triangle', hasta: 220, vol: 0.12 }),
  tira: () => cadaTanto('tira', 60, () => ruido(0.1, { freq: 900, hasta: 1900, q: 1.4, vol: 0.09 })),
  pica: () => cadaTanto('pica', 60, () => tono(480, 0.06, { tipo: 'sine', hasta: 300, vol: 0.1 })),
  bocina: () => notas([392, 392], 0.16, 0.13, 0.16),
  arranco: () => cadaTanto('arranco', 200, () => ruido(0.8, { freq: 120, hasta: 420, q: 0.8, vol: 0.4 })),
  papas: () => notas([392, 523, 392, 523], 0.09, 0.12, 0.12),
  agarra: () => cadaTanto('agarra', 50, () => tono(620, 0.07, { tipo: 'triangle', hasta: 880, vol: 0.09 })),
  guarda: () => cadaTanto('guarda', 60, () => notas([659, 880, 1175], 0.05, 0.12, 0.1)),
  solto: () => cadaTanto('solto', 60, () => notas([520, 390, 300], 0.05, 0.09, 0.09)),
  charco: () => cadaTanto('charco', 80, () => tono(420, 0.12, { tipo: 'sine', hasta: 130, vol: 0.16 })),
  resbala: () => cadaTanto('resbala', 120, () => tono(500, 0.3, { tipo: 'sine', hasta: 1300, vol: 0.08 })),
  dorado: () => notas([784, 988, 1175, 1568], 0.07, 0.2, 0.13),
  vuelve: () => cadaTanto('vuelve', 200, () => notas([900, 1100, 900], 0.06, 0.06, 0.05)),
  gano: () => notas([523, 659, 784, 1047], 0.09, 0.22, 0.13),
  maldad: () => notas([330, 311, 294, 277], 0.16, 0.24, 0.12),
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
