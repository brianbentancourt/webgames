# Sálvese quien pueda — Diseño

## Pilares

1. **Todos juegan siempre.** Nadie espera turno y nadie queda eliminado.
2. **Todo pasa en el tablero.** Se entiende mirando la tele, sin leer.
3. **Se puede molestar a otro.** Cada turno hay forma de arruinarle el plan a alguien.
4. **El que más lleva es el blanco.** El oro es público, y solo se pierde el que llevás encima.

## Un turno

Todos eligen en secreto (hasta 15 s; si ya eligieron las personas, se resuelve enseguida):

- **Correr:** hasta 3 casillas.
- **Bomba:** moverse 1 y tirarla en cualquier casilla. El turno siguiente no hay bomba.

La tele resuelve en orden:

1. Se mueven todos.
2. Cae el cofre, si estaba anunciado (turnos 2, 5, 8 y 11).
3. Cada uno levanta el oro de su casilla. Si hay varios, se reparte.
4. **Choque:** si uno de los que comparten casilla lleva más que los demás, suelta hasta 4 para ellos.
5. **Bombas:** agarran la casilla y las cuatro de al lado. El que está ahí pierde la mitad de lo que
   lleva: la mitad de eso es para el que la tiró (se reparte si fueron varios) y el resto queda
   tirado cerca. También le puede tocar al que la tiró, y ahí nadie cobra.
6. **Carpa:** el que terminó en su casilla guarda todo lo que lleva. Lo guardado cuenta para ganar y
   no se pierde. Si alguien la usó, el turno siguiente aparece en otro lado; si no, se queda.
7. **Agua:** en los últimos 3 turnos se inunda el borde, un anillo por turno. Al que agarra le saca la
   mitad de lo que lleva y lo devuelve a la orilla. El oro del piso que queda abajo se pierde.

Lo que se va a inundar se ve en azul mientras se elige, y un turno antes la tele avisa.

## Por qué cada regla

| Regla | Para qué |
|---|---|
| Elegir a la vez | Sin esperas, y obliga a adivinar al otro |
| Correr o bomba, no las dos | Una decisión real por turno |
| Cofre anunciado | Junta a todos en un lugar: ahí se choca y se bombardea |
| Choque contra el más rico, bomba de la mitad | El que va primero no se puede relajar |
| Recarga de un turno | Que el tablero no explote entero todo el tiempo |
| Botín para el que tira | Acertar da algo, y la tele dice quién fue: nace la venganza |
| El botín se cobra después de todas las bombas | Dos que se vuelan entre sí no dependen del orden |
| La carpa guarda después de las bombas | Ir a guardar es un riesgo: los demás saben adónde vas |
| La carpa se muda al usarla | Nadie se instala a vivir ahí |
| El agua | Junta a todos en una isla para el final. Reemplaza al oro doble, que hacía que los primeros 9 turnos pesaran poco |
| El agua no elimina | Todos juegan siempre |
| Bots | Se puede probar solo y jugar de a dos |

## Pantallas

- **Tele:** una frase arriba (qué hacer o qué pasó), el tablero y el marcador. El turno se
  cuenta en cámara lenta: corren, levantan, caen las bombas, explotan.
- **Celular:** el mismo mapa. Las casillas claras son adonde se puede ir.
- Cada asiento tiene un animal y un color, iguales en los dos.

- El celular no cuenta lo que pasó hasta que la tele lo mostró (`core/src/momentos.ts`).

## Medido

Seiscientas partidas por mesa, todas de bots. Los bots le apuntan mucho al que más lleva: sirve para
comparar reglas, no para saber cómo juega una mesa.

| Jugadores | 2 | 4 | 6 | 10 |
|---|---|---|---|---|
| Gana el que iba primero en el turno 9 | 75 % | 48 % | 30 % | 23 % |
| Lo mismo, con oro doble al final | 69 % | 40 % | 29 % | 21 % |
| Lo mismo, antes de la carpa y el agua | 61 % | 29 % | 18 % | 13 % |
| Veces que se guarda por partida | 3,0 | 4,9 | 5,4 | 7,3 |
| Mojados por partida | 0,2 | 0,5 | 0,4 | 0,6 |

## Qué falta saber

Los tests juegan partidas enteras con bots: terminan, hay choques y bombazos, y no gana
siempre el mismo asiento. Si es divertido solo lo dice una mesa.
