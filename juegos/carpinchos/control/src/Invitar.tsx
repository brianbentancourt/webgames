/** Sin tele, la sala se muestra desde el celu: código, QR e invitación. */

import { useEffect, useState } from 'react';
import { BotonInvitar } from './invitacion.js';

export function Invitar({ codigo, publica }: { codigo: string; publica: string | null }) {
  const [qr, setQr] = useState<string | null>(null);
  const url = `${location.origin}${location.pathname}?sala=${codigo}`;

  useEffect(() => {
    // Aparte: solo lo baja el celu que muestra la sala.
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toDataURL(url, { margin: 1, width: 360 }))
      .then(setQr)
      .catch((err) => console.error('no se pudo generar el QR:', err));
  }, [url]);

  return (
    <div className="invitar">
      <p>Que entren con este código o escaneando:</p>
      <p className="invitar-codigo">{codigo}</p>
      {qr && <img src={qr} alt="QR para entrar a la sala" />}
      <BotonInvitar codigo={codigo} publica={publica} />
    </div>
  );
}
