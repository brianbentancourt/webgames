# Juegos

Juegos web para jugar con amigos en el living. **La TV es el tablero, los celulares
son las cartas.**

Nada de esto es para jugar solo ni con desconocidos: la premisa es gente
sentada en el mismo sillón, hablando. Al que está en otra casa se lo invita por WhatsApp (D30). El menú vive en la raíz y cada juego cuelga de
su ruta.

## Los juegos

| Juego | Jugadores | Dura | Estado |
|---|---|---|---|
| [Sálvese quien pueda!](juegos/salvese/) — correr por el oro y bombardear a tus amigos en un tablero, todos a la vez | 1 a 10 | 4 min | jugable, falta playtest con gente |
| [¡Una más!](juegos/unamas/) — pedir otra carta o plantarse, sin repetir número | 1 a 10 | 7 min | jugable, falta playtest con gente |
| [Avalancha](juegos/avalancha/) — duelo de tableros: juntar bolas de nieve y tirarle rocas al otro | 1 a 2 | 6 min | jugable, falta playtest con gente |
| [Batalla Naval](juegos/naval/) — dos equipos, cada uno vota dónde disparar | 1 a 10 | 10 min | jugable, falta playtest con gente |
| [El Colado](juegos/colado/) — dibujar juntos una palabra, y uno no sabe cuál es | 3 a 10 | 10 min | jugable, falta playtest con gente |
| [Gran Premio Carpincho](juegos/carpinchos/) — apostar en plena carrera; los que corren se trepan unos a otros | 1 a 10 | 6 min | jugable, falta playtest con gente |
| [Rebote](juegos/rebote/) — tanques y balas que rebotan; el celu es el joystick | 1 a 10 | 5 min | jugable, falta playtest con gente |
| [Se llenó el bondi](juegos/bondi/) — cartas de números; el sexto no entra y se come las quejas | 1 a 10 | 6 min | jugable, falta playtest con gente |
| [Todos al asado](juegos/asado/) — plataformas entre todos: correr, saltar y hacerse torre para llegar a la parrilla | 1 a 10 | 2 min | jugable, falta playtest con gente |
| [A los empujones](juegos/empujones/) — un tablero con objetos para molestar y minijuegos con un solo botón: empujar | 1 a 10 | 8 min, o 3 la corta | tablero y seis minijuegos, falta playtest con gente |

Qué otros se podrían sumar, y por qué: [`docs/juegos-candidatos.md`](docs/juegos-candidatos.md).

## Estructura

```
/apps
  /portal      el menú — lista los juegos, no sabe nada de ninguno
  /servidor    proceso único: salas, WebSocket y sirve todos los estáticos
/juegos
  /salvese    un juego es una carpeta con todo lo suyo adentro
    /core        tipos y reglas, sin dependencias de framework
    /tv          cliente de TV
    /control     cliente de celular
    /docs        diseño y specs de este juego
/docs
  decisiones.md  por qué las cosas son como son, con lo que se descartó
  juegos-candidatos.md  qué juegos de mesa darían para esto, en orden
  deploy.md      dónde corre esto
/deploy
  /cloudflared   publicar el repo en un dominio propio
```

**Agregar un juego** es agregar una carpeta en `/juegos`, una entrada en
`apps/servidor/src/juegos.ts` y enchufar sus reglas en `apps/servidor/src/motores.ts`.
De la primera lista salen las rutas que se montan y la lista que
pinta el menú: no hay una segunda lista que se pueda desincronizar.

## Cómo se corre

```
pnpm install
pnpm dev          # servidor 8787 · portal 5172 · tv 5173 · control 5174
```

Los celulares entran por la IP de la máquina en la misma red: alcanza para las
primeras mesas y no hace falta desplegar nada.

`pnpm -r typecheck` · `pnpm test` · `pnpm -r build` — o las tres seguidas con
`pnpm verificar`. Ninguna de las dos primeras mira CSS ni assets: el `build`
es el que hubiera agarrado el bundle de la TV roto que las otras dos dejaron
pasar en verde. Correrlo antes de todo deploy.

## Cómo se publica

```
docker compose up -d --build
```

Un contenedor que sirve el menú, los clientes de cada juego y el WebSocket desde el
mismo origen, más un túnel de Cloudflare que lo publica con HTTPS sin abrir puertos
en el router. Pasos en [`deploy/cloudflared/README.md`](deploy/cloudflared/README.md),
el porqué en [`docs/deploy.md`](docs/deploy.md).

## El panel de administración

En `/admin`: qué se juega, cuánto, quiénes, y las salas abiertas ahora. Se entra con la clave que
se ponga en `ADMIN_CLAVE`, en el `.env` (12 caracteres o más); sin ella no existe. Lo jugado queda en
`datos/partidas.jsonl`, que en Docker es un volumen. El porqué, en D35.

## Lo que comparten todos los juegos

**El estado vive en el servidor. La TV solo se suscribe y pinta.** Las animaciones se
disparan por transición de estado, nunca por lógica del cliente. Eso hace que
reconectar sea trivial —llega el estado, se repinta— y que una app nativa de TV en el
futuro sea una carcasa alrededor del mismo cliente web, no un port.

**El modelo no lleva el estado.** El motor determinista lleva reglas y resolución; el
LLM elige de un menú de jugadas válidas que le arma el motor y escribe la piel.

Las dos están argumentadas en [`docs/decisiones.md`](docs/decisiones.md).
