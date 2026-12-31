# A los empujones — El tablero y los objetos

**Estado (30 de diciembre de 2026):** programado con lo recomendado y los cinco objetos ⭐, más tres minijuegos que salen de otros juegos de la casa. Falta jugarlo con gente. Los minijuegos están en [`diseno.md`](diseno.md); las reglas, en [`tablero.ts`](../core/src/tablero.ts).

## La idea

Los minijuegos dicen cuánto podés caminar. El tablero, a quién se la complicás.

Tres reglas para que la gracia esté en jugarlo:

1. **Todos juegan a la vez.** Nadie mira a otros nueve tirar un dado.
2. **Siempre hay algo para elegir.** Ningún paso con una sola opción.
3. **El celu muestra qué va a pasar** antes de confirmar. Nadie cuenta casilleros de cabeza.

## Cómo se gana

Hay copas en el tablero. **Pasás por una y es tuya**; aparece otra lejos de todos. Después de seis rondas gana quien tiene más.

- 2 copas a la vez; 3 si son ocho personas o más.
- En la última ronda cada copa vale dos, y se avisa antes.
- Si empatan arriba, lo definen en un sumo entre ellos. Los demás vuelan de palomas.

## Una ronda

| Paso | Dura |
|---|---|
| Minijuego: cartel, tres dos uno, jugar y ver cómo salió | unos 38 s |
| Cuántos pasos ganó cada uno | 5 s |
| Todos eligen en el celu | hasta 16 s, y 25 la primera vez; menos si ya eligieron todos |
| La tele muestra los objetos y las caminatas | unos 8 s |

Es cerca de un minuto por ronda: **la partida entera, entre 6 y 8 minutos**.

## El tablero

El patio visto de arriba: una vuelta de 24 casilleros y una cruz por el medio, que sirve de atajo. Son 29 en total, y entre dos cualesquiera hay 10 pasos como mucho. Se ve entero en la tele, sin mover la cámara.

| Casillero | Qué hace si terminás ahí |
|---|---|
| **Caja** (8) | Te da un objeto |
| **Maldad** (4) | Le mandás una maldad a alguien para el próximo minijuego. A quién se elige junto con la jugada; cuál, sale sorteada |
| **Liso** | Nada |

No hay casilleros de castigo: como cada uno elige dónde parar, nadie pararía ahí. Lo malo te lo hacen los demás.

Las maldades de ahora (Cabezón, Jabón y las otras) pasan a ese casillero, y se saca la pausa de casi 11 segundos en la que elige una sola persona.

## Tu jugada

**Los pasos salen del minijuego:** 6 para el primer puesto, 5 para el segundo, 4 para el tercero y 3 para el resto.

En el celu ves el tablero con los casilleros a los que llegás. Tocás uno y, si querés, un objeto. Abajo dice qué pasa: «Agarrás la copa», «Te llevás una caja», «Quedás a 2 de la copa».

La decisión de cada ronda es ir a la copa, juntar un objeto o frenar a alguien.

**El orden en la tele es siempre el mismo:**

1. Se levantan los escudos.
2. Vuelan los objetos, empezando por quien salió mejor en el minijuego.
3. Caminan todos a la vez, un casillero por paso.
4. Se cobran las cajas y las maldades.

- Si te movieron antes de caminar, igual vas hacia donde elegiste, hasta donde te den los pasos.
- Con el gancho elegís adónde ir desde el lugar del otro: primero cambian y después caminás.
- Si dos llegan a la copa en el mismo paso, es de quien salió mejor en el minijuego.
- Se puede compartir casillero.
- Si no elegís a tiempo, caminás hacia la copa más cercana y guardás los objetos.

## Los objetos

Se llevan hasta dos y se usa uno por ronda, además de caminar. Salen de las cajas, y quien termina el minijuego en el último puesto recibe uno de regalo.

| | Objeto | Qué hace | Trabajo |
|---|---|---|---|
| 1 | **Guante** ⭐ | Una trompada a distancia: manda a alguien 3 casilleros atrás | chico |
| 2 | **Gancho** ⭐ | Cambiás de lugar con quien quieras | chico |
| 3 | **Banana** ⭐ | Queda en el casillero del que salís. Al primero que pasa, lo frena ahí | chico |
| 4 | **Escudo** ⭐ | Esta ronda no te hacen nada: ni objetos, ni bananas, ni maldades | chico |
| 5 | **Zapatillas** ⭐ | 3 pasos más | chico |
| 6 | **Imán** | Le sacás un objeto a alguien | chico |
| 7 | **Petardo** | Lo dejás en un casillero: explota en la ronda siguiente y corre a todos los de al lado | mediano |
| 8 | **Correntada** | Todos los demás retroceden 1 casillero | chico |
| 9 | **Mudanza** | Una copa se va a otro lado | chico |
| 10 | **Mano larga** | Le robás una copa a alguien que esté a 2 casilleros o menos | mediano |

⭐ son los cinco que haría primero: dos para atacar, una trampa, una defensa y uno para correr.

**Atrás** es siempre alejarse de la copa que tenía más cerca. Nunca te deja sobre una copa: sería un premio.

**Mano larga** es la más cruel. La dejaría para cuando se sepa si el grupo se ríe o se enoja.

## Lo que dicen las cuentas

Con el juego ya programado, en 36 partidas de bots: dura unos 7 minutos si eligen en 12 segundos, y termina sin copas el 14 % de los que juegan (con 4 o 6) o el 25 % (con 10). Lo que sigue es de antes de programarlo.

Simulé al menos 700 partidas por caso, con 4, 6 y 10 bots que van a la copa más cercana y molestan a quien va primero. Los minijuegos se sortearon y los casilleros de maldad no entraron. Sirve para descartar lo que no anda, no para saber si divierte.

| Pregunta | Resultado |
|---|---|
| ¿Ganar con tres copas, en ocho rondas? | No: con cuatro bots y una copa por vez, solo llega entre el 21 y el 30 % de las partidas. Por eso son rondas fijas |
| ¿Los objetos dan vuelta la partida? | Sí: con seis bots parejos, quien va arriba en la mitad termina arriba el 45 % de las veces; sin objetos, el 60 % |
| ¿Jugar bien los minijuegos sirve? | Sí: entre cuatro, quien mejor los juega termina arriba en la mitad de las partidas |
| ¿Hay empates? | Muchos: entre el 27 y el 39 %. Por eso el desempate es un sumo y no una victoria compartida |
| ¿Alguien termina sin copas? | Con diez, entre el 27 y el 33 %. Es lo más flojo; si molesta, probaría con 4 copas a la vez |

## Con cuánta gente

- De 1 a 10, y los bots completan hasta cuatro, como ahora.
- Los bots eligen a quién molestar al azar entre los tres primeros, para que no parezca que se ensañan con alguien.
- **Desde otra casa** anda igual: el tablero está en el celu y nada depende de los reflejos.

## Qué pasa con el juego de ahora

Queda como **partida corta** de 3 minutos, y el tablero es la **partida larga**. Se elige en la sala; si nadie toca nada, va con tablero.

Con seis rondas y seis minijuegos, no se repite ninguno.

## En qué orden lo haría

1. ~~El tablero con copas y pasos, más los cinco objetos ⭐.~~ Hecho, con tres minijuegos sacados de otros juegos.
2. Jugarlo con gente en la tele.
3. *El piso se cae* y *La manguera loca*.
4. Más objetos, según qué haya hecho reír.

## Lo que se eligió

| Decisión | Quedó | La otra |
|---|---|---|
| De dónde salen los pasos | Del puesto en el minijuego | Un dado para todos a la vez: más suerte, y el minijuego pesa menos |
| Cómo se consigue la copa | Pasando por el casillero | Pagándola con lo que juntás en los minijuegos: más para pensar y una cosa más que explicar |
| Cuánto dura | 6 rondas, unos 8 minutos | 10 rondas, unos 12 minutos |
| Qué objetos | Los cinco ⭐ | Cambiar los que quieras de la lista |

## Cómo se sabe si anda

- ¿Eligen antes de que se acabe el tiempo?
- ¿Se entiende en la tele quién le hizo qué a quién?
- ¿Se ríen o se enojan cuando les pegan?
- ¿Quien va último cree que todavía puede ganar?
