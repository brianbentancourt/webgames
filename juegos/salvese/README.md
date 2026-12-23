# Sálvese Quien Pueda

Party game web para jugar en el living. **La TV es el tablero, los celulares son los controles.**

Un tablero con oro, rocas y amigos. Doce turnos. En cada uno, todos eligen a la vez en el
celular adónde correr o dónde tirar una bomba, y la tele lo resuelve de un saque.
Lo que se guarda en la carpa queda a salvo, y en los últimos turnos sube el agua.
Gana el que junta más oro.

De 1 a 10 personas (los bots completan la mesa hasta 4). Unos 3 a 5 minutos.

## Las piezas

```
/core      reglas, vistas, protocolo y bots; puro y determinista
/tv        la tele: tablero, marcador, animaciones y sonidos
/control   el celular: el mismo mapa en chico, para tocar adónde ir
/docs      por qué el juego es así
```

Las salas y el WebSocket son del repo: viven en [`apps/servidor`](../../apps/servidor).

Las reglas y su porqué están en [`docs/diseno.md`](docs/diseno.md). Los números se calibran en
[`core/src/config.ts`](core/src/config.ts).

Falta el playtest con gente.
