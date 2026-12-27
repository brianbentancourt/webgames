/** Invitar a alguien que no está en el living, y saber si a este celu lo invitaron así. */

import { useState } from 'react';

const CLAVE = 'carpinchos.lejos';

/** Abrió el enlace de una invitación: el código ya viene puesto. */
export const invitado = (): boolean => new URLSearchParams(location.search).has('remoto');

/**
 * El que juega desde lejos no ve la tele de la sala. Lo dice el enlace; si volvió sin
 * enlace (escribió la dirección a mano), lo que quedó guardado para esa sala.
 */
export function estaLejos(sala: string): boolean {
  const url = new URLSearchParams(location.search);
  const lejos = url.get('sala')?.toUpperCase() === sala ? url.has('remoto') : localStorage.getItem(CLAVE) === sala;
  if (lejos) localStorage.setItem(CLAVE, sala);
  else localStorage.removeItem(CLAVE);
  return lejos;
}

/** La dirección de la sala, para que al recargar se vuelva a esta. */
export const direccion = (sala: string, lejos: boolean): string => `?sala=${sala}${lejos ? '&remoto=1' : ''}`;

/** Por la red de casa se entra con http, y ahí el navegador no da `navigator.clipboard`. */
async function copiar(texto: string): Promise<void> {
  if (navigator.clipboard !== undefined) return navigator.clipboard.writeText(texto);
  const campo = document.createElement('textarea');
  campo.value = texto;
  // De solo lectura y con letra de 16 px, para que el celu no abra el teclado ni haga zoom.
  campo.readOnly = true;
  campo.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px;-webkit-user-select:text;user-select:text';
  document.body.append(campo);
  campo.select();
  campo.setSelectionRange(0, texto.length);
  const copiado = document.execCommand('copy');
  campo.remove();
  if (!copiado) throw new Error('el navegador no dejó copiar');
}

export function BotonInvitar({ codigo, publica }: { codigo: string; publica: string | null }) {
  const [copiado, setCopiado] = useState(false);
  const url = `${publica ?? `${location.origin}${location.pathname}`}${direccion(codigo, true)}`;
  const texto = `Vení a jugar a «${document.title}». Entrá desde el celu: ${url}`;

  const otraForma = async () => {
    try {
      if (typeof navigator.share === 'function') return await navigator.share({ text: texto });
      await copiar(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Cerró el menú de compartir, o el navegador no deja copiar: queda WhatsApp.
    }
  };

  return (
    <div className="invitar-lejos">
      <a className="invitar-whatsapp" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
        invitar por WhatsApp
        <small>para jugar desde cualquier lado</small>
      </a>
      <button type="button" className="invitar-otra" onClick={() => void otraForma()}>
        {copiado ? '¡enlace copiado!' : typeof navigator.share === 'function' ? 'compartir de otra forma' : 'copiar el enlace'}
      </button>
      {publica === null && location.protocol !== 'https:' && (
        <p className="invitar-ojo">Entraste por la red de casa: este enlace solo anda en tu WiFi.</p>
      )}
    </div>
  );
}
