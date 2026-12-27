# Rebote — Diseño

Un shooter de tanques visto de arriba, en la línea de los clásicos de tanques y rebotes para varios en una pantalla. Nombre, mapas, números y arte propios.

## La partida

- 3 rondas de 70 segundos en 3 mapas distintos, sorteados entre 6. Unos 5 minutos.
- Al que rompen vuelve a los 2 segundos: nadie queda afuera.
- La ronda 2 llueve cajas. En la 3 todo vale doble, así que el último todavía puede ganar.

## Puntos

| Qué | Cuánto |
|---|---|
| Romper un tanque de un tiro derecho | 1 |
| Romperlo de rebote o con un barril | 2 |
| Que sea el que va primero (👑) | 1 más |
| Que te pegue una bala tuya | -1, sin bajar de 0 |

## El joystick

- Medio celu mueve y medio tira. Se juega mirando la tele, así que no hay nada a lo que embocarle.
- La palanca aparece donde se apoya el pulgar y lo sigue si se va lejos.
- El tanque tira para donde apunta el pulgar, aunque no haya terminado de girar. Con poco empuje, gira sin moverse.
- Si el tiro salía casi derecho a alguien (13 grados), sale derecho a alguien. Los bots no tienen esa ayuda.
- Se puede jugar con el celu parado o acostado. En una compu andan las flechas y el espacio.

## Por qué así

| Regla | Para qué |
|---|---|
| Las balas rebotan dos veces y vuelven | Papelones, y tiros de billar que valen más |
| La propia lastima recién a los 0,6 segundos | Tirarle a una pared pegada no es un suicidio |
| Una sola palanca, sin apuntar aparte | Con dos palancas el que no juega videojuegos se pierde |
| La corona | Todos contra el que va ganando, sin que nadie lo organice |
| Quien no toca el celu 10 segundos, se guarda | Nadie suma puntos con alguien que fue al baño |

## Cómo viaja

El mundo vive en el servidor y avanza 60 pulsos por segundo. La tele recibe un cuadro por pulso, con la velocidad de cada uno, y sigue sola hasta el que viene: dibuja el presente. Los celulares avisan apenas se mueve el pulgar, cada 12 ms como mucho, y solo reciben algo cuando les pasa algo.

Si a la pantalla le cuesta dibujar, baja sola la definición de la pista. Se nota menos que perder cuadros.

Quien juega necesita ver la pista: en la tele o, desde otra casa, arriba del joystick (D30).

## Qué se midió

Con partidas de bots:

- Con 4 en la pista se rompe un tanque cada 2,9 segundos; con 10, cada 0,9; con 2, cada 8.
- Por partida de 4: 19 rotos de rebote, 8 en contra y 9 cambios de corona. El primero termina con unos 41 puntos y el último con unos 24.

En navegador, una partida entera con 3 celulares moviendo la palanca todo el tiempo:

- 60 pulsos por segundo exactos durante los 210 segundos; entre uno y otro, 17 ms de mediana y menos de 30 en 99 de cada 100.
- En una compu sin placa de video la tele dibuja 60 cuadros por segundo con 4 tanques y 58 con 10.
- En una máquina 4 veces más lenta, con 10 tanques, pasó de unos 8 a unos 20 cuadros por segundo desde que baja sola la definición.
- Un pulso pesa 385 bytes: 23 KB por segundo a la tele.
- Con 1, 2 y 5 teles en la misma sala, cada una recibe los mismos 60 cuadros por segundo.

Cuánto tarda el tanque en responderle al pulgar, antes y ahora, está en D32.

## Qué falta saber

- Si la demora sigue molestando con teléfonos y una tele de verdad. Al jugarlo se sentía; después se bajó (D32) y todavía no se volvió a jugar.
- Si los bots son buenos rivales para alguien que recién agarra el joystick. En las dos partidas jugadas ganaron por mucho: 47 a 3 y 41 a 1, con la demora de antes.
