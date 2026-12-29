import { useEffect, useRef, useState } from 'react';

/** El número sube contando en vez de cambiar de golpe. Para abajo, salta. */
function useContado(valor: number): number {
  const [visto, setVisto] = useState(valor);
  const actual = useRef(valor);

  useEffect(() => {
    const desde = actual.current;
    if (valor <= desde) {
      actual.current = valor;
      setVisto(valor);
      return;
    }
    const inicio = performance.now();
    let cuadro = requestAnimationFrame(function paso(ahora) {
      const avance = Math.max(0, Math.min(1, (ahora - inicio) / 1100));
      actual.current = Math.round(desde + (valor - desde) * avance);
      setVisto(actual.current);
      if (avance < 1) cuadro = requestAnimationFrame(paso);
    });
    return () => cancelAnimationFrame(cuadro);
  }, [valor]);

  return visto;
}

/** El valor, recién cuando la carta terminó de darse vuelta: la cuenta diría cuál es antes de verla. */
function useTrasLaCarta<T>(valor: T): T {
  const [visto, setVisto] = useState(valor);
  useEffect(() => {
    const reloj = setTimeout(() => setVisto(valor), 380);
    return () => clearTimeout(reloj);
  }, [valor]);
  return visto;
}

/** Un número que sube contando. Aparte, para que al contar se repinte solo él y no la fila. */
export const Contado = ({ valor }: { valor: number }) => <>{useContado(valor)}</>;
export const TrasLaCarta = ({ valor }: { valor: number | string }) => <>{useTrasLaCarta(valor)}</>;
export const ContadoTrasLaCarta = ({ valor }: { valor: number }) => <Contado valor={useTrasLaCarta(valor)} />;

const COLORES = ['#ff7a3c', '#ffcb3d', '#5fc45a', '#3fa9f5', '#e0559b', '#a877f0'];

/** Papelitos. Las posiciones salen del índice: un repintado no los mueve. */
export function Confeti({ desdeMs }: { desdeMs: number }) {
  return (
    <div className="confeti" aria-hidden>
      {Array.from({ length: 90 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: COLORES[i % COLORES.length],
            animationDelay: `${desdeMs + ((i * 53) % 30) * 90}ms`,
            animationDuration: `${2400 + ((i * 29) % 16) * 100}ms`,
          }}
        />
      ))}
    </div>
  );
}
