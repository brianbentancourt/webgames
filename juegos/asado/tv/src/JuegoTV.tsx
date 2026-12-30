import { useEffect, useRef } from 'react';
import type { VistaTV } from '@asado/core';
import { montar } from './escena.js';
import { Oido } from './oido.js';
import { sonidos } from './sonido.js';

/** Lo último que se supo, junto: la mesa y las cuentas no vienen en cada vista. */
export class Pelicula {
  private ultima: VistaTV | null = null;
  private ver: ((v: VistaTV) => void) | null = null;

  llego(v: VistaTV): void {
    const { avisos: _, ...resto } = v;
    this.ultima = { ...this.ultima, ...resto };
    this.ver?.(v);
  }

  vaciar(): void {
    this.ultima = null;
  }

  mirar(ver: (v: VistaTV) => void): () => void {
    this.ver = ver;
    if (this.ultima !== null) ver(this.ultima);
    return () => (this.ver = null);
  }
}

export function JuegoTV({ pelicula }: { pelicula: Pelicula }) {
  const lugar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const pantalla = montar(lugar.current!);
    const oido = new Oido();
    const dejar = pelicula.mirar((v) => {
      pantalla.recibir(v);
      for (const [cual, cuanto] of oido.escuchar(v)) (sonidos[cual] as (cuanto?: number) => void)(cuanto);
    });
    return () => {
      dejar();
      pantalla.cerrar();
    };
  }, [pelicula]);
  return <main className="juego" ref={lugar} />;
}
