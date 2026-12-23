/** Que no se apague la pantalla, ni esperando en la sala. Solo anda con HTTPS o en localhost. */

import { useEffect } from 'react';

export function useDespierto() {
  useEffect(() => {
    let traba: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock
        ?.request('screen')
        .then((t) => {
          if (vivo) traba = t;
          else void t.release();
        })
        .catch(() => {});
    };
    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', pedir);
      void traba?.release().catch(() => {});
    };
  }, []);
}
