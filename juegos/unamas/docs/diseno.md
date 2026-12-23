# ¡Una más! — Diseño

Un juego de "tentar la suerte" en la línea de Flip 7, con nombre, mazo y arte propios.

## El mazo

| Carta | Cuántas | Qué hace |
|---|---|---|
| Números 1 a 10 | tantas como su valor (el 10 sale diez veces) | Suman. Repetir uno quema la ronda |
| +2 +4 +6 +8 | una de cada | Suman aparte |
| ×2 | 1 | Duplica los números |
| 🍀 trébol | 3 | Salva una vez de un repetido |
| 🧊 hielo | 3 | Elegís a quién plantar: guarda lo que tiene y sale |
| 🌪️ remolino | 3 | Elegís quién come 3 cartas seguidas |
| 🦟 mosquito | 3 | Elegís a quién sacarle 5 puntos de la ronda, sin bajar de 0 |
| 🦝 mapache | 3 | Elegís a quién robarle una carta al azar. Si repite un número tuyo, te quemás |

## Una ronda

1. Cada uno recibe una carta, que nunca es un ataque.
2. Todos eligen a la vez (hasta 12 s): pedir o plantarse. Sin elegir, se planta.
3. Se reparte. Si salió un ataque (las últimas cuatro de la tabla), quien lo sacó elige a quién
   tirárselo (hasta 10 s).
4. Se repite hasta que nadie queda jugando. Juntar 6 números distintos planta solo, con +15.

Se juega hasta que alguien llega a 100, con un máximo de 12 rondas.

## Los ataques, caso por caso

- **A quién.** Solo a quien sigue en la ronda: plantarse pone a salvo. El hielo y el remolino se los
  puede tirar uno mismo; el mosquito y el mapache, no.
- **Queda uno solo a quien tirarle.** Le cae sin preguntar.
- **No queda nadie.** El mosquito pica a quien lo sacó. El mapache se pierde, y se avisa.
- **Quien apunta se fue o no elige a tiempo.** Cae al azar entre los posibles.
- **El mosquito** queda en la mano de quien lo recibió, como una carta más: un mapache se lo puede llevar.
- **El mapache** se lleva cualquier carta. Si repetís, el trébol te salva; si era el sexto número
  distinto, completás.
- **Quien ya salió de la ronda** igual tira lo que le había salido. Si es el mapache, lo robado va al
  descarte.
- **Varios a la vez** caen en este orden: mosquito, mapache, hielo, remolino. El hielo no salva de lo
  que ya venía.

## Por qué así

| Regla | Para qué |
|---|---|
| Elegir a la vez | Sin turnos ni esperas, y el que dice "yo sigo" puede estar mintiendo |
| Ataques | Hay forma de arruinarle el plan a otro |
| Rondas cortas | El que se plantó o se quemó espera poco |
| El mosquito saca 5 | Se resta de cabeza. De 4 a 10 la duración casi no cambia |
| El mapache roba al azar | Si se eligiera la carta, robar no tendría riesgo |
| La primera carta no es un ataque | Con una carta por cabeza no hay plan que arruinar, y a quien congelan le toca mirar toda la ronda |
| Meta de 100, y no de 120 | Con mosquitos y robos se junta menos por ronda. Sin bajarla, de a 4 la partida se iba de 7 a 8,5 minutos |
| No hay carta para cambiar | Pide elegir dos cosas, la tuya y la del otro: más lenta y más difícil de explicar |

## Medido

Doscientas partidas por mesa con personas simuladas: juegan como los bots y tardan de 2 a 7 segundos
en tocar. Se repite con `npx vitest run juegos/unamas/core/src/simulacion.test.ts`.

| Personas | 2 | 4 | 6 | 10 |
|---|---|---|---|---|
| Minutos | 5,6 | 6,7 | 7,7 | 9,6 |
| Minutos antes del mosquito y el mapache | 5,6 | 6,6 | 7,8 | 10,0 |
| Rondas | 6,1 | 5,0 | 4,7 | 4,4 |
| Mosquitos que salen | 2,2 | 3,7 | 5,2 | 8,0 |
| Mapaches que salen | 2,2 | 4,0 | 5,9 | 10,7 |
| Robos que queman | 11 % | 7 % | 5 % | 3 % |
| Gana quien más mosquitos y mapaches sacó | 61 % | 35 % | 27 % | 16 % |
| Gana quien más hielos y remolinos sacó | 55 % | 30 % | 21 % | 12 % |
| Ganaría cualquiera, al azar | 50 % | 25 % | 17 % | 10 % |

Sacar más de las nuevas ayuda, pero no decide: de a 4, quien más saca pierde dos de cada tres partidas.

## Qué falta saber

Si es divertido solo lo dice una mesa. De los ataques nuevos, sobre todo, cuánto miedo da robar: los
bots le roban a quien menos los quema, y por eso se queman poco. Una persona se va a tentar más.
