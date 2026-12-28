/**
 * Conexión de la TV. Un socket, reconexión con backoff y nada más.
 *
 * No guarda estado de juego: lo que llega se pinta. Si se corta y vuelve, llega el
 * estado completo otra vez y se repinta (D4).
 */

import { useEffect, useRef, useState } from 'react';
import type { JugadorId, MensajeEntrante, MensajeSaliente, Reaccion } from '@unamas/core';
import { decidirPorVersion, CLAVE_REINTENTO_VERSION, INTERVALO_PING_MS } from '@unamas/core';

export const URL_SERVIDOR: string =
  import.meta.env['VITE_SERVIDOR'] ??
  (import.meta.env.DEV
    ? // En desarrollo el servidor está en otro puerto, pero en el MISMO host: si
      // acá dijera "localhost", un celular entrando por la IP de la laptop
      // buscaría el servidor dentro del propio teléfono.
      `ws://${location.hostname}:8787/ws/unamas`
    : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/unamas`);

/** Esta pantalla mira la sala de otra tele: es la de la segunda casa. */
export const ESPEJO_DE = new URLSearchParams(location.search).get('ver')?.toUpperCase() ?? null;

const CLAVE_SALA = 'unamas.tele';

// Volver a entrar desde el menú es empezar de nuevo; recargar es seguir donde estaba.
// Va en sessionStorage para que otra pestaña no le saque la sala a esta.
// Cuando la sala cambia de juego también se llega navegando, y ahí sí se sigue (D34).
const MUDANZA = 'juegos.mudanza';
const mudada = sessionStorage.getItem(MUDANZA) !== null;
sessionStorage.removeItem(MUDANZA);
const entrada = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
if (!mudada && entrada?.type !== 'reload' && entrada?.type !== 'back_forward') sessionStorage.removeItem(CLAVE_SALA);

function saludo(): MensajeEntrante {
  if (ESPEJO_DE) return { t: 'mirar', sala: ESPEJO_DE };
  const guardada = sessionStorage.getItem(CLAVE_SALA);
  return guardada ? { t: 'abrir_sala', retomar: JSON.parse(guardada) as { sala: string; sesion: string } } : { t: 'abrir_sala' };
}

export function useConexion(alReaccionar: (jugador: JugadorId, cual: Reaccion) => void) {
  const [estado, setEstado] = useState<'conectando' | 'abierta' | 'cerrada'>('conectando');
  const [ultimo, setUltimo] = useState<MensajeSaliente | null>(null);
  /** El servidor habla otra versión y recargarse no alcanzó. */
  const [desactualizado, setDesactualizado] = useState(false);
  /** La sala que se quería mirar no existe, o se cerró. */
  const [salaPerdida, setSalaPerdida] = useState(false);
  /** Solo en un espejo: la tele que manda se cortó y la partida está en pausa. */
  const [teleCortada, setTeleCortada] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const reaccionar = useRef(alReaccionar);
  reaccionar.current = alReaccionar;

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
      let pintable = false;

      ws.onopen = () => {
        clearInterval(latido);
        latido = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'ping' } satisfies MensajeEntrante));
        }, INTERVALO_PING_MS);
        intento = 0;
        setTeleCortada(false);
        ws.send(JSON.stringify(saludo()));
      };
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data as string) as MensajeSaliente;
        // El pong solo confirma que el socket vive: no cambia nada que pintar.
        if (msg.t === 'pong') return;
        if (ESPEJO_DE && msg.t === 'error') {
          vivo = false;
          setSalaPerdida(true);
          ws.close();
          return;
        }
        if (msg.t === 'bienvenida') {
          // La TV se queda prendida horas: es la que más probabilidad tiene de
          // atravesar un deploy con el JS viejo en memoria (ver protocolo.ts).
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
            sessionStorage.setItem(CLAVE_SALA, JSON.stringify({ sala: msg.sala, sesion: msg.sesion }));
          }
        }
        if (msg.t === 'mudar') {
          vivo = false;
          if (!ESPEJO_DE && msg.sesion !== undefined) {
            sessionStorage.removeItem(CLAVE_SALA);
            sessionStorage.setItem(`${msg.juego}.tele`, JSON.stringify({ sala: msg.sala, sesion: msg.sesion }));
            sessionStorage.setItem(MUDANZA, '1');
          }
          location.replace(`/${msg.juego}/${ESPEJO_DE ? `?ver=${msg.sala}` : ''}`);
          return;
        }
        if (msg.t === 'tele') {
          setTeleCortada(msg.estado === 'cortada');
          return;
        }
        // Aparte de `ultimo`: si llega junto con una vista, la pisaría antes de pintarla.
        if (msg.t === 'reaccion') {
          reaccionar.current(msg.jugador, msg.cual);
          return;
        }
        // Recién con algo que pintar: si no, se vería un instante lo de antes del corte.
        if (!pintable && (msg.t === 'sala' || msg.t === 'tv')) {
          pintable = true;
          setEstado('abierta');
        }
        setUltimo(msg);
      };
      ws.onclose = () => {
        clearInterval(latido);
        setEstado('cerrada');
        setUltimo(null);
        if (!vivo) return;
        const espera = Math.min(1000 * 2 ** intento++, 8000);
        temporizador = setTimeout(conectar, espera);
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

  const mandar = (mensaje: MensajeEntrante) => {
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(mensaje));
  };

  return { estado, ultimo, mandar, desactualizado, salaPerdida, teleCortada };
}
