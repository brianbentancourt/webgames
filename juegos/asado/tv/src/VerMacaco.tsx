import { useLayoutEffect, useRef } from 'react';
import type { Aspecto } from '@asado/core';
import { ALTO, ANCHO, macaco } from './macaco.js';

export function Macaco({ aspecto, className }: { aspecto: Aspecto; className: string }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const { bicho, color, gorro, detalle, extra } = aspecto;
  useLayoutEffect(() => {
    const d = tela.current!.getContext('2d')!;
    d.clearRect(0, 0, ANCHO * 3, ALTO * 3);
    d.drawImage(macaco({ bicho, color, gorro, detalle, extra }, 3), 0, 0);
  }, [bicho, color, gorro, detalle, extra]);
  return <canvas ref={tela} width={ANCHO * 3} height={ALTO * 3} className={className} aria-hidden />;
}
