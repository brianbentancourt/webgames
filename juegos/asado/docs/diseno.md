# Todos al asado — Diseño

Plataformas cooperativo, en la línea de los clásicos de saltar tubos, para una tele y hasta diez celulares. Personajes, recorrido, reglas y arte propios.

## La partida

- Unos dos minutos: 12 segundos para probar los botones y 100 de fuego. En la revancha, 5 para acomodarse.
- Hay que llegar a la parrilla antes de que se apague el fuego. El reloj corre hasta que lleguen todos.
- Si se apaga con alguien ya en la parrilla se come igual, pero con dos estrellas como mucho.
- Ganan o pierden juntos. Al final, un premio para cada uno.

## Lo que obliga a jugar juntos

| Qué | Cómo se pasa |
|---|---|
| Paredes altas | Uno abajo y otro salta desde su cabeza; con cuatro o más, dos abajo. El que sube tira la soga |
| La reja | Está abierta mientras alguien pisa el botón; el que pasó pisa el del otro lado |
| La burbuja | El que se cae vuelve flotando y alguien lo tiene que tocar |

Con menos gente, un cajón cubre a los que faltan. Se puede jugar solo.

## Guardar o seguir

- Quedarse quieto en un tanque de agua guarda las empanadas para todos.
- Seguir de largo cargado hace que valgan más, y a ese tanque ya no se vuelve. El que se cae pierde lo que lleva.
- La tercera estrella pide más empanadas de las que hay: alguien se la tiene que jugar.

## Vapor y macetas

- El caño avisa con un humito y larga un chorro que no se puede saltar: se espera.
- Donde se marca una sombra cae una maceta.
- Las dos revolean y sacan tres empanadas, igual que una paloma, pero no se espantan. Salen del pulso, sin nada en la red.

## Tirar empanadas

- Gasta una de las que se llevan. En el calentamiento es gratis, para probar el botón.
- Se apunta sola: primero la paloma o la burbuja más cercana de adelante, después una burbuja de atrás, y si no un compañero de adelante.
- A la paloma la espanta, a la burbuja la revienta de lejos, y el compañero se la queda. Al que ya está en la parrilla se le guarda.
- Una rescatada sobre un hueco aparece al lado de quien tiró.

## El fuego

- Es el reloj: la llama del marcador y la del parrillero se achican con el tiempo que queda, y al perder queda el humo.
- `tv/src/fuego.ts` la calcula en una grilla de 80 × 64, 30 veces por segundo, y la agranda. Es una sola para los dos lugares: una tele lenta no da para más.

## Los macacos

- Cada uno elige bicho, color, gorro, detalle y extra desde la sala, o al terminar para la próxima. El celu lo recuerda.
- Es solo aspecto: nadie corre ni salta distinto.
- No hay dos con el mismo bicho y el mismo color. Si coinciden, al que está más atrás en la lista le cambia el color; al que no eligió le toca un bicho libre (`core/src/aspecto.ts`).
- La tele y el celu usan el mismo dibujo, `tv/src/macaco.ts`.

## Para todos

- La parrilla es mitad carne y mitad morrón, choclo y provoleta, separadas. Las empanadas son de carne, de humita y de queso y cebolla.
- Es solo dibujo: valen lo mismo y no se le pregunta a nadie qué come. Lo que se junta es del grupo.

## Los celulares

- Medio celu corre y medio salta, con el de tirar arriba. Sin empanadas, ese pedazo también salta. Se juega mirando la tele.
- Avisan una vez por segundo que siguen ahí. El que calla 4 segundos sale de la terraza, y el cajón cubre su lugar: nadie espera a un celu bloqueado. Apenas toca, vuelve.
- El que entra con la partida empezada espera a la próxima.

## Sonido

- Suena la tele. El celu solo suena si juega desde lejos: muestra la misma página.
- El servidor no manda sonidos: `tv/src/oido.ts` compara una vista con la siguiente y decide, y `tv/src/sonido.ts` los sintetiza.
- Cada persona salta con su nota, y cada empanada que se suma suena más aguda.
- No hay música: se juega hablando.

## Sin bots

La torre y la reja piden ponerse de acuerdo hablando, y con un bot no se puede.

## Cómo viaja

El mundo vive en el servidor y avanza 60 pulsos por segundo. La tele recibe un cuadro por pulso y corre la misma física (`core/src/fisica.ts`) para dibujar el presente. Los personajes, las palomas y los andamios salen de ahí, así nada se ve corrido.

`core/src/piloto.ts` juega solo: lo usan las pruebas para asegurar que el recorrido se puede terminar con cualquier cantidad de gente.

## Falta

- Jugarlo con gente: el recorrido largo no se probó todavía.
- Dos terrazas más.
