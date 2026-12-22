/**
 * Efectos sintetizados: sin archivos que cargar ni licencias. El navegador no
 * deja sonar nada hasta que alguien toca la pantalla o una tecla.
 */

let ctx: AudioContext | null = null;

export function activarSonido(): boolean {
  ctx ??= new AudioContext();
  void ctx.resume();
  return true;
}

export const haySonido = () => ctx?.state === 'running';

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

export const sonidos = {
  paso: () => tono(220, 0.08, { tipo: 'triangle', hasta: 330 }),
  moneda: () => [880, 1320].forEach((f, i) => tono(f, 0.12, { en: i * 0.07 })),
  choque: () => tono(160, 0.25, { tipo: 'sawtooth', hasta: 60, vol: 0.12 }),
  mecha: () => tono(1200, 0.5, { tipo: 'sawtooth', hasta: 300, vol: 0.04 }),
  boom: () => {
    tono(120, 0.7, { tipo: 'sawtooth', hasta: 30, vol: 0.25 });
    tono(70, 0.9, { tipo: 'square', hasta: 25, vol: 0.18 });
  },
  tic: () => tono(1000, 0.05, { vol: 0.05 }),
  turno: () => [392, 523].forEach((f, i) => tono(f, 0.15, { tipo: 'triangle', en: i * 0.1 })),
  fanfarria: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.35, { tipo: 'triangle', en: i * 0.18, vol: 0.12 })),
};
