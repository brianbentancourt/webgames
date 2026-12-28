/**
 * Los sonidos de la tele, para cuando el celular es la única pantalla. Con tele se
 * callan: suena ella. El navegador no deja sonar hasta que se toque la pantalla.
 */

import { useEffect, useState } from 'react';
import { sonarPor, sonidos } from '../../tv/src/sonido.js';

export { sonidos };

const CLAVE = 'carpinchos.silencio';

let ctx: AudioContext | null = null;
let volumen: GainNode | null = null;
let esUnicaPantalla = false;
let silencio = localStorage.getItem(CLAVE) === '1';

const conectar = () => (esUnicaPantalla && !silencio ? sonarPor(ctx, volumen) : sonarPor(null, null));

function activar(): void {
  if (typeof AudioContext === 'undefined') return;
  if (!ctx) {
    ctx = new AudioContext();
    // Más fuerte que en la tele, y sin saturar cuando suenan varios a la vez.
    volumen = ctx.createGain();
    volumen.gain.value = 3;
    volumen.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    conectar();
  }
  // El iPhone lo corta al bloquear la pantalla o con una llamada.
  if (ctx.state !== 'running') void ctx.resume();
}

/** Va en la raíz: el toque que entra a la sala ya deja el sonido listo. */
export function useSonido(unicaPantalla: boolean): void {
  useEffect(() => {
    esUnicaPantalla = unicaPantalla;
    conectar();
  }, [unicaPantalla]);
  useEffect(() => {
    const volver = () => {
      if (ctx && document.visibilityState === 'visible') activar();
    };
    window.addEventListener('click', activar);
    window.addEventListener('touchend', activar);
    document.addEventListener('visibilitychange', volver);
    return () => {
      window.removeEventListener('click', activar);
      window.removeEventListener('touchend', activar);
      document.removeEventListener('visibilitychange', volver);
    };
  }, []);
}

/** Si está callado, y cómo cambiarlo. Se recuerda para la próxima. */
export function useSilencio(): [boolean, () => void] {
  const [callado, setCallado] = useState(silencio);
  const cambiar = () => {
    silencio = !silencio;
    localStorage.setItem(CLAVE, silencio ? '1' : '0');
    setCallado(silencio);
    activar();
    conectar();
    sonidos.planta(); // que se oiga que quedó andando
  };
  return [callado, cambiar];
}
