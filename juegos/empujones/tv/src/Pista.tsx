import { useEffect, useRef } from 'react';
import { PULSO_MS, proyectarTV, reducir, type EstadoPartida } from '@empujones/core';
import { Cinta } from './cinta.js';
import { crearEscena, type OpcionesEscena } from './escena.js';

export function Pista({ cinta, ...opciones }: { cinta: Cinta } & OpcionesEscena) {
  const tela = useRef<HTMLCanvasElement>(null);
  const actuales = useRef(opciones);
  actuales.current = opciones;
  useEffect(
    () => crearEscena(tela.current!, cinta, { alPasar: (s) => actuales.current.alPasar?.(s), muestra: actuales.current.muestra ?? false }),
    [cinta],
  );
  return (
    <div className="pista">
      <canvas ref={tela} />
    </div>
  );
}

/** Bots jugando solos mientras llega la gente: mirarlos diez segundos explica más que las reglas. */
export function Muestra() {
  const cinta = useRef<Cinta | null>(null);
  cinta.current ??= new Cinta();
  useEffect(() => {
    const cual = cinta.current!;
    let e: EstadoPartida | null = null;
    let sigue = performance.now();
    let espera = 0;
    const pulso = () => {
      if (espera > 0) {
        espera -= 1;
        return;
      }
      // Entre un minijuego y otro no se espera: la práctica y las tablas pasan de largo.
      do {
        if (e === null || e.fase === 'final') {
          const jugadores = ['a', 'b', 'c', 'd', 'e'].map((x) => ({ id: x, nombre: x, bot: true }));
          const nueva = reducir(null, { t: 'empezar', semilla: String(Date.now()), jugadores, modo: 'corta' });
          if (!nueva.ok) return;
          e = nueva.estado;
        }
        const r = reducir(e, { t: 'vencio_fase' });
        if (!r.ok) return;
        e = r.estado;
        if (e.fase !== 'jugando' && e.fase !== 'fin') cual.vaciar();
      } while (e.fase !== 'jugando' && e.fase !== 'fin');
      if (e.fase === 'jugando') cual.llego(proyectarTV(e, { restanteMs: null }), sigue);
      else espera = 60;
    };
    const id = setInterval(() => {
      const ahora = performance.now();
      if (document.hidden || ahora - sigue > 250) {
        sigue = ahora;
        return;
      }
      // Una tele lenta atiende tarde: se hacen todos los pulsos que faltan.
      for (; sigue <= ahora; sigue += PULSO_MS) pulso();
    }, PULSO_MS);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="muestra" aria-hidden>
      <Pista cinta={cinta.current} muestra />
    </div>
  );
}
