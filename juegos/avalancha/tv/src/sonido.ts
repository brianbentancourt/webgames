/** Efectos sintetizados. El navegador no deja sonar nada hasta el primer toque. */

let ctx: AudioContext | null = null;

export function activarSonido(): void {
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
  largada: () => [392, 587].forEach((f, i) => tono(f, 0.18, f, 'triangle', 0.12, i * 0.12)),
  /** Una bola grande nueva. */
  crece: () => tono(440, 0.25, 990, 'triangle', 0.1),
  /** Rocas en camino. */
  rocas: () => tono(120, 0.45, 260, 'sawtooth', 0.1),
  golpe: () => [0, 0.1].forEach((en) => tono(150, 0.3, 40, 'sawtooth', 0.18, en)),
  ronda: () => [523, 659, 784].forEach((f, i) => tono(f, 0.22, f, 'triangle', 0.12, i * 0.11)),
  victoria: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.3, f, 'triangle', 0.12, i * 0.12)),
  tic: () => tono(1000, 0.05, 1000, 'square', 0.05),
};
