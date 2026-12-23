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
  /** El lápiz: un trazo nuevo en la tele. */
  trazo: () => tono(300, 0.35, 900, 'triangle', 0.1),
  turno: () => tono(660, 0.15, 660, 'sine', 0.1, 0.35),
  votar: () => [440, 440, 587].forEach((f, i) => tono(f, 0.14, f, 'triangle', 0.12, i * 0.16)),
  suspenso: () => [220, 208, 196].forEach((f, i) => tono(f, 0.35, f, 'sawtooth', 0.08, i * 0.3)),
  revelar: () => [392, 523, 784].forEach((f, i) => tono(f, 0.28, f, 'triangle', 0.14, i * 0.12)),
  victoria: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.3, f, 'triangle', 0.12, i * 0.12)),
  tic: () => tono(1000, 0.05, 1000, 'square', 0.05),
};
