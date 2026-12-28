/**
 * La máquina de reglas. Pura y determinista: (estado, comando) → (estado, efectos).
 *
 *   intro → repartir ─┬─→ apuntar → repartir
 *                     ├─→ elegir  → repartir
 *                     └─→ resumen ─┬─→ repartir (otra ronda)
 *                                  └─→ final
 *
 * No sabe de sockets ni de relojes: cuando una fase dura devuelve `agendar` y el
 * servidor contesta con `vencio_fase`. Nunca lanza.
 */

import { apuntaBot, pideBot } from './bots.js';
import { esAtaque, mazoCompleto, type Ataque, type Carta } from './cartas.js';
import { REGLAS, TIEMPOS } from './config.js';
import type { Apuesta, EstadoPartida, Jugador, JugadorId, Pendiente } from './estado.js';
import { ritmo } from './guion.js';
import { numeros, puntosDe } from './puntos.js';
import { crearRng, type Rng } from './rng.js';

export interface Participante {
  id: JugadorId;
  nombre: string;
  bot: boolean;
}

export type Comando =
  | { t: 'empezar'; semilla: string; jugadores: Participante[] }
  | { t: 'vencio_fase' }
  | { t: 'pedir'; jugador: JugadorId; otra: boolean }
  | { t: 'apuntar'; jugador: JugadorId; a: JugadorId }
  /** Quien ya quedó afuera dice quién se quema. `null`: nadie más. */
  | { t: 'apostar'; jugador: JugadorId; a: JugadorId | null }
  | { t: 'revancha'; jugador: JugadorId; jugadores: Participante[]; forzar?: boolean }
  /** Alguien se va a mitad de partida: un bot sigue en su lugar. */
  | { t: 'abandona'; jugador: JugadorId }
  /** Alguien dejó la sala con la partida terminada. */
  | { t: 'se_fue'; jugador: JugadorId; jugadores: Participante[] };

export type Efecto = { t: 'agendar'; enMs: number } | { t: 'publicar' };

export type MotivoRechazo =
  | 'fuera_de_fase'
  | 'jugador_desconocido'
  | 'jugada_invalida'
  | 'pocos_jugadores'
  | 'sin_partida';

export type Resultado =
  | { ok: true; estado: EstadoPartida; efectos: Efecto[] }
  | { ok: false; motivo: MotivoRechazo };

const rechazo = (motivo: MotivoRechazo): Resultado => ({ ok: false, motivo });

const avanzar = (estado: EstadoPartida, enMs?: number): Resultado => ({
  ok: true,
  estado: { ...estado, paso: estado.paso + 1 },
  efectos: enMs === undefined ? [{ t: 'publicar' }] : [{ t: 'agendar', enMs }, { t: 'publicar' }],
});

const quieto = (estado: EstadoPartida): Resultado => ({ ok: true, estado, efectos: [{ t: 'publicar' }] });

/** Copia para modificar sin tocar el estado que entró. */
const copiar = (e: EstadoPartida): EstadoPartida => ({
  ...e,
  mazo: [...e.mazo],
  descarte: [...e.descarte],
  jugadores: e.jugadores.map((j) => ({ ...j, mano: [...j.mano], stats: { ...j.stats } })),
  pendientes: e.pendientes.map((p) => ({ ...p })),
  eventos: [],
});

export const activos = (e: EstadoPartida) => e.jugadores.filter((j) => j.situacion === 'jugando');

/** A quiénes les puede caer un ataque. Solo a los que siguen en la ronda: plantarse pone a salvo. */
export function blancosDe(e: EstadoPartida, p: Pendiente): Jugador[] {
  const siguen = activos(e);
  const otros = siguen.filter((j) => j.id !== p.de);
  switch (p.carta.tipo) {
    // Estos dos a veces convienen: también se los puede tirar uno mismo.
    case 'hielo':
    case 'remolino':
      return siguen;
    // Este no le conviene a nadie: solo te lo comés si no queda otro.
    case 'mosquito':
      return otros.length > 0 ? otros : siguen;
    case 'mapache':
      return otros.filter((j) => j.mano.length > 0);
  }
}

/** A quiénes les puede apostar: los que siguen. Vacío si no puede. Hay una por ronda y no se cambia. */
export function apostables(e: EstadoPartida, j: Jugador): Jugador[] {
  const abierta = e.fase === 'elegir' || e.fase === 'apuntar' || e.fase === 'repartir';
  return abierta && j.situacion !== 'jugando' && j.apuesta === null ? activos(e) : [];
}

/** Solo tiene sentido con la ronda cerrada. */
export const acerto = (e: EstadoPartida, { a, entre }: Apuesta): boolean => {
  const quemado = (id: JugadorId) => e.jugadores.find((j) => j.id === id)?.situacion === 'quemado';
  return a === null ? !entre.some(quemado) : quemado(a);
};

export function reducir(estado: EstadoPartida | null, comando: Comando): Resultado {
  if (comando.t === 'empezar') {
    if (comando.jugadores.length < 2) return rechazo('pocos_jugadores');
    return avanzar(partidaNueva(comando.semilla, comando.jugadores, 0, 0), TIEMPOS.intro);
  }
  if (estado === null) return rechazo('sin_partida');

  switch (comando.t) {
    case 'vencio_fase':
      switch (estado.fase) {
        case 'final':
          return quieto({ ...estado, sinEsperar: true });
        case 'intro':
          return nuevaRonda(estado);
        case 'repartir':
          return seguir(copiar(estado));
        case 'apuntar':
          return aplicarApuntes(copiar(estado));
        case 'elegir':
          return repartirPedidos(copiar(estado));
        case 'resumen':
          return estado.ronda >= REGLAS.rondasMax || estado.jugadores.some((j) => j.total >= REGLAS.meta)
            ? avanzar({ ...estado, fase: 'final', eventos: [] })
            : nuevaRonda(estado);
        default:
          return rechazo('fuera_de_fase');
      }
    case 'pedir': {
      if (estado.fase !== 'elegir') return rechazo('fuera_de_fase');
      const jugador = estado.jugadores.find((j) => j.id === comando.jugador);
      if (jugador === undefined) return rechazo('jugador_desconocido');
      if (jugador.situacion !== 'jugando') return rechazo('jugada_invalida');
      const siguiente = {
        ...estado,
        jugadores: estado.jugadores.map((j) => (j.id === jugador.id ? { ...j, pide: comando.otra } : j)),
      };
      // Cuando ya eligieron todas las personas no hay por qué esperar.
      return activos(siguiente).every((j) => j.bot || j.pide !== null)
        ? repartirPedidos(copiar(siguiente))
        : quieto(siguiente);
    }
    case 'apuntar': {
      if (estado.fase !== 'apuntar') return rechazo('fuera_de_fase');
      const tiro = estado.pendientes.find((p) => p.de === comando.jugador && p.a === null);
      if (tiro === undefined || !blancosDe(estado, tiro).some((j) => j.id === comando.a)) return rechazo('jugada_invalida');
      const siguiente = {
        ...estado,
        pendientes: estado.pendientes.map((p) => (p === tiro ? { ...p, a: comando.a } : p)),
      };
      return siguiente.pendientes.every((p) => p.a !== null)
        ? aplicarApuntes(copiar(siguiente))
        : quieto(siguiente);
    }
    case 'apostar': {
      const jugador = estado.jugadores.find((j) => j.id === comando.jugador);
      if (jugador === undefined) return rechazo('jugador_desconocido');
      const entre = apostables(estado, jugador).map((j) => j.id);
      if (entre.length === 0) return rechazo('fuera_de_fase');
      if (comando.a !== null && !entre.includes(comando.a)) return rechazo('jugada_invalida');
      const apuesta: Apuesta = { a: comando.a, entre };
      return quieto({ ...estado, jugadores: estado.jugadores.map((j) => (j.id === jugador.id ? { ...j, apuesta } : j)) });
    }
    case 'revancha': {
      if (estado.fase !== 'final') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      if (comando.jugadores.length < 2) return rechazo('pocos_jugadores');
      const primero = estado.otraVez.length === 0;
      const siguiente = {
        ...estado,
        otraVez: [...new Set([...estado.otraVez, comando.jugador])],
      };
      if ((comando.forzar && estado.sinEsperar) || estanTodos(siguiente, comando.jugadores)) {
        return otraPartida(siguiente, comando.jugadores);
      }
      return primero
        ? { ok: true, estado: siguiente, efectos: [{ t: 'agendar', enMs: TIEMPOS.revanchaSinEsperar }, { t: 'publicar' }] }
        : quieto(siguiente);
    }
    case 'abandona': {
      if (estado.fase === 'final') return rechazo('fuera_de_fase');
      if (!estado.jugadores.some((j) => j.id === comando.jugador)) return rechazo('jugador_desconocido');
      const e = {
        ...estado,
        jugadores: estado.jugadores.map((j) => (j.id === comando.jugador ? { ...j, bot: true, pide: null } : j)),
      };
      // Que nadie se quede esperando lo que ya no va a elegir.
      if (e.fase === 'elegir' && activos(e).every((j) => j.bot || j.pide !== null)) return repartirPedidos(copiar(e));
      if (e.fase === 'apuntar') {
        const rng = crearRng(`${e.semilla}:${e.revancha}:abandona:${e.paso}`);
        const autor = e.jugadores.find((j) => j.id === comando.jugador)!;
        e.pendientes = e.pendientes.map((p) =>
          p.de === autor.id && p.a === null ? { ...p, a: apuntaBot(autor, p, blancosDe(e, p), rng) } : p,
        );
        if (e.pendientes.every((p) => p.a !== null)) return aplicarApuntes(copiar(e));
      }
      return quieto(e);
    }
    case 'se_fue': {
      if (estado.fase !== 'final') return rechazo('fuera_de_fase');
      const siguiente = {
        ...estado,
        idos: [...estado.idos, comando.jugador],
        otraVez: estado.otraVez.filter((id) => id !== comando.jugador),
      };
      // Si solo faltaba el que se fue, arranca.
      return siguiente.otraVez.length > 0 && comando.jugadores.length >= 2 && estanTodos(siguiente, comando.jugadores)
        ? otraPartida(siguiente, comando.jugadores)
        : quieto(siguiente);
    }
  }
}

/** Las personas que jugaron y todavía no dijeron si quieren otra. */
export const faltanVotar = (e: EstadoPartida) =>
  e.jugadores.filter((j) => !j.bot && !e.otraVez.includes(j.id) && !e.idos.includes(j.id));

const estanTodos = (e: EstadoPartida, mesa: Participante[]) =>
  faltanVotar(e).every((j) => !mesa.some((p) => p.id === j.id));

/** La revancha va derecho a repartir: las reglas ya se leyeron. */
const otraPartida = (e: EstadoPartida, mesa: Participante[]) =>
  nuevaRonda(partidaNueva(e.semilla, mesa, e.revancha + 1, e.paso));

function partidaNueva(semilla: string, participantes: Participante[], revancha: number, paso: number): EstadoPartida {
  return {
    semilla,
    revancha,
    fase: 'intro',
    paso,
    ronda: 0,
    mazo: crearRng(`${semilla}:${revancha}:mazo`).barajar(mazoCompleto()),
    descarte: [],
    pendientes: [],
    eventos: [],
    otraVez: [],
    idos: [],
    sinEsperar: false,
    jugadores: participantes.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      bot: p.bot,
      total: 0,
      mano: [],
      situacion: 'jugando',
      golpe: null,
      pide: null,
      apuesta: null,
      stats: { quemadas: 0, completas: 0, maldades: 0 },
    })),
  };
}

/** Saca la de arriba; si no queda, baraja el descarte. */
function sacar(e: EstadoPartida): Carta | undefined {
  if (e.mazo.length === 0) {
    e.mazo = crearRng(`${e.semilla}:${e.revancha}:mezcla:${e.ronda}:${e.paso}`).barajar(e.descarte);
    e.descarte = [];
  }
  return e.mazo.pop();
}

/** Le da a alguien la carta de arriba. Muta `e`, que es una copia. */
function dar(e: EstadoPartida, j: Jugador): void {
  const carta = sacar(e);
  if (carta !== undefined) entregar(e, j, carta);
}

/** Una carta del mazo le cae a alguien: si es un ataque, queda esperando a quién tirárselo. */
function entregar(e: EstadoPartida, j: Jugador, carta: Carta): void {
  e.eventos.push({ t: 'carta', jugador: j.id, carta });
  if (esAtaque(carta)) e.pendientes.push({ de: j.id, carta, a: null });
  else recibir(e, j, carta);
}

/** Una carta llega a la mano de alguien, del mazo o de la mano de otro, y hace lo suyo. */
function recibir(e: EstadoPartida, j: Jugador, carta: Carta, robando = false): void {
  switch (carta.tipo) {
    case 'numero': {
      if (numeros(j.mano).includes(carta.n)) {
        const lugar = j.mano.findIndex((c) => c.tipo === 'trebol');
        if (lugar >= 0) {
          const trebol = j.mano.splice(lugar, 1)[0]!;
          e.descarte.push(trebol, carta);
          e.eventos.push({ t: 'salvado', jugador: j.id, carta: trebol, lugar });
          return;
        }
        j.mano.push(carta);
        j.situacion = 'quemado';
        j.stats.quemadas += 1;
        e.eventos.push({ t: 'quemado', jugador: j.id, ...(robando ? { robando } : {}) });
        return;
      }
      j.mano.push(carta);
      if (numeros(j.mano).length >= REGLAS.distintos) {
        j.situacion = 'plantado';
        j.stats.completas += 1;
        e.eventos.push({ t: 'completo', jugador: j.id });
      }
      return;
    }
    case 'trebol':
      // Un solo trébol por cabeza: el segundo se descarta.
      (j.mano.some((c) => c.tipo === 'trebol') ? e.descarte : j.mano).push(carta);
      return;
    default:
      j.mano.push(carta);
  }
}

const duracionReparto = (e: EstadoPartida) => TIEMPOS.repartir + ritmo(e.eventos).total;

const repartido = (e: EstadoPartida): Resultado => avanzar({ ...e, fase: 'repartir' }, duracionReparto(e));

function nuevaRonda(estado: EstadoPartida): Resultado {
  const e = copiar(estado);
  e.ronda += 1;
  e.pendientes = [];
  for (const j of e.jugadores) {
    e.descarte.push(...j.mano);
    j.mano = [];
    j.situacion = 'jugando';
    j.golpe = null;
    j.pide = null;
    j.apuesta = null;
  }
  // La primera va de regalo: con la mano vacía no hay nada que decidir. Y nunca es un
  // ataque: con una carta por cabeza no hay qué arruinar, y al que congelan mira toda la ronda.
  const ataques: Carta[] = [];
  for (const j of e.jugadores) {
    let carta = sacar(e);
    while (carta !== undefined && esAtaque(carta)) {
      ataques.push(carta);
      carta = sacar(e);
    }
    if (carta !== undefined) entregar(e, j, carta);
  }
  if (ataques.length > 0) {
    e.mazo = crearRng(`${e.semilla}:${e.revancha}:primera:${e.paso}`).barajar([...e.mazo, ...ataques]);
  }
  return repartido(e);
}

/** Terminó un reparto: ¿hay que apuntar, pedir de nuevo o contar? */
function seguir(e: EstadoPartida): Resultado {
  const enJuego = activos(e);
  if (enJuego.length === 0) {
    // Ya no queda a quién tirarle.
    e.descarte.push(...e.pendientes.map((p) => p.carta));
    e.pendientes = [];
    for (const j of e.jugadores) if (j.situacion === 'plantado') j.total += puntosDe(j.mano);
    for (const j of e.jugadores) if (j.apuesta && acerto(e, j.apuesta)) j.total += REGLAS.apuesta;
    return avanzar({ ...e, fase: 'resumen' }, TIEMPOS.resumen);
  }

  if (e.pendientes.length > 0) {
    const rng = crearRng(`${e.semilla}:${e.revancha}:apunta:${e.paso}`);
    for (const p of e.pendientes) {
      const autor = e.jugadores.find((j) => j.id === p.de)!;
      const blancos = blancosDe(e, p);
      // Con uno solo no hay nada que elegir. Sin ninguno le vuelve a quien la sacó, y no hace nada.
      if (blancos.length <= 1) p.a = blancos[0]?.id ?? p.de;
      else if (autor.bot) p.a = apuntaBot(autor, p, blancos, rng);
    }
    if (e.pendientes.every((p) => p.a !== null)) return aplicarApuntes(e);
    return avanzar({ ...e, fase: 'apuntar' }, TIEMPOS.apuntar);
  }

  for (const j of e.jugadores) j.pide = null;
  const esperan = enJuego.some((j) => !j.bot);
  return avanzar({ ...e, fase: 'elegir' }, esperan ? TIEMPOS.elegir : TIEMPOS.soloBots);
}

/** Primero lo que quita, así el hielo no salva a nadie de lo que ya le habían tirado. */
const ORDEN: readonly Ataque[] = ['mosquito', 'mapache', 'hielo', 'remolino'];

function aplicarApuntes(e: EstadoPartida): Resultado {
  const rng = crearRng(`${e.semilla}:${e.revancha}:tarde:${e.paso}`);
  // El que no eligió a tiempo tira al azar entre los que podía.
  const lista = e.pendientes
    .map((p): Pendiente => ({ ...p, a: p.a ?? rng.elegir(blancosDe(e, p)).id }))
    .sort((a, b) => ORDEN.indexOf(a.carta.tipo) - ORDEN.indexOf(b.carta.tipo));
  e.pendientes = [];
  for (const p of lista) golpear(e, p, rng);
  return repartido(e);
}

/** Cae un ataque. El mosquito se queda en la mano que picó; los demás van al descarte. */
function golpear(e: EstadoPartida, p: Pendiente, rng: Rng): void {
  const autor = e.jugadores.find((j) => j.id === p.de)!;
  const victima = e.jugadores.find((j) => j.id === p.a)!;
  const { tipo } = p.carta;
  // Otro ataque del mismo reparto llegó antes, o nunca hubo a quién robarle.
  const enVano =
    victima.situacion !== 'jugando' || (tipo === 'mapache' && (victima === autor || victima.mano.length === 0));
  if (enVano || tipo !== 'mosquito') e.descarte.push(p.carta);
  if (enVano) {
    e.eventos.push({ t: 'nada', jugador: autor.id, tipo });
    return;
  }

  if (victima !== autor) autor.stats.maldades += 1;
  victima.golpe = { tipo, de: autor.id };
  switch (tipo) {
    case 'mosquito':
      victima.mano.push(p.carta);
      e.eventos.push({ t: tipo, jugador: victima.id, de: autor.id, carta: p.carta });
      return;
    case 'mapache': {
      // Manotea sin mirar: si se pudiera elegir la carta, robar no tendría riesgo.
      const lugar = rng.entero(0, victima.mano.length - 1);
      const carta = victima.mano.splice(lugar, 1)[0]!;
      victima.golpe.carta = carta;
      e.eventos.push({ t: tipo, jugador: victima.id, de: autor.id, carta, lugar });
      // Quien ya salió de la ronda no se queda con nada: solo le arruina la mano al otro.
      if (autor.situacion === 'jugando') recibir(e, autor, carta, true);
      else e.descarte.push(carta);
      return;
    }
    case 'hielo':
      e.eventos.push({ t: tipo, jugador: victima.id, de: autor.id });
      victima.situacion = 'plantado';
      return;
    case 'remolino':
      e.eventos.push({ t: tipo, jugador: victima.id, de: autor.id });
      for (let k = 0; k < REGLAS.remolino && victima.situacion === 'jugando'; k++) dar(e, victima);
  }
}

/** Los que se plantan guardan; a los que piden les cae una carta. */
function repartirPedidos(e: EstadoPartida): Resultado {
  const rng = crearRng(`${e.semilla}:${e.revancha}:bots:${e.paso}`);
  // Los bots deciden todos antes de ver ninguna carta, igual que las personas.
  const enJuego = activos(e);
  const piden = new Map(enJuego.map((j) => [j.id, j.bot ? pideBot(e, j, rng) : (j.pide ?? false)]));

  for (const j of enJuego) {
    if (piden.get(j.id)) continue;
    j.situacion = 'plantado';
    e.eventos.push({ t: 'planta', jugador: j.id });
  }
  for (const j of enJuego) {
    if (piden.get(j.id)) dar(e, j);
  }
  for (const j of e.jugadores) j.pide = null;
  return repartido(e);
}
