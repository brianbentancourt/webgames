/** Medio celu para correr y medio para saltar, con el de tirar arriba. Se juega mirando la tele, así que no hay que embocarle a nada. */

import { useEffect, useRef, type PointerEvent } from 'react';
import type { Direccion, MensajeEntrante } from '@asado/core';

/** Lo que hay que volver con el dedo, sin levantarlo, para darse vuelta. */
const VUELTA = 18;
/** Aunque no se toque nada se avisa cada tanto: así se sabe que el celu sigue ahí. */
const LATIDO_MS = 1000;
const FLECHAS: Record<string, Direccion> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
const SALTOS = ['Space', 'ArrowUp', 'KeyW'];
const TIROS = ['KeyX', 'Enter'];

/** `tiene`: cuántas empanadas puede tirar. Con 0, ese pedazo también salta: así nunca hay un lugar muerto. */
export function Mando({ color, sopla, tiene, mandar }: { color: string; sopla: boolean; tiene: number; mandar: (m: MensajeEntrante) => void }) {
  const mando = useRef<HTMLDivElement>(null);
  const izquierda = useRef<HTMLSpanElement>(null);
  const derecha = useRef<HTMLSpanElement>(null);
  const boton = useRef<HTMLSpanElement>(null);
  const botonTirar = useRef<HTMLSpanElement>(null);
  const dir = useRef<Direccion>(0);
  /** El tope es lo más lejos que fue para ese lado: volver un poco desde ahí ya es darse vuelta. */
  const dedo = useRef<{ id: number; tope: number } | null>(null);

  const ir = (v: Direccion) => {
    if (v === dir.current) return;
    dir.current = v;
    mandar({ t: 'ir', v });
    // Sin pasar por React: cada milésima se siente en el dedo.
    izquierda.current?.classList.toggle('apretada', v === -1);
    derecha.current?.classList.toggle('apretada', v === 1);
  };
  const saltar = () => {
    mandar({ t: 'saltar' });
    boton.current?.classList.add('apretado');
    navigator.vibrate?.(12);
  };
  const soltarSalto = () => {
    boton.current?.classList.remove('apretado');
    botonTirar.current?.classList.remove('apretado');
  };
  const tirar = () => {
    if (tiene === 0) return saltar();
    mandar({ t: 'tirar' });
    botonTirar.current?.classList.add('apretado');
    navigator.vibrate?.(20);
  };
  // Los de teclado se enganchan una sola vez: que usen siempre el último.
  const tirarAhora = useRef(tirar);
  tirarAhora.current = tirar;

  useEffect(() => {
    const avisar = () => {
      if (!document.hidden) mandar({ t: 'ir', v: dir.current });
    };
    avisar();
    const latido = setInterval(avisar, LATIDO_MS);
    const esconder = () => document.hidden && ir(0);
    document.addEventListener('visibilitychange', esconder);
    return () => {
      clearInterval(latido);
      document.removeEventListener('visibilitychange', esconder);
      if (dir.current !== 0) mandar({ t: 'ir', v: 0 });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mandar]);

  // Sin esto el iPhone toma el pulgar que arranca del borde como "volver atrás".
  useEffect(() => {
    const el = mando.current!;
    const frenar = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchstart', frenar, { passive: false });
    return () => el.removeEventListener('touchstart', frenar);
  }, []);

  // En una compu: flechas y espacio.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const para = FLECHAS[e.code];
      const salta = SALTOS.includes(e.code);
      const tira = TIROS.includes(e.code);
      if (para === undefined && !salta && !tira) return;
      e.preventDefault();
      if (e.repeat) return;
      const baja = e.type === 'keydown';
      if (tira) return baja ? tirarAhora.current() : soltarSalto();
      if (salta) return baja ? saltar() : soltarSalto();
      if (baja) ir(para!);
      else if (dir.current === para) ir(0);
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('keyup', tecla);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('keyup', tecla);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mandar]);

  const apoyar = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const caja = e.currentTarget.getBoundingClientRect();
    dedo.current = { id: e.pointerId, tope: e.clientX };
    ir(e.clientX < caja.left + caja.width / 2 ? -1 : 1);
  };
  const arrastrar = (e: PointerEvent<HTMLDivElement>) => {
    const d = dedo.current;
    const v = dir.current;
    if (d?.id !== e.pointerId || v === 0) return;
    if ((e.clientX - d.tope) * v > 0) d.tope = e.clientX;
    else if ((d.tope - e.clientX) * v > VUELTA) {
      d.tope = e.clientX;
      ir(v === 1 ? -1 : 1);
    }
  };
  const soltar = (e: PointerEvent<HTMLDivElement>) => {
    if (dedo.current?.id !== e.pointerId) return;
    dedo.current = null;
    ir(0);
  };

  return (
    <div className="mando" ref={mando} style={{ '--color': color } as React.CSSProperties} onContextMenu={(e) => e.preventDefault()}>
      <div
        className="zona zona-correr"
        onPointerDown={apoyar}
        onPointerMove={arrastrar}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onLostPointerCapture={soltar}
      >
        <span className="flecha" ref={izquierda}>◀</span>
        <span className="flecha" ref={derecha}>▶</span>
      </div>
      <div
        className="zona zona-tirar"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          tirar();
        }}
        onPointerUp={soltarSalto}
        onPointerCancel={soltarSalto}
        onLostPointerCapture={soltarSalto}
      >
        <span className={`tirar ${tiene > 0 ? '' : 'vacio'}`} ref={botonTirar}>🥟 TIRAR</span>
      </div>
      <div
        className="zona zona-saltar"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          saltar();
        }}
        onPointerUp={soltarSalto}
        onPointerCancel={soltarSalto}
        onLostPointerCapture={soltarSalto}
      >
        <span className={`saltar ${sopla ? 'sopla' : ''}`} ref={boton}>{sopla ? 'SOPLAR' : 'SALTAR'}</span>
      </div>
    </div>
  );
}
