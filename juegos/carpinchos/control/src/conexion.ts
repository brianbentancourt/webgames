/**
 * Conexión del celular.
 *
 * El token de sesión se guarda en localStorage: si a alguien se le bloquea el
 * teléfono en la noche 3 tiene que volver a su asiento sin que la mesa lo espere.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MensajeEntrante, MensajeSaliente } from '@carpinchos/core';
import { decidirPorVersion, CLAVE_REINTENTO_VERSION, INTERVALO_PING_MS } from '@carpinchos/core';
import { direccion, estaLejos } from './invitacion.js';
import { nombreGuardado } from './nombre.js';

export const URL_SERVIDOR: string =
  import.meta.env['VITE_SERVIDOR'] ??
  (import.meta.env.DEV
    ? // Mismo host que sirvió la página, otro puerto. Es lo que hace que los
      // celulares entren por la IP de la laptop sin configurar nada.
      `ws://${location.hostname}:8787/ws/carpinchos`
    : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/carpinchos`);

const CLAVE_SESION = 'carpinchos.sesion';

/**
 * `alRecibir` se llama con **cada** mensaje, apenas llega. No se guarda "el
 * último" en un estado: el servidor contesta la entrada con `bienvenida` y
 * `sala` seguidos, y si llegaban juntos React pintaba solo el segundo y el
 * celular quedaba en "entrando…" para siempre.
 */
export function useConexion(alRecibir: (msg: MensajeSaliente) => void) {
  const [estado, setEstado] = useState<'conectando' | 'abierta' | 'cerrada'>('conectando');
  const recibir = useRef(alRecibir);
  recibir.current = alRecibir;
  /** El servidor habla otra versión y recargarse no alcanzó. */
  const [desactualizado, setDesactualizado] = useState(false);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    let vivo = true;
    let intento = 0;
    let temporizador: ReturnType<typeof setTimeout>;
    /** El latido que mantiene vivo el socket a través del proxy. */
    let latido: ReturnType<typeof setInterval> | undefined;

    const conectar = () => {
      if (!vivo) return;
      setEstado('conectando');
      const ws = new WebSocket(URL_SERVIDOR);
      socket.current = ws;
      ws.onopen = () => {
        clearInterval(latido);
        latido = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'ping' } satisfies MensajeEntrante));
        }, INTERVALO_PING_MS);
        intento = 0;
        setEstado('abierta');
      };
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data as string) as MensajeSaliente;
        // El pong solo confirma que el socket vive: no cambia nada que pintar.
        if (msg.t === 'pong') return;
        if (msg.t === 'mudar') {
          vivo = false;
          // Los que no ven la tele tienen que seguir sin verla en el juego nuevo.
          const lejos = msg.sinTele === true || estaLejos(msg.sala);
          if (msg.sesion !== undefined) {
            localStorage.removeItem(CLAVE_SESION);
            localStorage.removeItem('carpinchos.sala');
            localStorage.setItem(`${msg.juego}.sesion`, msg.sesion);
            localStorage.setItem(`${msg.juego}.sala`, msg.sala);
            localStorage.setItem(`${msg.juego}.nombre`, localStorage.getItem('carpinchos.nombre') ?? nombreGuardado());
          }
          location.replace(`/${msg.juego}/control/${direccion(msg.sala, lejos)}`);
          return;
        }
        if (msg.t === 'bienvenida') {
          // Un deploy a mitad de partida deja el celular con el JS viejo en
          // memoria: el socket reconecta solo, el servidor ya es nuevo, y sin
          // esto la pantalla queda muda sin ningún error visible.
          const decision = decidirPorVersion(
            msg.version,
            sessionStorage.getItem(CLAVE_REINTENTO_VERSION) === '1',
          );
          if (decision === 'recargar') {
            sessionStorage.setItem(CLAVE_REINTENTO_VERSION, '1');
            location.reload();
            return;
          }
          if (decision === 'rendirse') {
            vivo = false;
            setDesactualizado(true);
            ws.close();
            return;
          }
          sessionStorage.removeItem(CLAVE_REINTENTO_VERSION);

          if (msg.sesion !== undefined) {
            localStorage.setItem(CLAVE_SESION, msg.sesion);
          }
          localStorage.setItem('carpinchos.sala', msg.sala);
        }
        recibir.current(msg);
      };
      ws.onclose = () => {
        clearInterval(latido);
        setEstado('cerrada');
        if (!vivo) return;
        temporizador = setTimeout(conectar, Math.min(1000 * 2 ** intento++, 8000));
      };
    };

    conectar();
    return () => {
      vivo = false;
      clearTimeout(temporizador);
      clearInterval(latido);
      socket.current?.close();
    };
  }, []);

  const mandar = useCallback((mensaje: MensajeEntrante) => {
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(mensaje));
  }, []);

  return {
    estado,
    mandar,
    desactualizado,
    sesionGuardada: () => localStorage.getItem(CLAVE_SESION),
  };
}
