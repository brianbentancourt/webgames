import { describe, expect, it } from 'vitest';
import { PULSO_MS, proyectarTV, reducir, type EstadoPartida } from '@empujones/core';
import { Cinta } from './cinta.js';

const jugadores = Array.from({ length: 4 }, (_, i) => ({ id: `b${i}`, nombre: `B${i}`, bot: true }));

describe('la cinta', () => {
  it('con la red a los tirones nadie pega saltos', () => {
    const r = reducir(null, { t: 'empezar', semilla: 'cinta', jugadores });
    if (!r.ok) throw new Error(r.motivo);
    let e: EstadoPartida = r.estado;
    const cinta = new Cinta();
    let peor = 0;
    let dibujos = 0;
    const antes = new Map<number, { x: number; y: number }>();
    for (let n = 0; n < 600; n++) {
      const paso = reducir(e, { t: 'vencio_fase' });
      if (!paso.ok) throw new Error(paso.motivo);
      e = paso.estado;
      const vuelven = e.sucesos.flatMap((s) => (s.t === 'vuelve' ? [s.quien] : []));
      for (const i of vuelven) antes.delete(i);
      const ahora = n * PULSO_MS + (n % 5) * 4;
      cinta.llego(proyectarTV(e, { restanteMs: null }), ahora);
      for (const g of cinta.en(ahora).gente) {
        const a = antes.get(g.asiento);
        if (a !== undefined) peor = Math.max(peor, Math.hypot(a.x - g.x, a.y - g.y));
        antes.set(g.asiento, { x: g.x, y: g.y });
        dibujos++;
      }
    }
    expect(dibujos).toBeGreaterThan(1000);
    // Un empujón son 13 baldosas por segundo: 0,22 por pulso.
    expect(peor).toBeLessThan(0.6);
  });
});
