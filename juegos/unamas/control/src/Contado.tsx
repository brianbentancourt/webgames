import { useContado } from '../../tv/src/efectos.js';

/** Un número que sube contando. Aparte, para que al contar se repinte solo él. */
export const Contado = ({ valor }: { valor: number }) => <>{useContado(valor)}</>;
