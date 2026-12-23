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
- El tanque tira para donde va. Con poco empuje, gira sin moverse.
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

El mundo vive en el servidor y avanza 30 pulsos por segundo. La tele recibe un cuadro por pulso y dibuja entre uno y otro. Los celulares mandan hasta 20 avisos por segundo y solo reciben algo cuando les pasa algo.

Necesita la tele: sin la pista no hay nada que mirar.

## Qué se midió

Con partidas de bots:

- Con 4 en la pista se rompe un tanque cada 2,7 segundos; con 10, cada 0,8; con 2, cada 7.
- Por partida de 4: 19 rotos de rebote, 6 en contra y 9 cambios de corona. El primero termina con unos 45 puntos y el último con unos 25.

En navegador, una partida entera con 3 celulares moviendo la palanca todo el tiempo:

- 30 pulsos por segundo exactos durante los 210 segundos; entre uno y otro, 32 ms de mediana y 75 en el peor caso.
- La tele dibuja 60 cuadros por segundo en 1920×1080 y la memoria no crece.
- Un pulso pesa 600 bytes: 18 KB por segundo a la tele. Cada celu manda 17 avisos por segundo.

## Qué falta saber

- Si la demora entre el dedo y la tele molesta con teléfonos de verdad, sobre todo entrando por internet y no por el WiFi de la casa.
- Si los bots son buenos rivales para alguien que recién agarra el joystick.
