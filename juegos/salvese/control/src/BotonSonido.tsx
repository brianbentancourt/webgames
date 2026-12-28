import { useSilencio } from './sonido.js';

export function BotonSonido() {
  const [callado, cambiar] = useSilencio();
  return (
    <button type="button" className="boton-ayuda" onClick={cambiar} aria-label={callado ? 'Activar el sonido' : 'Silenciar'}>
      {callado ? '🔇' : '🔊'}
    </button>
  );
}
