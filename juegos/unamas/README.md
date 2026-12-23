# ¡Una más!

Juego de cartas para el living: **la TV es la mesa, los celulares son las manos.**

Todos eligen a la vez: pedir otra carta o plantarse. Si sale un número que ya tenés, perdés la
ronda. Y hay cuatro cartas para tirarle a alguien: hielo, remolino, mosquito y mapache. Gana el
primero que llega a 100. De 1 a 10 personas (los bots completan hasta 4).

Sin tele: desde el celu, "crear sala sin tele". Cada uno ve toda la mesa en su pantalla y los
demás entran con el código o el QR.

```
/core      reglas, vistas, protocolo y bots; puro y determinista
/tv        la tele: una fila por persona con sus cartas
/control   el celular: tu mano y dos botones
/docs      las reglas y su porqué
```

Las reglas están en [`docs/diseno.md`](docs/diseno.md) y los números se calibran en
[`core/src/config.ts`](core/src/config.ts). Falta el playtest con gente.
