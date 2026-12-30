/** Lo básico para dibujar, igual en la tele y en el celu. */

export const T = '#14161f';
const LETRA = "ui-rounded,'Segoe UI',system-ui,sans-serif";

export const lienzo = (c: HTMLCanvasElement, ancho: number, alto: number) => {
  [c.width, c.height] = [ancho, alto];
  return c.getContext('2d')!;
};
export const nuevoLienzo = (ancho: number, alto: number) => lienzo(document.createElement('canvas'), ancho, alto);
export type Pincel = CanvasRenderingContext2D;

export function trazo(d: Pincel, puntos: number[], relleno?: string): void {
  d.beginPath();
  for (let i = 0; i < puntos.length; i += 2) d.lineTo(puntos[i]!, puntos[i + 1]!);
  if (relleno !== undefined) {
    d.closePath();
    d.fillStyle = relleno;
    d.fill();
  }
  d.stroke();
}
export function caja(d: Pincel, x: number, y: number, w: number, h: number, r: number): void {
  d.beginPath();
  d.moveTo(x + r, y);
  d.arcTo(x + w, y, x + w, y + h, r);
  d.arcTo(x + w, y + h, x, y + h, r);
  d.arcTo(x, y + h, x, y, r);
  d.arcTo(x, y, x + w, y, r);
  d.closePath();
  d.fill();
  d.stroke();
}
export function letrero(d: Pincel, texto: string, x: number, y: number, tam: number, color = '#fff'): void {
  d.font = `900 ${tam}px ${LETRA}`;
  d.textAlign = 'center';
  d.lineJoin = 'round';
  d.lineWidth = 7;
  d.strokeStyle = T;
  d.strokeText(texto, x, y);
  d.fillStyle = color;
  d.fillText(texto, x, y);
}
