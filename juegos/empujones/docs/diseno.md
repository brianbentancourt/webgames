# A los empujones — Diseño

Minijuegos cortos de empujarse, para una tele y hasta diez celulares, en la línea de los party games de tablero y maldades. Minijuegos, nombre y arte propios. El nombre es provisorio.

**Estado (30 de diciembre de 2026):** publicado con tres minijuegos y la partida corta. En la rama `tablero` hay seis minijuegos y un tablero, sin publicar. Falta jugarlo con gente. Los números viven en [`config.ts`](../core/src/config.ts).

## La idea

**Un solo verbo: empujar.** El botón hace lo mismo en todos los minijuegos; lo que cambia es el lugar y cómo se gana. Se aprende una vez, y cada minijuego nuevo se explica en una línea.

## La partida

| Paso | Dura |
|---|---|
| Cartel con una línea. Ya se puede mover y empujar, sin que cuente | 6 s; 11 la primera vez |
| Tres, dos, uno | 2,4 s |
| El minijuego | de 15 a 45 s |
| Cómo salió y la tabla | 7 s |
| El último elige una maldad | hasta 8 s, y casi 3 para verla |

- Prototipo: los 3 minijuegos en orden sorteado, unos 3 minutos.
- Con 6 o más hechos: 5 sorteados, unos 6 minutos.
- El último minijuego vale doble y se avisa antes.

## Los controles

Media pantalla mueve y la otra media empuja, como en Rebote.

- El empujón es un arranque corto hacia donde apunta el pulgar. Al que toca lo manda lejos.
- Se recarga en 1,2 segundos. Errarle te deja a vos pasado de largo, cerca del borde.
- Si hay alguien casi derecho, sale derecho a esa persona.

Se descartó un botón distinto en cada minijuego: hay que aprenderlo cada vez, y el que no juega videojuegos se pierde.

## Los minijuegos

| | Minijuego | En una línea | Se gana | Trabajo |
|---|---|---|---|---|
| 1 | **Sumo en la terraza** ⭐ | Tiralos de la terraza, que se achica | Último en pie | chico |
| 2 | **La papa caliente** ⭐ | Quema: pasala de un empujón antes de que explote | Último en pie | chico |
| 3 | **Manotazo a la parrilla** ⭐ | Llevá chorizos a tu plato; si te empujan, se caen | Más chorizos | mediano |
| 4 | **El piso se cae** | La baldosa que pisás desaparece; el empujón salta un hueco | Último en pie | chico |
| 5 | **La manguera loca** | Gira un chorro que te barre; el empujón lo cruza | Último en pie | chico |
| 6 | **Un lugar a la sombra** | Quedate en la sombra, que se mueve | Más segundos | chico |
| 7 | **El carpincho suelto** | Agarralo y que no te lo saquen | Más segundos con él | chico |
| 8 | **Pintar el patio** | Las baldosas que pisás quedan de tu color | Más baldosas | chico |
| 9 | **¡Quieto!** | Corré a la meta; si la abuela mira, congelate | Orden de llegada | mediano |
| 10 | **La chancleta** | Uno maneja la chancleta y los demás escapan de su sombra | Escaparse, o aplastar a muchos | mediano |

⭐ son los tres hechos.

**Por qué Manotazo y no El piso se cae.** En la primera idea los tres eran de último en pie: el que menos juega se pasaría la noche mirando. Con Manotazo hay uno en el que nadie queda afuera y se puede remontar hasta el final. El piso se cae sería el cuarto.

### Los tres del prototipo

**Sumo en la terraza.** Desde los 6 segundos, cada 5 se cae un borde, que antes titila 2. Se corta a los 45. Con cuatro bots dura unos 18 segundos. Caerse por un empujón muestra en la tele quién fue.

**La papa caliente.**
- Hay una papa cada tres personas en pie. Con 10 explotan 4, 2, 2 y 1: queda uno en cuatro explosiones, de unos 9 segundos cada una.
- El que la tiene corre un poco más rápido, así siempre puede alcanzar a alguien.
- No se le puede devolver enseguida al que la pasó: espera de 1 segundo.
- La papa late cada vez más rápido, pero el momento exacto no se muestra.

**Manotazo a la parrilla.**
- Se lleva hasta tres chorizos, y cada uno te hace más lento.
- Guardados en el plato están a salvo.
- Los últimos 10 segundos sale el choripán dorado, que vale 5.

### Los tres prestados

Salen de otros juegos de la casa, con el mismo botón. Todos se juegan por puntos y nadie queda afuera.

| Minijuego | De dónde sale | Cómo se gana |
|---|---|---|
| **Rebote a pelotazos** 🥎 | Los mapas de Rebote y cómo pican sus balas | El botón tira una pelota. Cada pelotazo suma, y de rebote suma más |
| **Se llenó el bondi** 🚌 | Los lugares contados del bondi | Son 5 viajes: arriba entran pocos, y hay que sacar al que sobra a empujones antes de que arranque |
| **El carpincho suelto** 🦫 | El carpincho del Gran Premio | Lo agarrás y sumás segundos mientras lo tenés; un empujón y se escapa |

## El que se cae sigue jugando

En los de último en pie, vuelve como paloma: vuela por encima y el botón deja caer una sorpresa que hace patinar. Una cada 4 segundos. No suma puntos, pero puede decidir quién gana.

## El puntaje

Por puesto: 10, 7, 5, 4, 3, 2, y 1 del séptimo en adelante. El último minijuego vale doble.

- Si dos caen juntos o empatan, cobran lo mismo.
- Hasta el final hay 20 puntos en juego, así que casi siempre se puede remontar.
- Si empatan en el primer puesto al terminar, ganan juntos.

Se descartó que cobre solo el que gana: después de dos rondas la mayoría va en cero.

## Las maldades

Entre minijuegos, el que va último ve tres en el celu y elige una para el que va primero. Dura todo el minijuego siguiente. Si no elige, sale una al azar. Si el último puesto está empatado, elige el que peor salió recién.

| Maldad | Qué hace |
|---|---|
| Cabezón | Es más grande y más fácil de pegarle |
| Jabón | Patina y le cuesta frenar |
| Fideo | Empuja con la mitad de la fuerza |
| Pegame | Un cartel en la espalda: el primero que lo empuja gana 2 puntos |
| Al revés | La palanca, al revés, los primeros 10 segundos |

*Al revés* es la más graciosa y la más molesta; por eso no dura todo.

## Con cuánta gente

- De 1 a 10. Con menos de 4, los bots completan.
- **Bots flojos de entrada.** En Rebote ganaron 47 a 3; acá arrancan torpes, y contra alguien que juega al tuntún salen parejos.
- El lugar se agranda con la cantidad de gente.
- El celu que calla 4 segundos sale de ese minijuego y vuelve en el siguiente. Nadie lo espera.

## Desde otra casa

Se ve el minijuego arriba de la palanca, como en Rebote. Ningún minijuego se decide por milisegundos; en *¡Quieto!* hay un tercio de segundo de perdón.

## Qué se aprovecha

| De | Qué | Qué cambia |
|---|---|---|
| Rebote | El mando, los bots, y que la tele dibuje el presente | Hoy el tanque frena en seco: la inercia y el empujón son nuevos |
| Todos al asado | Los macacos y su pantalla para vestirlos | El dibujo es de frente: se usa parado sobre un piso visto de arriba. El celu recuerda uno solo para los dos juegos |
| Todos | Sala, QR, WhatsApp, pausa, historial, revancha | Nada |

## Lo que queda para después

Más minijuegos y más objetos. El tablero ya está: [`tablero.md`](tablero.md).

## Cómo se sabe si anda

Jugándolo con gente en la tele:

- ¿Se entendió cada minijuego sin que nadie lo explicara?
- ¿Pidieron revancha?
- ¿Se rieron los que perdieron?

Los números son de partida y se ajustan jugando.
