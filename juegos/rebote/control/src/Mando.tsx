/**
 * El joystick: medio celu para moverse y medio para tirar. Se juega mirando la
 * tele, así que no hay que embocarle a nada: la palanca aparece donde se apoya el
 * pulgar, y toda la otra mitad tira.
 */

import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import type { MensajeEntrante } from '@rebote/core';

/** Hasta dónde hay que arrastrar para ir a fondo, en puntos de pantalla. */
const RADIO = 52;
/** Un poco menos que un pulso: cada movimiento del dedo entra en el que sigue, y más seguido no se vería. */
const ENTRE_AVISOS_MS = 12;
/** Mientras hay un dedo apoyado se repite, por si un aviso se perdió en un corte. */
const LATIDO_MS = 1000;

/** Manda lo que está apretado: lo justo, y siempre lo último. */
class Envio {
  private x = 0;
  private y = 0;
  private tira = false;
  private ultimo = 0;
  private pendiente: ReturnType<typeof setTimeout> | undefined;
  private readonly latido: ReturnType<typeof setInterval>;

  constructor(private readonly mandar: (m: MensajeEntrante) => void) {
    this.latido = setInterval(() => {
      if (this.x !== 0 || this.y !== 0) this.avisar();
      if (this.tira) this.mandar({ t: 'gatillo', v: true });
    }, LATIDO_MS);
  }

  /** De -1 a 1 por eje. */
  palanca(x: number, y: number): void {
    // De a cinco: un pulgar quieto tiembla, y cada temblor sería un mensaje.
    const [nx, ny] = [Math.round(x * 20) * 5, Math.round(y * 20) * 5];
    if (nx === this.x && ny === this.y) return;
    this.x = nx;
    this.y = ny;
    if (this.pendiente !== undefined) return;
    const falta = this.ultimo + ENTRE_AVISOS_MS - performance.now();
    // Soltar no espera: frenar tarde se siente como patinar.
    if (falta <= 0 || (nx === 0 && ny === 0)) this.avisar();
    else this.pendiente = setTimeout(() => this.avisar(), falta);
  }

  gatillo(v: boolean): void {
    if (v === this.tira) return;
    this.tira = v;
    this.mandar({ t: 'gatillo', v });
  }

  cerrar(): void {
    clearInterval(this.latido);
    clearTimeout(this.pendiente);
    if (this.x !== 0 || this.y !== 0) this.mandar({ t: 'palanca', x: 0, y: 0 });
    if (this.tira) this.mandar({ t: 'gatillo', v: false });
  }

  private avisar(): void {
    clearTimeout(this.pendiente);
    this.pendiente = undefined;
    this.ultimo = performance.now();
    this.mandar({ t: 'palanca', x: this.x, y: this.y });
  }
}

/** Para probar en la compu: flechas o WASD, y espacio. */
const TECLAS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

export function Mando({
  color,
  mandar,
  espera,
  children,
}: {
  color: string;
  mandar: (m: MensajeEntrante) => void;
  /** En vez de FUEGO, cuánto falta para volver. */
  espera: number | null;
  children?: ReactNode;
}) {
  const envio = useRef<Envio | null>(null);
  const mando = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const perilla = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLDivElement>(null);
  const dedo = useRef<{ id: number; x: number; y: number } | null>(null);
  const dedosFuego = useRef(new Set<number>());

  useEffect(() => {
    const e = new Envio(mandar);
    envio.current = e;
    return () => e.cerrar();
  }, [mandar]);

  // Sin esto el iPhone toma el pulgar que arranca del borde como "volver atrás".
  useEffect(() => {
    const el = mando.current!;
    const frenar = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchstart', frenar, { passive: false });
    return () => el.removeEventListener('touchstart', frenar);
  }, []);

  useEffect(() => {
    const apretadas = new Set<string>();
    const tecla = (ev: KeyboardEvent) => {
      if (ev.repeat || (ev.code !== 'Space' && TECLAS[ev.code] === undefined)) return;
      ev.preventDefault();
      const baja = ev.type === 'keydown';
      if (ev.code === 'Space') return envio.current?.gatillo(baja);
      if (baja) apretadas.add(ev.code);
      else apretadas.delete(ev.code);
      const [x, y] = [...apretadas].reduce(([a, b], k) => [a + TECLAS[k]![0], b + TECLAS[k]![1]], [0, 0]);
      const largo = Math.hypot(x, y) || 1;
      envio.current?.palanca(x / largo, y / largo);
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('keyup', tecla);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('keyup', tecla);
    };
  }, []);

  // La palanca se mueve sin pasar por React: cada milésima se siente en el dedo.
  const pintar = (zona: HTMLElement, dx: number, dy: number) => {
    const d = dedo.current;
    const caja = zona.getBoundingClientRect();
    base.current!.classList.toggle('activa', d !== null);
    if (d !== null) {
      base.current!.style.left = `${d.x - caja.left}px`;
      base.current!.style.top = `${d.y - caja.top}px`;
    } else {
      base.current!.style.left = '';
      base.current!.style.top = '';
    }
    perilla.current!.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  const apoyar = (e: PointerEvent<HTMLDivElement>) => {
    if (dedo.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dedo.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    pintar(e.currentTarget, 0, 0);
    // Apoyar el dedo ya cuenta como estar: despierta al tanque dormido.
    mandar({ t: 'palanca', x: 0, y: 0 });
  };

  const arrastrar = (e: PointerEvent<HTMLDivElement>) => {
    const d = dedo.current;
    if (d === null || d.id !== e.pointerId) return;
    let dx = e.clientX - d.x;
    let dy = e.clientY - d.y;
    const largo = Math.hypot(dx, dy);
    if (largo > RADIO) {
      // La base sigue al dedo: para volver no hay que desandar todo el camino.
      const sobra = 1 - RADIO / largo;
      d.x += dx * sobra;
      d.y += dy * sobra;
      dx = e.clientX - d.x;
      dy = e.clientY - d.y;
    }
    pintar(e.currentTarget, dx, dy);
    envio.current?.palanca(dx / RADIO, dy / RADIO);
  };

  const soltar = (e: PointerEvent<HTMLDivElement>) => {
    if (dedo.current?.id !== e.pointerId) return;
    dedo.current = null;
    pintar(e.currentTarget, 0, 0);
    envio.current?.palanca(0, 0);
  };

  const fuego = (e: PointerEvent<HTMLDivElement>, aprieta: boolean) => {
    if (aprieta) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dedosFuego.current.add(e.pointerId);
    } else dedosFuego.current.delete(e.pointerId);
    const tira = dedosFuego.current.size > 0;
    boton.current!.classList.toggle('apretado', tira);
    envio.current?.gatillo(tira);
  };

  return (
    <div className="mando" ref={mando} style={{ '--color': color } as React.CSSProperties} onContextMenu={(e) => e.preventDefault()}>
      <div
        className="zona zona-palanca"
        onPointerDown={apoyar}
        onPointerMove={arrastrar}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onLostPointerCapture={soltar}
      >
        <div className="palanca" ref={base}>
          <div className="perilla" ref={perilla} />
        </div>
        <span className="zona-nombre">mover</span>
      </div>
      <div
        className="zona zona-fuego"
        onPointerDown={(e) => fuego(e, true)}
        onPointerUp={(e) => fuego(e, false)}
        onPointerCancel={(e) => fuego(e, false)}
        onLostPointerCapture={(e) => fuego(e, false)}
      >
        <div className={`gatillo ${espera !== null ? 'espera' : ''}`} ref={boton}>
          {espera !== null ? espera : 'FUEGO'}
        </div>
        <span className="zona-nombre">tocá o dejá apretado</span>
      </div>
      {children}
    </div>
  );
}
