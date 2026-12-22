# El Colado — Diseño

Estado: **jugable y publicado (2026-12-22). Falta probarlo con gente.** La tele todavía no tiene
sonido.

Todos dibujan juntos una palabra, un trazo por turno. Uno no sabe cuál es y disimula.
El género ("uno no sabe") ya existe en juegos de mesa; nombre, palabras y arte son propios.

De 3 a 10 personas, unos 10 minutos, sin bots.

## Pilares

1. **La charla es el juego.** El celular se toca pocos segundos; lo demás es mirarse.
2. **No hace falta saber dibujar.** Un solo trazo por vez.
3. **Nadie queda afuera.** Al colado descubierto no se lo elimina: todavía puede adivinar.
4. **La tele nunca muestra el secreto** antes de la revelación.

## Una ronda

| Fase | Dura | Celular | Tele |
|---|---|---|---|
| `ver` | 10 s, o hasta que todos tocan "ya la vi" | Categoría y palabra. El colado: categoría y "sos el colado" | Categoría y orden de turnos |
| `dibujar` | 20 s por turno | El que le toca dibuja sobre lo que ya hay; los demás miran | El lienzo, a quién le toca |
| `votar` | 60 s, o hasta que votan todos | Elegir a quién (no a uno mismo). Se puede cambiar | El dibujo, quién ya votó (no a quién) |
| `adivinar` | 20 s, solo si lo agarran | El colado elige entre 6 palabras de la categoría | Las 6 palabras |
| `revelar` | 12 s | Lo que sumaste | Los votos, quién era, la palabra |

- **Orden:** al azar en cada ronda. El colado puede salir primero; tiene la categoría para arrancar.
- **Vueltas:** 2 con hasta 6 jugadores, 1 con 7 o más, para que la ronda no se haga larga.
- **Trazo:** de que apoyás el dedo a que lo levantás. Se ve en el celular y se puede borrar y
  rehacer hasta tocar "mandar". Si vence el tiempo se manda lo que haya; si no hay nada, se pierde
  el turno.
- **Color:** cada asiento tiene el suyo, así se sabe quién hizo qué.
- **Votación:** se habla libremente. Al colado se lo agarra solo si tiene **más votos que
  cualquier otro**; con empate, zafa.
- **La palabra se muestra mientras se mantiene apretado.** En un sillón se ven las pantallas.
  La del colado se ve igual que las otras desde lejos: mismo color y mismo tamaño.

## Puntos

| Qué pasó | Colado | Los que lo votaron | El resto |
|---|---|---|---|
| Zafa | 3 | 0 | 0 |
| Lo agarran y adivina | 2 | 1 | 0 |
| Lo agarran y no adivina | 0 | 2 | 1 |

Son 4 rondas. El colado se sortea en cada una; haberlo sido baja la probabilidad de repetir, pero
nunca la deja en cero, para que no se pueda deducir por descarte. Los empates al final se
comparten.

## Las palabras

Una lista propia en `core/src/palabras.ts`, sin LLM: categorías (animales, comidas, cosas de la
casa, lugares, transportes, oficios) con al menos 30 palabras cada una. Cada palabra tiene que
poder dibujarse de muchas formas. En una partida no se repite categoría ni palabra.

## Cómo se arma

`core`, `tv` y `control`, copiando la forma de `juegos/unamas` (D26).

**Estado y fases.** Motor puro (estado, comando) → (estado, efectos), con azar sembrado.
`intro → ver → dibujar (× turnos) → votar → [adivinar] → revelar → ver | final`.

**Jugadas nuevas del protocolo:**

| Mensaje | Contenido |
|---|---|
| `visto` | — |
| `trazo` | `puntos`: de 2 a 200 pares enteros entre 0 y 1000 |
| `votar` | `a`: id de jugador |
| `adivinar` | `palabra`: una de las 6 ofrecidas |

El lienzo es cuadrado y las coordenadas son relativas, así se ve igual en cualquier pantalla. El
celular simplifica el trazo antes de mandarlo. La tele lo anima al recibirlo.

**Vistas.** La de la tele no lleva la palabra ni quién es el colado hasta `revelar` (salvo en
`adivinar`, donde el colado ya se sabe). La del colado nunca lleva la palabra. Hay que testear las
dos cosas.

**Servidor.** Se enchufa en `motores.ts` y `juegos.ts`, con `jugadoresMin: 3`. Con `nombresBot`
vacío `mesa()` no agrega ninguno; los clientes no muestran la opción de bots. Además van el
paquete `@colado/core` en `apps/servidor/package.json` y los tres `package.json` en el
`Dockerfile`.

**Desconexiones.** El turno de un desconectado vence solo. Al reconectar llega el estado y se
repinta. Sin voto a tiempo, no cuenta.

**Sin tele** el celular ya muestra el lienzo, así que el juego funciona igual.

## Orden para construirlo

1. `core` con tests: partida entera, puntajes, empates y vistas sin filtraciones.
2. Servidor y celular: dibujar y mandar el trazo.
3. Tele: lienzo, votación y revelación.
4. Prueba con varios celulares y recién ahí pasa de `en_obra` a `jugable`.

## Qué falta saber

Solo una mesa puede decirlo: si 20 s por turno es mucho, si 2 vueltas alcanzan, si el colado zafa
demasiado y si adivinar entre 6 es muy fácil.
