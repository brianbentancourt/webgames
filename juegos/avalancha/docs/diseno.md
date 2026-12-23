# Diseño de Avalancha

## La partida

- Dos jugadores, tableros de 4 × 4, a la vez y sin turnos.
- Deslizar corre todo hacia un lado; dos bolas del mismo nivel se juntan en una
  del siguiente. Después de cada movimiento que cambió algo nace una bola.
- La enésima bola de la ronda es la misma para los dos (nivel y sorteo de lugar).
- Gana la ronda quien arme la bola 8, o si el rival se traba. A los 150 s gana la
  bola más grande (y si empatan, la mayor suma).
- Se juega a 2 rondas ganadas, con un tope de 5.

## Las rocas

- Armar una bola 5 o 6 manda 1 roca; 7, 2 rocas. La 8 ya gana la ronda.
- La avalancha tarda 6 s en caer. Hay una sola en juego, como una pelota:
  - quien la espera frena una roca por cada bola 4 que arma;
  - si arma una 5 o más, la devuelve entera con sus rocas sumadas, y viaja un
    segundo más rápido en cada devolución (piso de 3 s);
  - si quien la tiró arma otra bola grande, la agranda sin demorarla.
- Cada uno elige en el celu a qué esquina del rival apunta. Se ve en el tablero
  del que la recibe mientras viaja. Sin elegir, las rocas caen al azar.
- Una roca se desliza pero no se junta con nada. La rompe una fusión pegada a ella.
- Nunca hay más de 5 rocas en un tablero; las que no entran esperan lugar.

## Sin calibrar

Todos los números viven en `core/src/config.ts` y todavía no se probaron con dos
personas: cuántas rocas, cuánto viaja la avalancha, cuánto dura la ronda y qué tan bueno es el bot.
