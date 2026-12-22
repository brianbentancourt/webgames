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
  agua: () => tono(500, 0.4, 120),
  tocado: () => tono(200, 0.5, 40, 'sawtooth', 0.2),
  hundido: () => [0, 0.18, 0.36].forEach((en) => tono(160, 0.5, 35, 'sawtooth', 0.2, en)),
  victoria: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.3, f, 'triangle', 0.12, i * 0.12)),
};
