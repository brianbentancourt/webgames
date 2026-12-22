# Sálvese quien pueda — Diseño

## Pilares

1. **Todos juegan siempre.** Nadie espera turno y nadie queda eliminado.
2. **Todo pasa en el tablero.** Se entiende mirando la tele, sin leer.
3. **Se puede molestar a otro.** Cada turno hay forma de arruinarle el plan a alguien.
4. **El que va ganando es el blanco.** El oro es público.

## Un turno

Todos eligen en secreto (hasta 15 s; si ya eligieron las personas, se resuelve enseguida):

- **Correr:** hasta 3 casillas.
- **Bomba:** moverse 1 y tirarla en cualquier casilla. El turno siguiente no hay bomba.

La tele resuelve en orden:

1. Se mueven todos.
2. Cae el cofre, si estaba anunciado (turnos 2, 5, 8 y 11).
3. Cada uno levanta el oro de su casilla. Si hay varios, se reparte.
4. **Choque:** si uno de los que comparten casilla tiene más que los demás, suelta hasta 4 para ellos.
5. **Bombas:** agarran la casilla y las cuatro de al lado. El que está ahí pierde la mitad, que
   queda tirada cerca. También le puede tocar al que la tiró.

Los últimos 3 turnos el oro y los cofres valen doble.

## Por qué cada regla

| Regla | Para qué |
|---|---|
| Elegir a la vez | Sin esperas, y obliga a adivinar al otro |
| Correr o bomba, no las dos | Una decisión real por turno |
| Cofre anunciado | Junta a todos en un lugar: ahí se choca y se bombardea |
| Choque contra el más rico, bomba de la mitad | El que va primero no se puede relajar |
| Recarga de un turno | Que el tablero no explote entero todo el tiempo |
| Oro doble al final | Nadie está perdido antes de tiempo |
| Bots | Se puede probar solo y jugar de a dos |

## Pantallas

- **Tele:** una frase arriba (qué hacer o qué pasó), el tablero y el marcador. El turno se
  cuenta en cámara lenta: corren, levantan, caen las bombas, explotan.
- **Celular:** el mismo mapa. Las casillas claras son adonde se puede ir.
- Cada asiento tiene un animal y un color, iguales en los dos.

## Qué falta saber

Los tests juegan partidas enteras con bots: terminan, hay choques y bombazos, y no gana
siempre el mismo asiento. Si es divertido solo lo dice una mesa.
