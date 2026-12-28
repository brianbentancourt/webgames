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

## Las apuestas

Quien quedó afuera, plantado o quemado, apuesta quién se quema. Si acierta suma 3 al cerrar la ronda; si
erra no pierde nada.

- **Una por ronda y no se cambia.** Se puede hacer mientras alguien siga jugando.
- **También vale "nadie más".** Gana si no se quema ninguno de los que seguían cuando apostó. Sin eso, con
  uno solo jugando habría una única opción.
- **Se ve en la tele** a quién le apostó cada uno: es para gritar.
- **Los bots no apuestan.**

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
| Las apuestas | De a muchos, el que quedó afuera miraba un celu vacío más de un minuto |
| Las cartas comunes salen a 150 ms y lo demás a 450 | De a 10 el reparto se hacía largo. La que quema va despacio: tiene que caer antes de que se diga |
| El celu muestra siempre tus cartas y las de todos | Para especular: a quién tirarle y si conviene otra. Con tele, las ajenas aparecen al mismo tiempo que allá, para no adelantar quién se quema |
| El celu suena solo si no hay tele | Con tele suena ella, y todos los celulares a la vez serían un lío. Se silencia con el 🔊 |
| Quien abandona deja un bot en su lugar, con sus puntos | Los demás no esperan a alguien que ya no está, ni cambia el reparto. Si era la última persona, la sala vuelve a la espera |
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
| Minutos | 5,1 | 6,2 | 7,0 | 8,6 |
| Minutos sin apuestas ni reparto rápido | – | 6,8 | – | 9,9 |
| Peor espera entre dos decisiones propias, en segundos | 35 | 50 | 61 | 80 |
| Peor espera sin apuestas ni reparto rápido | – | 66 | – | 105 |
| Apuestas por persona | 2,2 | 3,2 | 3,4 | 3,7 |
| Apuestas que aciertan | 43 % | 37 % | 36 % | 34 % |
| Rondas | 5,9 | 4,9 | 4,5 | 4,3 |
| Mosquitos que salen | 2,1 | 3,5 | 4,9 | 8,0 |
| Mapaches que salen | 2,1 | 3,8 | 5,5 | 10,4 |
| Robos que queman | 16 % | 8 % | 5 % | 3 % |
| Gana quien más mosquitos y mapaches sacó | 56 % | 28 % | 26 % | 18 % |
| Gana quien más hielos y remolinos sacó | 56 % | 29 % | 19 % | 13 % |
| Ganaría cualquiera, al azar | 50 % | 25 % | 17 % | 10 % |

Sacar más de las nuevas ayuda, pero no decide: de a 4, quien más saca pierde dos de cada tres partidas.

## Qué falta saber

Si es divertido solo lo dice una mesa. De los ataques nuevos, sobre todo, cuánto miedo da robar: los
bots le roban a quien menos los quema, y por eso se queman poco. Una persona se va a tentar más.
