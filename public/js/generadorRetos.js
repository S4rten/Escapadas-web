// ============================================================================
// RETOS SUGERIDOS Y RETO SORPRESA DEL DÍA (como GeneradorRetos.swift y
// VistaRetoDelDia.swift).
//  · Sugeridos: cada vez 10 distintos (sitios reales cerca del destino, de
//    Wikipedia, y retos inventados combinando piezas).
//  · Reto del día: se elige con la misma semilla que el iPhone (viaje + día), así
//    la web y los iPhones ven el mismo reto sin guardar nada.
// ============================================================================

import { RETOS_SUGERIDOS } from './modelos.js';

const CLAVE_HISTORIAL = 'escapadas_retos_sugeridos_v1';
const MAXIMO_HISTORIAL = 400;

const COSAS = [
  'una puerta de colores', 'un gato callejero', 'un perro con mucho estilo', 'una bicicleta aparcada',
  'un balcón lleno de flores', 'una fuente', 'el transporte típico del sitio', 'un cartel que no entendáis',
  'la ventana más bonita del día', 'un reloj en la calle', 'una escalera curiosa', 'un puente',
  'un grafiti', 'una estatua', 'un músico callejero', 'un puesto del mercado', 'el plato más típico',
  'el mejor postre del viaje', 'una tienda antigua', 'un buzón', 'una farola bonita', 'los tejados',
  'un árbol enorme', 'una barca', 'un campanario', 'una plaza con vida', 'un coche antiguo',
  'un escaparate original', 'un helado', 'vuestro café de la mañana', 'una calle estrechísima',
  'un banco para descansar', 'un letrero luminoso', 'una señal de tráfico rara', 'un mosaico',
  'unas baldosas bonitas', 'una nube con forma de algo', 'una pintada con mensaje', 'una cúpula',
  'un mirador', 'una persiana pintada', 'un tranvía', 'una paloma posando', 'un detalle diminuto que nadie mira'
];
const MANERAS = [
  'desde abajo', 'reflejada en un charco o un cristal', 'con los dos en la foto', 'en blanco y negro',
  'sin que se vea el cielo', 'desde lo más alto que podáis', 'enmarcada con vuestras manos',
  'muy de cerca, que no se sepa qué es', 'con algo rojo al lado', 'al atardecer', 'de noche',
  'sin usar el zoom', 'torcida a propósito', 'con vuestras sombras', 'como si fuera una postal',
  'desde el suelo', 'a través de una ventana', 'con algo borroso delante', 'a contraluz',
  'en menos de 30 segundos desde que la veáis', 'con un desconocido al lado', 'imitando su pose',
  'en vertical y en horizontal (y elegid la mejor)', 'con el móvil boca abajo'
];
const POSES = [
  'saltando a la vez', 'con cara de sorpresa', 'imitando una estatua', 'con la peor cara posible',
  'dándoos un beso', 'con gafas de sol los dos', 'riéndoos a carcajadas', 'de espaldas',
  'haciendo un corazón con las manos', 'señalando algo que no sale en la foto', 'con la boca llena',
  'sin mirar a la cámara', 'con un gorro o un sombrero', 'en plan foto de pasaporte', 'abrazados',
  'chocando los cinco', 'como en la portada de un disco', 'con cara de turistas perdidos',
  'con un recuerdo recién comprado', 'bailando'
];
const SITIOS = [
  'en una plaza', 'junto al agua', 'en un mirador', 'delante de una puerta enorme',
  'en el transporte público', 'en un mercado', 'con un monumento al fondo', 'en una calle estrecha',
  'delante de vuestro alojamiento', 'en lo más alto que subáis', 'en una terraza', 'en una escalera',
  'debajo de un árbol', 'en un puente', 'en la entrada de un museo', 'junto a una fuente',
  'en una tienda de recuerdos', 'con las mejores vistas del día', 'en un parque', 'en una estación'
];
const COLORES = ['rojo', 'amarillo', 'verde', 'azul', 'naranja', 'morado', 'rosa', 'blanco', 'dorado'];
const LETRAS = 'ABCDEFGIJLMNOPRSTV'.split('');
const SUELTOS = [
  '🍽️ Pedid algo de la carta sin saber qué es y fotografiadlo',
  '🗺️ Perdeos 15 minutos sin mapa y foto de donde acabéis',
  '🎨 Foto de los dos que parezca un cuadro',
  '🪞 Selfie en el espejo más bonito que encontréis',
  '🌅 Foto del amanecer (¡madrugón incluido!)',
  '👣 Foto de vuestros pies en tres suelos distintos',
  '🧭 Foto de algo que no exista en vuestra ciudad',
  '🚶 Foto de la calle más bonita según los dos',
  '🍷 Brindis con la bebida típica del sitio',
  '📮 Foto con algo del color de vuestra ropa',
  '🗣️ Aprended a decir «gracias» en el idioma local y grabad a alguien respondiendo',
  '🎭 Recread una escena de película en un sitio del viaje',
  '🕰️ Foto exactamente a las 12:00 estéis donde estéis',
  '🛍️ Foto del recuerdo más feo de la tienda',
  '🐾 Foto con el primer animal que veáis hoy',
  '🌧️ Foto bonita aunque haga mal tiempo',
  '🎶 Foto de alguien tocando música',
  '🧁 Foto del dulce más raro del viaje',
  '🚪 Foto de la puerta más grande que encontréis',
  '🌉 Foto de los dos con el sitio más alto de la ciudad al fondo',
  ...RETOS_SUGERIDOS
];
const PLANTILLAS_LUGAR = [
  '🏛️ Selfie delante de «%@»',
  '📸 La foto más original de «%@»',
  '🤳 Imitad una pose con «%@» al fondo',
  '🗺️ Llegad hasta «%@» y haceos una foto',
  '🌅 Foto de «%@» con buena luz'
];

const al = (lista) => lista[Math.floor(Math.random() * lista.length)];
const entre = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

function retoInventado() {
  const tirada = Math.floor(Math.random() * 100);
  if (tirada < 40) return `📸 Foto de ${al(COSAS)} ${al(MANERAS)}`;
  if (tirada < 75) return `🤳 Selfie ${al(POSES)} ${al(SITIOS)}`;
  if (tirada < 83) return `🎨 Encontrad ${entre(3, 5)} cosas de color ${al(COLORES)} y foto a cada una`;
  if (tirada < 90) return `🔤 Foto de algo que empiece por la letra ${al(LETRAS)}`;
  return al(SUELTOS);
}

function leerHistorial() {
  try { return JSON.parse(localStorage.getItem(CLAVE_HISTORIAL) || '[]'); } catch { return []; }
}

function apuntarEnHistorial(nuevos) {
  const lista = [...leerHistorial(), ...nuevos.map((r) => r.toLowerCase())].slice(-MAXIMO_HISTORIAL);
  try { localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(lista)); } catch { /* lleno */ }
}

/** Sitios con artículo en Wikipedia a menos de 10 km (sin clave). */
async function lugaresCercanos(lat, lon, destino) {
  try {
    const params = new URLSearchParams({
      action: 'query', list: 'geosearch', gscoord: `${lat}|${lon}`, gsradius: '10000', gslimit: '100', format: 'json', origin: '*'
    });
    // A veces Wikipedia contesta «demasiado ocupado» (cirrussearch-too-busy): se reintenta hasta 3 veces.
    let json = null;
    for (let intento = 0; intento < 3; intento++) {
      const r = await fetch(`https://es.wikipedia.org/w/api.php?${params}`);
      json = await r.json();
      if (!String(json?.error?.code || '').includes('too-busy')) break;
      await new Promise((esperar) => setTimeout(esperar, 700 * (intento + 1)));
    }
    // Fuera la propia ciudad y lo que no tiene gracia para una foto (carreteras, distritos…).
    const ciudad = (destino || '').trim().toLowerCase();
    const descartar = ['anexo:', 'autovía', 'autopista', 'carretera', 'línea ', 'distrito', 'municipio', 'provincia'];
    return (json.query?.geosearch || []).map((x) => x.title).filter((titulo) => {
      const t = titulo.toLowerCase();
      if (titulo.length < 4 || titulo.length > 45 || t === ciudad) return false;
      return !descartar.some((d) => t.includes(d));
    });
  } catch {
    return [];
  }
}

/** 10 retos nuevos para esta escapada: sin repetir los ya añadidos ni los sugeridos hace poco. */
export async function sugerirRetos(escapada, yaAnadidos, cuantos = 10) {
  let historial = new Set(leerHistorial());
  const anadidos = new Set(yaAnadidos.map((t) => t.toLowerCase()));
  const elegidos = [];
  const claves = new Set();
  const aceptar = (reto) => {
    const clave = reto.toLowerCase();
    if (historial.has(clave) || anadidos.has(clave) || claves.has(clave)) return;
    elegidos.push(reto);
    claves.add(clave);
  };
  // 1) Hasta 4 sitios reales cerca del destino.
  if (escapada.latitud != null && escapada.longitud != null) {
    const lugares = (await lugaresCercanos(escapada.latitud, escapada.longitud, escapada.destino)).sort(() => Math.random() - 0.5);
    for (const lugar of lugares) {
      if (elegidos.length >= 4) break;
      aceptar(al(PLANTILLAS_LUGAR).replace('%@', lugar));
    }
  }
  // 2) El resto, inventados al azar.
  let intentos = 0;
  while (elegidos.length < cuantos && intentos < 1000) { intentos++; aceptar(retoInventado()); }
  // Si el historial ya lo tiene casi todo, se permite repetir.
  if (elegidos.length < cuantos) {
    try { localStorage.removeItem(CLAVE_HISTORIAL); } catch { /* nada */ }
    historial = new Set();
    while (elegidos.length < cuantos && intentos < 2000) { intentos++; aceptar(retoInventado()); }
  }
  apuntarEnHistorial(elegidos);
  return elegidos.sort(() => Math.random() - 0.5);
}

// ----- Reto sorpresa del día (el mismo en la web y en los iPhones) -------------------------------

const RETOS_SORPRESA = [
  'Selfie con el plato más raro que encontréis',
  'Foto de los dos con un desconocido haciendo el signo de la paz',
  'Recread una postal típica del sitio',
  'Selfie con un animal (¡de lejos si hace falta!)',
  'Foto de vuestras sombras juntas',
  'Foto de algo de vuestro color favorito',
  'Selfie con la peor cara posible',
  'Foto de la puerta más bonita que veáis',
  'Foto del mejor postre del día',
  'Selfie imitando a un cuadro o una estatua',
  'Foto de vuestros pies en un sitio especial',
  'Foto con un cartel en el idioma local',
  'Selfie en lo más alto que podáis subir',
  'Foto de algo que no hay en casa',
  'Foto de un músico o artista callejero',
  'Selfie con un monumento al fondo y cara de sorpresa',
  'Foto de vuestro reflejo en un escaparate o charco',
  'Foto del mercado o tienda más curiosa',
  'Selfie dándoos un beso en un sitio con vistas',
  'Foto de un detalle diminuto que casi nadie mira',
  'Foto de los dos saltando a la vez',
  'Foto con el transporte típico del lugar',
  'Selfie con la bebida típica',
  'Foto artística de una ventana',
  'Selfie de buenos días antes de desayunar',
  'Foto del atardecer desde un sitio nuevo',
  'Foto de una pintada o arte urbano',
  'Selfie con alguien que lleve sombrero',
  'Foto de algo que os haga reír',
  'Foto de las vistas desde vuestro alojamiento'
];

const MASCARA = (1n << 64n) - 1n;

/** Hash propio (djb2 sobre los bytes UTF-8), igual que en el iPhone. */
function semillaEstable(texto) {
  let hash = 5381n;
  for (const byte of new TextEncoder().encode(texto)) hash = (hash * 33n + BigInt(byte)) & MASCARA;
  return hash;
}

/** Generador con semilla (SplitMix64), igual que GeneradorSemilla del iPhone. */
function generador(semilla) {
  let estado = semilla;
  return () => {
    estado = (estado + 0x9E3779B97F4A7C15n) & MASCARA;
    let z = estado;
    z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & MASCARA;
    z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & MASCARA;
    return z ^ (z >> 31n);
  };
}

/** Reto del día `dia` de una escapada (siempre el mismo, también en los iPhones). */
export function retoDelDia(escapadaId, dia) {
  const siguiente = generador(semillaEstable(escapadaId));
  const barajados = [...RETOS_SORPRESA];
  // Barajado Fisher-Yates propio, el mismo que en el iPhone.
  for (let i = barajados.length - 1; i > 0; i--) {
    const j = Number(siguiente() % BigInt(i + 1));
    [barajados[i], barajados[j]] = [barajados[j], barajados[i]];
  }
  return `🎲 Día ${dia}: ${barajados[Math.max(0, dia - 1) % barajados.length]}`;
}
