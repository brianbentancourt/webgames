/** Lista propia. Cada palabra tiene que poder dibujarse de muchas formas. */

export const CATEGORIAS: Readonly<Record<string, readonly string[]>> = {
  Animales: [
    'elefante', 'jirafa', 'pulpo', 'tortuga', 'pingüino', 'caracol', 'murciélago', 'cocodrilo',
    'mariposa', 'ballena', 'canguro', 'búho', 'cangrejo', 'víbora', 'conejo', 'tiburón', 'araña',
    'pato', 'león', 'vaca', 'chancho', 'caballo', 'rana', 'abeja', 'erizo', 'flamenco', 'camello',
    'ardilla', 'foca', 'gallo', 'carpincho', 'ñandú',
  ],
  Comidas: [
    'pizza', 'hamburguesa', 'helado', 'banana', 'sandía', 'empanada', 'asado', 'chorizo', 'torta',
    'huevo frito', 'fideos', 'sushi', 'choclo', 'zanahoria', 'uvas', 'queso', 'medialuna',
    'pancho', 'milanesa', 'alfajor', 'ananá', 'frutilla', 'pochoclo', 'sopa', 'sándwich', 'flan',
    'cereza', 'limón', 'palta', 'chupetín', 'taco', 'chivito',
  ],
  'Cosas de la casa': [
    'heladera', 'inodoro', 'cama', 'lámpara', 'tijera', 'escoba', 'ducha', 'sillón', 'televisor',
    'reloj', 'espejo', 'llave', 'plancha', 'ventilador', 'cepillo de dientes', 'paraguas',
    'martillo', 'vela', 'enchufe', 'almohada', 'olla', 'tenedor', 'mate', 'termo', 'balde',
    'escalera', 'ventana', 'lavarropas', 'microondas', 'percha', 'regadera', 'estufa',
  ],
  Lugares: [
    'playa', 'hospital', 'escuela', 'circo', 'aeropuerto', 'cementerio', 'castillo', 'granja',
    'cine', 'supermercado', 'volcán', 'isla desierta', 'desierto', 'selva', 'iglesia', 'cárcel',
    'estadio', 'gimnasio', 'museo', 'zoológico', 'parque de diversiones', 'biblioteca',
    'peluquería', 'panadería', 'faro', 'pirámide', 'iglú', 'camping', 'estación de servicio',
    'puerto', 'montaña', 'cueva',
  ],
  Transportes: [
    'bicicleta', 'avión', 'submarino', 'helicóptero', 'tren', 'barco velero', 'globo aerostático',
    'patineta', 'moto', 'ómnibus', 'camión', 'tractor', 'cohete', 'ambulancia',
    'camión de bomberos', 'trineo', 'canoa', 'teleférico', 'monopatín', 'ovni', 'carreta',
    'grúa', 'taxi', 'patrullero', 'góndola', 'paracaídas', 'ascensor', 'alfombra voladora',
    'patines', 'jet ski', 'limusina', 'aplanadora',
  ],
  Oficios: [
    'bombero', 'médico', 'pirata', 'astronauta', 'cocinero', 'payaso', 'policía', 'pintor',
    'jardinero', 'pescador', 'mago', 'buzo', 'albañil', 'peluquero', 'dentista', 'cartero',
    'fotógrafo', 'árbitro', 'maestro', 'carpintero', 'mozo', 'granjero', 'detective', 'vaquero',
    'minero', 'piloto', 'cantante', 'científico', 'juez', 'guardavidas', 'panadero', 'electricista',
  ],
};
