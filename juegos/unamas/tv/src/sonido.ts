/** Efectos sintetizados. El navegador no deja sonar nada hasta el primer toque. */

let ctx: AudioContext | null = null;

export function activarSonido(): void {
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
  tic: () => tono(1000, 0.05, { vol: 0.05 }),
};
