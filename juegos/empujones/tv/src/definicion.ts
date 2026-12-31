/**
 * Cuánta definición aguanta esta pantalla. El navegador de una tele puede ser varias veces
 * más lento que una compu, y casi todo lo que cuesta dibujar la pista son los puntos. Menos
 * puntos apenas se nota desde el sillón; menos cuadros por segundo se siente como lag.
 */

const ESCALONES = [1, 0.7, 0.5] as const;
/** Más que esto entre un dibujo y otro son menos de 45 por segundo. */
const LENTO_MS = 22;
const VENTANA_MS = 1000;
/** Una tela nueva hay que pintarla entera: ese rato no dice cómo va a andar. */
const ASENTAR_MS = 600;
/** Una pantalla que muestra 30 por segundo los muestra parejos; una máquina ahogada, no. */
const PAREJO_MS = 8;

export class Definicion {
  private escalon = 0;
  private espera = ASENTAR_MS;
  private tiempos: number[] = [];
  /** Ventanas lentas al hilo: una sola puede ser casualidad. */
  private lentas = 0;
  /** El ritmo que había con la definición entera. */
  private entera = 0;
  private fija = false;

  /** Qué parte de la definición entera hay que usar. */
  get parte(): number {
    return ESCALONES[this.escalon]!;
  }

  /** Se cambió la tela: lo medido hasta ahora ya no vale. */
  asentar(): void {
    this.espera = ASENTAR_MS;
    this.tiempos = [];
    this.lentas = 0;
  }

  /** Cuenta un dibujo: cuánto pasó desde el anterior. */
  paso(ms: number): void {
    if (this.fija) return;
    if (this.espera > 0) {
      this.espera -= ms;
      return;
    }
    // Con tope: una pausa larga puede ser una pestaña tapada.
    this.tiempos.push(Math.min(ms, 500));
    if (this.tiempos.reduce((a, b) => a + b, 0) < VENTANA_MS) return;
    // Sin los peores: un tirón suelto no es una tele lenta.
    const buenos = this.tiempos.sort((a, b) => a - b).slice(0, Math.ceil(this.tiempos.length * 0.9));
    const ritmo = buenos.reduce((a, b) => a + b, 0) / buenos.length;
    const parejo = buenos.length > 15 && buenos.at(-1)! - buenos[Math.floor(buenos.length * 0.1)]! < PAREJO_MS;
    this.tiempos = [];

    this.lentas = ritmo > LENTO_MS ? this.lentas + 1 : 0;
    if (this.lentas < 2) return;
    this.lentas = 0;
    if (this.escalon < ESCALONES.length - 1) {
      if (this.escalon === 0) this.entera = ritmo;
      this.escalon += 1;
      this.asentar();
    } else if (parejo && ritmo > this.entera * 0.9) {
      // Con la mitad anda igual: el límite es la pantalla, no el dibujo.
      this.escalon = 0;
      this.fija = true;
    }
  }
}

/** Una sola para toda la página: lo que se aprende en la sala sirve para la partida. */
export const definicion = new Definicion();
