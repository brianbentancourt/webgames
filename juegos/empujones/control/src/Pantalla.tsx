/**
 * El juego en el celu, para el que juega desde lejos: es la misma página de la tele,
 * mirando la sala en vez de abrir una.
 */

import { useEffect, useRef } from 'react';

// En desarrollo la tele la sirve otro Vite, un puerto antes que el del control.
const BASE = import.meta.env.DEV ? `${location.protocol}//${location.hostname}:5191/` : '/empujones/';

export function Pantalla({ codigo }: { codigo: string }) {
  const marco = useRef<HTMLIFrameElement>(null);

  // El sonido se enciende con un toque, y los toques caen en el joystick: se le avisa.
  useEffect(() => {
    const avisar = () => {
      try {
        marco.current?.contentWindow?.dispatchEvent(new Event('click'));
      } catch {
        // En desarrollo es otro origen: queda muda.
      }
    };
    window.addEventListener('pointerup', avisar, true);
    window.addEventListener('keydown', avisar, true);
    return () => {
      window.removeEventListener('pointerup', avisar, true);
      window.removeEventListener('keydown', avisar, true);
    };
  }, []);

  return <iframe ref={marco} className="pantalla" src={`${BASE}?ver=${codigo}`} title="El juego" allow="autoplay" tabIndex={-1} />;
}
