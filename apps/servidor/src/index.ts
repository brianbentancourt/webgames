/**
 * Servidor autoritativo. Habla WebSocket con dos clases de cliente: una TV que
 * abre la sala y N celulares que se suman con el código.
 */

import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { join } from 'node:path';
import { crearAdmin } from './admin.js';
import { config } from './config.js';
import { crearEstaticos } from './estaticos.js';
import { Historial } from './historial.js';
import { JUEGOS, montajes } from './juegos.js';
import { MOTORES, ganadores, type Comando, type Efecto, type IdMotor, type Marcador, type Motor, type Participante, type Resultado } from './motores.js';
import { comillas, registrar } from './registro.js';
import { cerrarSala as soltarSala, crearSala, dejarDeMirar, desconectar, enPausa, obtenerSala, salaDe, salaEnOtroJuego, salaPorCodigo, seJuegaSinTele, todasLasSalas, unirse, type Sala, type Asiento } from './salas.js';
import { randomUUID } from 'node:crypto';
import { REACCION } from '@unamas/core';

/**
 * `reducir()` con red: una excepción del motor rechaza el comando en vez de
 * tirar abajo el proceso.
 *
 * Todas las llamadas al motor salen de un handler de `ws` o de un `setTimeout`,
 * y en los dos casos una excepción que no se atrapa termina el proceso entero
 * de Node: no se cae la partida que la provocó, se caen **todas las salas
 * abiertas**. Ya pasó con una mesa de 8, que salía del array de objetivos del
 * tablero al repartirlos y tiraba un `TypeError` en `empezar`.
 *
 * El motor devuelve rechazos en vez de lanzarlos por diseño (ver `Rechazo` en
 * maquina.ts), así que cualquier excepción de acá es un bug: se registra fuerte
 * y se sigue.
 */
function reducir(motor: Motor, estado: unknown, comando: Comando): Resultado {
  try {
    return motor.reducir(estado, comando);
  } catch (error) {
    console.error(`[motor] excepción procesando "${comando.t}"`, error);
    return { ok: false, motivo: 'fuera_de_fase' };
  }
}

const montados = montajes();
const servirEstaticos = montados.length > 0 ? crearEstaticos(montados) : null;

const historial = new Historial(join(config.DATOS, 'partidas.jsonl'));

/** Si se cierra con una partida andando, esa partida quedó por la mitad. */
function cerrarSala(codigo: string): void {
  historial.termina(codigo);
  soltarSala(codigo);
}

const atenderAdmin = crearAdmin(config.ADMIN_CLAVE, () => ({
  juegos: JUEGOS.map(({ id, nombre }) => ({ id, nombre })),
  partidas: historial.partidas,
  salas: todasLasSalas().map((s) => ({
    codigo: s.codigo,
    juego: s.juego,
    desde: new Date(s.creadaEn).toISOString(),
    estado: enPausa(s) ? 'pausa' : s.partida === undefined ? 'esperando' : terminada(s) ? 'terminada' : 'jugando',
    sinTele: seJuegaSinTele(s),
    personas: [...s.asientos.values()].map((a) => ({ nombre: a.nombre, conectada: a.socket !== null })),
  })),
}));

const http = createServer((req, res) => {
  if (req.url?.startsWith('/api/admin/')) {
    void atenderAdmin(req, res).catch(() => res.destroy());
    return;
  }
  if (req.url === '/salud') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  // El menú se pinta con esto: una sola lista de juegos, la del servidor.
  const [ruta, consulta] = (req.url ?? '').split('?');
  if (ruta === '/api/juegos') {
    // Con una sala, además dice en cuáles entran todos los que están.
    const sala = salaPorCodigo(new URLSearchParams(consulta).get('sala') ?? '');
    const lista = sala ? JUEGOS.map((j) => ({ ...j, entran: entranTodos(sala, j.id as IdMotor) })) : JUEGOS;
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-cache' });
    res.end(JSON.stringify(lista));
    return;
  }
  if (servirEstaticos !== null) {
    void servirEstaticos(req, res).then((atendido) => {
      if (!atendido) res.writeHead(404).end();
    });
    return;
  }
  res.writeHead(404).end();
});

// Los sockets viven bajo /ws para no pelear con las rutas de los estáticos. La
// ruta dice de qué juego es la conexión.
const wss = new WebSocketServer({ noServer: true });

http.on('upgrade', (req, socket, cabeza) => {
  const ruta = (req.url ?? '').split('?')[0];
  const juego = (Object.keys(MOTORES) as IdMotor[]).find((id) => MOTORES[id].ruta === ruta);
  if (juego === undefined) {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, cabeza, (ws) => wss.emit('connection', ws, juego));
});

/** La forma de los mensajes la define cada juego; acá solo se serializan. */
function enviar(socket: WebSocket | null, mensaje: object): void {
  if (socket === null || socket.readyState !== socket.OPEN) return;
  socket.send(JSON.stringify(mensaje));
}

/** Lo mismo a la tele y a sus espejos: se serializa una sola vez, por muchas que sean. */
function enviarAPantallas(sala: Sala, mensaje: object): void {
  const texto = JSON.stringify(mensaje);
  for (const pantalla of [sala.tv, ...sala.espejos]) {
    if (pantalla !== null && pantalla.readyState === pantalla.OPEN) pantalla.send(texto);
  }
}

const conAspecto = ({ aspecto }: Asiento) => (aspecto === undefined ? {} : { aspecto });

function publicarSala(sala: Sala, cuentaRegresiva?: number): void {
  if (sala.partida) {
    publicarVistasPartida(sala, 'todos');
    return;
  }
  const mensaje = {
    t: 'sala',
    codigo: sala.codigo,
    jugadores: presentes(sala).map((a) => ({ id: a.id, nombre: a.nombre, listo: a.listo, ...conAspecto(a) })),
    bots: sala.bots,
    ...(sala.modo !== undefined ? { modo: sala.modo } : {}),
    ...(cuentaRegresiva !== undefined ? { cuentaRegresiva } : {}),
  };
  enviarAPantallas(sala, mensaje);
  for (const asiento of sala.asientos.values()) enviar(asiento.socket, mensaje);
}

/** Lo que le queda a la fase en curso, para que las pantallas pinten su reloj. */
function restanteMs(sala: Sala): number | null {
  if (sala.pausadaConMs !== undefined) return sala.pausadaConMs;
  if (sala.venceEn === undefined) return null;
  return Math.max(0, sala.venceEn - Date.now());
}

function publicarVistasPartida(sala: Sala, a: 'todos' | 'tv' | { jugador: string } = 'todos'): void {
  if (!sala.partida) return;
  const motor: Motor = MOTORES[sala.juego];
  const restante = restanteMs(sala);

  if (a === 'todos' || a === 'tv') {
    const conectados = new Set(
      [...sala.asientos.values()].filter((x) => x.socket !== null).map((x) => x.id),
    );
    enviarAPantallas(sala, { t: 'tv', vista: motor.proyectarTV(sala.partida, { restanteMs: restante, conectados }) });
  }

  if (a === 'tv') return;

  for (const asiento of sala.asientos.values()) {
    if (asiento.socket === null) continue;
    if (a !== 'todos' && a.jugador !== asiento.id) continue;
    const vista = motor.proyectarJugador(sala.partida, asiento.id, { restanteMs: restante });
    enviar(asiento.socket, vista !== null ? { t: 'jugador', vista } : { t: 'en_espera' });
  }
}

/** Corre un comando contra el motor y aplica lo que devuelve. */
function correr(sala: Sala, comando: Comando): Resultado {
  const motor: Motor = MOTORES[sala.juego];
  const previa = sala.partida;
  const antes = previa ? motor.marcador(previa).fase : null;
  const res = reducir(motor, sala.partida ?? null, comando);
  if (res.ok) {
    sala.partida = res.estado;
    anotarCambio(sala, antes, motor.marcador(res.estado));
    aplicarEfectos(sala, res.efectos);
    for (const { jugador, cual, enMs } of motor.reaccionesDeBots?.(previa, res.estado) ?? []) {
      setTimeout(() => {
        // Pudo cambiar todo mientras tanto: se cortó la tele, volvieron a la sala.
        if (sala.partida && !enPausa(sala)) mostrarReaccion(sala, jugador, cual);
      }, enMs);
    }
  }
  return res;
}

function mostrarReaccion(sala: Sala, jugador: string, cual: string): void {
  const mensaje = { t: 'reaccion', jugador, cual };
  enviarAPantallas(sala, mensaje);
  for (const a of sala.asientos.values()) enviar(a.socket, mensaje);
}

/** Anota cuándo arranca y cuándo termina cada partida, revanchas incluidas. */
function anotarCambio(sala: Sala, antes: string | null, ahora: Marcador): void {
  if (ahora.fase === antes) return;
  if (ahora.fase === 'final') {
    historial.termina(sala.codigo, ganadores(sala.juego, sala.partida));
    const tabla = [...ahora.puntos].sort((a, b) => b.puntos - a.puntos);
    registrar(sala, `termina la partida: ${tabla.map((j) => `${comillas(j.nombre)} ${j.puntos}`).join(', ')}`);
  } else if (antes === null || antes === 'final') {
    const cuando = antes === null ? 'empieza la partida' : 'revancha';
    historial.empieza(sala.codigo, {
      juego: sala.juego,
      revancha: antes !== null,
      sinTele: seJuegaSinTele(sala),
      // Los bots son los que no tienen asiento.
      sentados: ahora.puntos.map(({ id, nombre }) => ({ id, nombre, bot: !sala.asientos.has(id) })),
    });
    registrar(sala, `${cuando}: ${ahora.puntos.map((j) => comillas(j.nombre)).join(', ')}`);
  }
}

/** Un pulso más atrasado que esto (la máquina se colgó) no se recupera: se sigue desde ahora. */
const ATRASO_MAX_MS = 250;

function aplicarEfectos(sala: Sala, efectos: Efecto[]): void {
  for (const ef of efectos) {
    if (ef.t === 'agendar' && enPausa(sala)) {
      sala.pausadaConMs = ef.enMs;
    } else if (ef.t === 'agendar') {
      if (sala.faseTimerId) clearTimeout(sala.faseTimerId);
      const ahora = Date.now();
      const conCompas = ef.compas && sala.vencio !== undefined && ahora - sala.vencio < ATRASO_MAX_MS;
      const venceEn = (conCompas ? sala.vencio! : ahora) + ef.enMs;
      sala.venceEn = venceEn;
      sala.faseTimerId = setTimeout(() => {
        delete sala.faseTimerId;
        delete sala.venceEn;
        sala.vencio = venceEn;
        if (sala.partida) correr(sala, { t: 'vencio_fase' });
      }, Math.max(0, venceEn - ahora));
    } else if (ef.t === 'publicar') {
      publicarVistasPartida(sala, ef.a ?? 'todos');
    }
  }
}

/** Lo que se espera a una tele que se cortó: alcanza para recargarla o para que vuelva el WiFi. */
const ESPERA_TELE_MS = 2 * 60_000;
/** Un corte de WiFi no cierra el socket: si la tele no contesta en este rato, se la da por cortada. */
const LATIDO_TELE_MS = 10_000;

function vigilarTele(socket: WebSocket): void {
  let contesto = true;
  socket.on('pong', () => (contesto = true));
  const latido = setInterval(() => {
    if (!contesto) return socket.terminate();
    contesto = false;
    socket.ping();
  }, LATIDO_TELE_MS);
  socket.on('close', () => clearInterval(latido));
}

function avisarTele(sala: Sala, estado: 'cortada' | 'volvio' | 'cerrada'): void {
  enviarAPantallas(sala, { t: 'tele', estado });
  for (const asiento of sala.asientos.values()) enviar(asiento.socket, { t: 'tele', estado });
}

function esperarTele(sala: Sala): void {
  sala.teleTimerId = setTimeout(() => {
    registrar(sala, 'la tele no volvió: sala cerrada');
    avisarTele(sala, 'cerrada');
    cerrarSala(sala.codigo);
  }, ESPERA_TELE_MS);
}

/** Sin TV no hay tablero: se para todo y se la espera un rato. */
function seCortoLaTele(sala: Sala): void {
  registrar(sala, 'se corta la tele: en pausa');
  historial.pausa(sala.codigo);
  sala.tv = null;
  const restante = restanteMs(sala);
  if (restante !== null) sala.pausadaConMs = restante;
  if (sala.faseTimerId) clearTimeout(sala.faseTimerId);
  delete sala.faseTimerId;
  delete sala.venceEn;
  delete sala.vencio;
  if (sala.lobbyTimerId) clearTimeout(sala.lobbyTimerId);
  delete sala.lobbyTimerId;
  esperarTele(sala);
  avisarTele(sala, 'cortada');
}

/** La tele vuelve a su sala, a veces antes de que se note que la conexión vieja murió. */
function volvioLaTele(sala: Sala, socket: WebSocket): void {
  // La vieja queda mirando: cerrarla haría que, si está viva, vuelva a pelear la sala.
  if (sala.tv !== null) sala.espejos.add(sala.tv);
  sala.tv = socket;
  if (!enPausa(sala)) {
    publicarSala(sala);
    return;
  }
  clearTimeout(sala.teleTimerId);
  delete sala.teleTimerId;
  delete sala.mudandose;
  const queda = sala.pausadaConMs;
  delete sala.pausadaConMs;
  registrar(sala, 'vuelve la tele');
  historial.sigue(sala.codigo);
  if (queda !== undefined) aplicarEfectos(sala, [{ t: 'agendar', enMs: queda }]);
  // Primero lo que hay que pintar: así los relojes arrancan con lo que de verdad queda.
  revisarListos(sala);
  avisarTele(sala, 'volvio');
}

/** Los sentados, sin los que no llegaron todavía después de cambiar de juego. */
const presentes = (sala: Sala): Asiento[] => [...sala.asientos.values()].filter((a) => !a.porVenir);

const conectados = (sala: Sala): Asiento[] => [...sala.asientos.values()].filter((a) => a.socket !== null);

const entranTodos = (sala: Sala, juego: IdMotor): boolean =>
  conectados(sala).length <= MOTORES[juego].limites.jugadoresMax;

/** Lo que tarda una tele lenta en cargar otro juego. Pasado esto, se avisa que se cortó. */
const ESPERA_MUDANZA_MS = 15_000;

function avisoDeMudanza(sala: Sala, sesion?: string) {
  return {
    t: 'mudar',
    juego: sala.juego,
    sala: sala.codigo,
    ...(sesion !== undefined ? { sesion } : {}),
    ...(seJuegaSinTele(sala) ? { sinTele: true } : {}),
  };
}

/**
 * La sala entera pasa a otro juego, con el mismo código y los mismos sentados. Cada
 * juego es otra página y otro socket: se los suelta a todos y cada uno vuelve con su sesión.
 */
function cambiarDeJuego(sala: Sala, juego: IdMotor, quien: Asiento): void {
  registrar(sala, `${comillas(quien.nombre)} lleva a todos a ${juego}`);
  for (const id of [sala.faseTimerId, sala.lobbyTimerId]) if (id) clearTimeout(id);
  delete sala.faseTimerId;
  delete sala.lobbyTimerId;
  delete sala.venceEn;
  delete sala.vencio;
  delete sala.partida;
  delete sala.modo;
  sala.juego = juego;

  // Los que ya se habían ido no le sacan el lugar a nadie en un juego para menos gente.
  if (sala.asientos.size > MOTORES[juego].limites.jugadoresMax) {
    for (const a of sala.asientos.values()) if (a.socket === null) sala.asientos.delete(a.id);
  }
  for (const a of sala.asientos.values()) {
    enviar(a.socket, avisoDeMudanza(sala, a.sesion));
    a.socket = null;
    a.listo = false;
    a.porVenir = true;
  }
  for (const espejo of sala.espejos) enviar(espejo, avisoDeMudanza(sala));
  sala.espejos.clear();

  if (seJuegaSinTele(sala)) {
    esperarAlguien(sala);
    return;
  }
  enviar(sala.tv, avisoDeMudanza(sala, sala.sesionTv));
  sala.tv = null;
  sala.mudandose = true;
  esperarTele(sala);
  setTimeout(() => {
    if (!sala.mudandose) return;
    delete sala.mudandose;
    avisarTele(sala, 'cortada');
  }, ESPERA_MUDANZA_MS);
}

/** Las personas de la sala y, si están activados, los bots que completan la mesa. */
function mesa(sala: Sala): Participante[] {
  const motor: Motor = MOTORES[sala.juego];
  const personas = presentes(sala).map((a) => ({ id: a.id, nombre: a.nombre, bot: false, ...conAspecto(a) }));
  // Sin bots igual hace falta un rival: solo contra nadie no hay juego.
  const objetivo = sala.bots ? motor.limites.mesaConBots : 2;
  const bots = motor.nombresBot.slice(0, Math.max(0, objetivo - personas.length)).map((nombre, i) => ({
    id: `bot-${i}`,
    nombre,
    bot: true,
  }));
  return [...personas, ...bots];
}

/** Sin tele la sala la sostienen los celulares, y un celu bloqueado se desconecta. */
const ESPERA_SALA_VACIA_MS = 10 * 60_000;

function esperarAlguien(sala: Sala): void {
  sala.vacioTimerId = setTimeout(() => {
    registrar(sala, 'nadie volvió: sala cerrada');
    cerrarSala(sala.codigo);
  }, ESPERA_SALA_VACIA_MS);
}

function bienvenida(sala: Sala, asiento: Asiento, version: number): void {
  enviar(asiento.socket, {
    t: 'bienvenida',
    version,
    sala: sala.codigo,
    jugador: asiento.id,
    sesion: asiento.sesion,
    ...(seJuegaSinTele(sala) ? { sinTele: true } : {}),
    ...(config.URL_PUBLICA ? { direccionPublica: `${config.URL_PUBLICA}/${sala.juego}/control/` } : {}),
  });
}

function iniciarPartida(sala: Sala): void {
  const res = correr(sala, { t: 'empezar', semilla: randomUUID(), jugadores: mesa(sala), ...(sala.modo !== undefined ? { modo: sala.modo } : {}) });
  if (!res.ok) console.error(`[${sala.juego} ${sala.codigo}] no se pudo empezar la partida:`, res.motivo);
}

/** Arranca la cuenta regresiva si están todos listos; si no, la frena. */
function revisarListos(sala: Sala): void {
  if (sala.partida) {
    publicarSala(sala);
    return;
  }
  const personas = presentes(sala);
  const todos = personas.length >= MOTORES[sala.juego].limites.jugadoresMin && personas.every((a) => a.listo);
  if (sala.lobbyTimerId) clearTimeout(sala.lobbyTimerId);
  delete sala.lobbyTimerId;
  if (!todos || enPausa(sala)) {
    publicarSala(sala);
    return;
  }
  let segundos = 3;
  const tick = () => {
    if (segundos > 0) {
      publicarSala(sala, segundos--);
      sala.lobbyTimerId = setTimeout(tick, 1000);
    } else {
      delete sala.lobbyTimerId;
      iniciarPartida(sala);
    }
  };
  tick();
}

const terminada = (sala: Sala): boolean =>
  sala.partida !== undefined && (MOTORES[sala.juego] as Motor).marcador(sala.partida).fase === 'final';

/** Se tira la partida terminada y queda la sala de espera, con los mismos sentados. */
function volverALaSala(sala: Sala, quien: Asiento): void {
  if (sala.faseTimerId) clearTimeout(sala.faseTimerId);
  delete sala.faseTimerId;
  delete sala.venceEn;
  delete sala.pausadaConMs;
  delete sala.partida;
  for (const a of sala.asientos.values()) a.listo = false;
  registrar(sala, `${comillas(quien.nombre)} vuelve a todos a la sala`);
  publicarSala(sala);
}

function salir(sala: Sala, asiento: Asiento): void {
  sala.asientos.delete(asiento.id);
  registrar(sala, `${comillas(asiento.nombre)} sale`);
  if (seJuegaSinTele(sala) && [...sala.asientos.values()].every((a) => a.socket === null)) {
    registrar(sala, 'no queda nadie: sala cerrada');
    cerrarSala(sala.codigo);
    return;
  }
  if (sala.partida) {
    correr(sala, { t: 'se_fue', jugador: asiento.id, jugadores: mesa(sala) } as Comando);
    return;
  }
  revisarListos(sala);
}

/** Se va a mitad de partida. Si era la última persona, no queda partida que seguir. */
function abandonar(sala: Sala, asiento: Asiento): void {
  const motor: Motor = MOTORES[sala.juego];
  sala.asientos.delete(asiento.id);
  registrar(sala, `${comillas(asiento.nombre)} abandona la partida`);
  if (seJuegaSinTele(sala) && sala.asientos.size === 0) {
    registrar(sala, 'no queda nadie: sala cerrada');
    cerrarSala(sala.codigo);
    return;
  }
  if (!motor.marcador(sala.partida).puntos.some((j) => sala.asientos.has(j.id))) {
    historial.termina(sala.codigo);
    volverALaSala(sala, asiento);
  } else {
    correr(sala, { t: 'abandona', jugador: asiento.id });
  }
  // Los que quedan pueden tener el celu bloqueado: se los espera como siempre.
  if (seJuegaSinTele(sala) && conectados(sala).length === 0) esperarAlguien(sala);
}

wss.on('connection', (socket: WebSocket, juego: IdMotor) => {
  const motor: Motor = MOTORES[juego];

  socket.on('message', (crudo) => {
    const leido = motor.leer(crudo.toString());
    if (!leido.ok) {
      console.log(`[${juego}] mensaje rechazado: ${leido.codigo}`);
      enviar(socket, { t: 'error', codigo: leido.codigo, mensaje: 'no se entendió el mensaje' });
      return;
    }
    const msg = leido.mensaje;

    if (msg.t === 'ping') {
      enviar(socket, { t: 'pong' });
      return;
    }

    if (msg.t === 'abrir_sala') {
      if (salaDe(socket) !== undefined) return;
      const { retomar } = msg;
      const mudada = retomar && salaEnOtroJuego(retomar.sala, juego);
      if (mudada && mudada.sesionTv === retomar.sesion) {
        enviar(socket, avisoDeMudanza(mudada, retomar.sesion));
        return;
      }
      vigilarTele(socket);
      const previa = retomar && obtenerSala(retomar.sala, juego);
      const vuelve = previa !== undefined && previa.sesionTv === retomar?.sesion;
      const sala = vuelve ? previa : crearSala(socket, juego);
      enviar(socket, { t: 'bienvenida', version: motor.version, sala: sala.codigo, sesion: sala.sesionTv });
      if (vuelve) {
        volvioLaTele(sala, socket);
        return;
      }
      registrar(sala, 'sala creada desde la tele');
      publicarSala(sala);
      return;
    }

    if (msg.t === 'mirar') {
      const otra = salaEnOtroJuego(msg.sala, juego);
      if (otra !== undefined) {
        enviar(socket, avisoDeMudanza(otra));
        return;
      }
      const sala = obtenerSala(msg.sala, juego);
      if (sala === undefined) {
        enviar(socket, { t: 'error', codigo: 'sala_inexistente', mensaje: 'no existe esa sala' });
        return;
      }
      sala.espejos.add(socket);
      enviar(socket, { t: 'bienvenida', version: motor.version, sala: sala.codigo });
      publicarSala(sala);
      if (enPausa(sala) && !sala.mudandose) enviar(socket, { t: 'tele', estado: 'cortada' });
      return;
    }

    if (msg.t === 'crear_sala') {
      const sala = crearSala(null, juego);
      const r = unirse(sala, msg.nombre, undefined, socket);
      if (!r.ok) return;
      registrar(sala, `sala creada sin tele por ${comillas(msg.nombre)}`);
      bienvenida(sala, r.asiento, motor.version);
      publicarSala(sala);
      return;
    }

    if (msg.t === 'unirse') {
      const otra = salaEnOtroJuego(msg.sala, juego);
      if (otra !== undefined) {
        const suyo = [...otra.asientos.values()].find((a) => a.sesion === msg.sesion);
        enviar(socket, avisoDeMudanza(otra, suyo?.sesion));
        return;
      }
      const sala = obtenerSala(msg.sala, juego);
      if (sala === undefined) {
        console.log(`[${juego}] ${comillas(msg.nombre)} no pudo entrar a ${comillas(msg.sala)}: sala_inexistente`);
        enviar(socket, { t: 'error', codigo: 'sala_inexistente', mensaje: 'no existe esa sala' });
        return;
      }
      const r = unirse(sala, msg.nombre, msg.sesion, socket);
      if (!r.ok) {
        registrar(sala, `${comillas(msg.nombre)} no pudo entrar: ${r.codigo}`);
        enviar(socket, { t: 'error', codigo: r.codigo, mensaje: 'no se pudo entrar' });
        return;
      }
      if (sala.vacioTimerId) clearTimeout(sala.vacioTimerId);
      delete sala.vacioTimerId;
      registrar(sala, `${comillas(r.asiento.nombre)} ${r.volvio ? 'vuelve' : 'entra'} (${sala.asientos.size} en la sala)`);
      bienvenida(sala, r.asiento, motor.version);
      // Alguien nuevo reinicia la cuenta regresiva; en partida, solo se repinta.
      revisarListos(sala);
      if (enPausa(sala) && !sala.mudandose) enviar(socket, { t: 'tele', estado: 'cortada' });
      return;
    }

    const sala = salaDe(socket);
    if (sala === undefined) {
      enviar(socket, { t: 'error', codigo: 'sala_inexistente', mensaje: 'no estás en una sala' });
      return;
    }

    if (msg.t === 'quitar_jugador') {
      // Sin tele no hay anfitrión: cualquiera de la mesa puede sacar a otro.
      if (!seJuegaSinTele(sala) && sala.tv !== socket) {
        enviar(socket, { t: 'error', codigo: 'jugada_invalida', mensaje: 'solo la TV puede quitar jugadores' });
        return;
      }
      // Con la partida andando, el que se va sigue en la mesa: si no elige,
      // sigue por defecto. Sacarlo a mitad de una noche rompería el reparto.
      if (sala.partida) return;
      const jugId = msg.jugador;
      const asientoABorrar = sala.asientos.get(jugId);
      if (asientoABorrar) {
        if (asientoABorrar.socket) {
          enviar(asientoABorrar.socket, { t: 'error', codigo: 'fuera_de_fase', mensaje: 'fuiste removido de la sala por el anfitrión' });
          asientoABorrar.socket.close();
        }
        sala.asientos.delete(jugId);
        registrar(sala, `sacan a ${comillas(asientoABorrar.nombre)}`);
      }
      revisarListos(sala);
      return;
    }

    const asiento = [...sala.asientos.values()].find((a) => a.socket === socket);

    if (msg.t === 'volver_sala') {
      if (asiento === undefined || !terminada(sala)) return;
      volverALaSala(sala, asiento);
      return;
    }

    if (msg.t === 'cambiar_juego') {
      const destino = (Object.keys(MOTORES) as IdMotor[]).find((id) => id === msg.juego);
      if (asiento === undefined || destino === undefined || destino === sala.juego || enPausa(sala)) return;
      if ((sala.partida && !terminada(sala)) || !entranTodos(sala, destino)) return;
      cambiarDeJuego(sala, destino, asiento);
      return;
    }

    if (msg.t === 'salir') {
      if (asiento === undefined) return;
      if (!sala.partida || terminada(sala)) salir(sala, asiento);
      else abandonar(sala, asiento);
      return;
    }

    if (msg.t === 'aspecto') {
      if (asiento === undefined) return;
      asiento.aspecto = msg.aspecto;
      // Con la partida andando queda anotado para la próxima.
      if (!sala.partida) revisarListos(sala);
      return;
    }

    if (msg.t === 'reaccion') {
      const ahora = Date.now();
      if (asiento === undefined || !sala.partida || ahora - (asiento.reaccionoEn ?? 0) < REACCION.pausa) return;
      asiento.reaccionoEn = ahora;
      mostrarReaccion(sala, asiento.id, msg.cual);
      return;
    }

    if (sala.partida) {
      if (asiento === undefined) return;
      let comando: Comando | null = null;
      if (msg.t !== 'revancha') comando = motor.jugada(msg, asiento.id);
      else
        // La mesa de la revancha es la sala de ahora: entran los que llegaron
        // tarde y quedan afuera los que la TV sacó.
        comando = {
          t: 'revancha',
          jugador: asiento.id,
          jugadores: mesa(sala),
          ...('forzar' in msg && msg.forzar ? { forzar: true } : {}),
        };

      if (comando === null) {
        enviar(socket, { t: 'error', codigo: 'fuera_de_fase', mensaje: 'eso no se puede ahora' });
        return;
      }
      const res = correr(sala, comando);
      // Un toque que llega tarde (la ventana ya cerró) no es un error de nadie:
      // se le repinta el celular con lo que hay y listo.
      if (!res.ok) publicarVistasPartida(sala, { jugador: asiento.id });
      return;
    }

    switch (msg.t) {
      case 'listo':
        if (asiento === undefined) return;
        asiento.listo = msg.listo;
        revisarListos(sala);
        return;
      case 'bots':
        if (asiento === undefined) return;
        sala.bots = msg.activos;
        publicarSala(sala);
        return;
      case 'modo':
        if (asiento === undefined) return;
        sala.modo = msg.modo;
        publicarSala(sala);
        return;
      default:
        enviar(socket, { t: 'error', codigo: 'fuera_de_fase', mensaje: 'comando inválido' });
    }
  });

  socket.on('close', () => {
    dejarDeMirar(socket);
    const sala = salaDe(socket);
    if (sala === undefined) return;
    if (sala.tv === socket) {
      seCortoLaTele(sala);
      return;
    }
    const asiento = [...sala.asientos.values()].find((a) => a.socket === socket);
    if (asiento !== undefined) {
      desconectar(sala, asiento.id);
      registrar(sala, `se desconecta ${comillas(asiento.nombre)}`);
      revisarListos(sala);
      if (seJuegaSinTele(sala) && [...sala.asientos.values()].every((a) => a.socket === null)) {
        esperarAlguien(sala);
      }
    }
  });
});

http.listen(config.PUERTO, () => {
  console.log(`juegos · servidor en http://localhost:${config.PUERTO}`);
  for (const m of montados) console.log(`  ${m.prefijo} → ${m.raiz}`);
  if (montados.length === 0) console.log('  sin builds: cada cliente lo sirve su propio Vite');
});
