/** Sin tele, la sala se muestra desde el celu: código, QR y compartir el enlace. */

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function Invitar({ codigo }: { codigo: string }) {
  const [qr, setQr] = useState<string | null>(null);
  const url = `${location.origin}${location.pathname}?sala=${codigo}`;

  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 360 })
      .then(setQr)
      .catch((err) => console.error('no se pudo generar el QR:', err));
  }, [url]);

  return (
    <div className="invitar">
      <p>Que entren con este código o escaneando:</p>
      <p className="invitar-codigo">{codigo}</p>
      {qr && <img src={qr} alt="QR para entrar a la sala" />}
      {typeof navigator.share === 'function' && (
        <button type="button" className="grande secundario" onClick={() => void navigator.share({ url }).catch(() => {})}>
          compartir enlace
        </button>
      )}
    </div>
  );
}
