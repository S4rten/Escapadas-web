// ============================================================================
// CERCA (4ª tanda): lo que comparten «¿Y ahora qué?», «Necesito…», las paradas
// por el camino y las zonas de tráfico.
//  · Dónde estáis: la ubicación del navegador (pide permiso la primera vez).
//  · OpenStreetMap: Nominatim (direcciones y sitios cerca, rápido) y Overpass (zonas de
//    tráfico, más lento). Gratis y sin clave.
//  · Wikipedia: sitios con artículo cerca de un punto, con resumen y foto.
// En el iPhone esto lo hacen Apple Maps y la ubicación del iPhone.
// ============================================================================

import { normalizarTexto, distanciaKm } from './modelos.js';

/** Metros entre dos puntos { lat, lon }. */
export const metrosEntre = (a, b) => distanciaKm(a.lat, a.lon, b.lat, b.lon) * 1000;

/** "🚶 7 min · 550 m" (andando; las calles alargan ~30 % la línea recta). */
export function textoDistancia(metros) {
  const minutos = Math.max(1, Math.round((metros * 1.3) / 80));
  const distancia = metros >= 1000
    ? `${(metros / 1000).toFixed(1).replace('.', ',')} km`
    : `${Math.round(metros / 10) * 10} m`;
  return `🚶 ${minutos} min · ${distancia}`;
}

/** "45 min", "1 h 20 min", "9 h". */
export function textoMinutos(m) {
  if (m < 60) return `${m} min`;
  const horas = Math.floor(m / 60);
  const resto = m % 60;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

const GENERICAS = new Set([
  'museo', 'museum', 'parque', 'park', 'zoo', 'tour', 'free tour', 'excursion',
  'entrada', 'entradas', 'monumento', 'teatro', 'concierto', 'castillo', 'catedral',
  'palacio', 'iglesia', 'mirador', 'playa', 'visita', 'visita guiada'
]);

/** ¿Es el mismo sitio? ("Museo Frida Kahlo" ≈ "frida kahlo"). Igual que Entrada.mismoSitio del iPhone. */
export function mismoSitio(a, b) {
  const x = normalizarTexto(a);
  const y = normalizarTexto(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const corto = x.length <= y.length ? x : y;
  const largo = x.length <= y.length ? y : x;
  if (corto.length < 4 || GENERICAS.has(corto)) return false;
  return ` ${largo} `.includes(` ${corto} `);
}

/** Enlace para ir andando con Google Maps. */
export function urlIr(lat, lon, modo = 'walking') {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}&travelmode=${modo}`;
}

// ----- Dónde estáis ------------------------------------------------------------------------

/** { lat, lon } o { error: 'denegada' | 'nodisponible' }. Solo pide la ubicación al usarla. */
export function posicionActual() {
  return new Promise((resolver) => {
    if (!navigator.geolocation) return resolver({ error: 'nodisponible' });
    navigator.geolocation.getCurrentPosition(
      (p) => resolver({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (err) => resolver({ error: err.code === 1 ? 'denegada' : 'nodisponible' }),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 120000 }
    );
  });
}

export const textoSinUbicacion = (r) => (r.error === 'denegada'
  ? 'El navegador no tiene permiso para saber dónde estáis (se da en el candado 🔒 junto a la dirección de la web).'
  : 'No se ha podido saber dónde estáis.');

// ----- OpenStreetMap: Overpass -------------------------------------------------------------

// Solo el servidor principal: los espejos a veces no tienen las zonas al día y dirían
// «no hay zonas» cuando sí las hay. Si está ocupado (429, 502, 503, 504) se reintenta.
// Las consultas van en fila, una detrás de otra: con dos a la vez el servidor dice «ocupado».
const SERVIDOR_OVERPASS = 'https://overpass-api.de/api/interpreter';
const ESPERAS = [0, 4000, 10000, 20000];
let filaOverpass = Promise.resolve();

/** Los elementos que devuelve la consulta, o null si el servidor no ha contestado. */
export function overpass(consulta) {
  const turno = filaOverpass.then(() => consultarOverpass(consulta));
  filaOverpass = turno.catch(() => null);
  return turno;
}

async function consultarOverpass(consulta) {
  for (const espera of ESPERAS) {
    if (espera) await new Promise((listo) => setTimeout(listo, espera));
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), 90000);
    try {
      const r = await fetch(SERVIDOR_OVERPASS, { method: 'POST', body: new URLSearchParams({ data: consulta }), signal: corte.signal });
      if ([429, 502, 503, 504].includes(r.status)) continue;
      if (!r.ok) return null;
      const json = await r.json();
      return Array.isArray(json.elements) ? json.elements : null;
    } catch {
      /* sin conexión o demasiado lento: se reintenta */
    } finally {
      clearTimeout(reloj);
    }
  }
  return null;
}

/** Posición de un elemento de Overpass (nodo, o el centro de una vía o relación). */
export function posicionOSM(el) {
  if (typeof el.lat === 'number') return { lat: el.lat, lon: el.lon };
  if (el.center) return { lat: el.center.lat, lon: el.center.lon };
  return null;
}

/** "Calle Mayor 3" con las etiquetas de dirección de OpenStreetMap. */
export function direccionOSM(t = {}) {
  const calle = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
  return calle || t['addr:place'] || '';
}

// ----- OpenStreetMap: Nominatim (direcciones) ------------------------------------------------
// Como mucho una petición por segundo (lo pide OpenStreetMap). Lo ya buscado se guarda aquí.

const CLAVE_DIRECCIONES = 'escapadas_direcciones_v1';
let direcciones = {};
try { direcciones = JSON.parse(localStorage.getItem(CLAVE_DIRECCIONES) || '{}') || {}; } catch { direcciones = {}; }
let cola = Promise.resolve();

function turnoNominatim() {
  const turno = cola.then(() => new Promise((listo) => setTimeout(listo, 1100)));
  cola = turno;
  return turno;
}

/** Lugares que encajan con lo escrito: [{ nombre, detalle, lat, lon, pais }]. */
export async function buscarDirecciones(texto, limite = 5) {
  const q = String(texto || '').trim();
  if (q.length < 3) return [];
  await turnoNominatim();
  try {
    const params = new URLSearchParams({ format: 'jsonv2', q, limit: String(limite), 'accept-language': 'es', addressdetails: '1' });
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
    if (!r.ok) return null;
    const lista = await r.json();
    return lista.map((x) => {
      const partes = String(x.display_name || '').split(',').map((p) => p.trim());
      return {
        nombre: x.name || partes[0] || q, detalle: partes.slice(1, 4).join(', '),
        lat: Number(x.lat), lon: Number(x.lon), pais: String(x.address?.country_code || '').toUpperCase()
      };
    }).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon));
  } catch {
    return null;
  }
}

/**
 * Sitios de un tipo dentro de un cuadrado alrededor de un punto: «pharmacy», «restaurant»,
 * «toilets»… (o un texto). Contesta en menos de un segundo (Overpass a veces tarda minutos).
 * Devuelve elementos con la misma forma que los de Overpass ({ type, id, lat, lon, tags }),
 * como mucho 40, o null si no ha contestado.
 */
export async function sitiosCerca(c, radio, consulta, limite = 40) {
  const dLat = radio / 111320;
  const dLon = radio / (111320 * Math.cos((c.lat * Math.PI) / 180));
  const viewbox = [c.lon - dLon, c.lat + dLat, c.lon + dLon, c.lat - dLat].map((x) => x.toFixed(6)).join(',');
  await turnoNominatim();
  try {
    const params = new URLSearchParams({
      format: 'jsonv2', q: consulta, viewbox, bounded: '1', limit: String(limite),
      'accept-language': 'es', extratags: '1', addressdetails: '1'
    });
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
    if (!r.ok) return null;
    const lista = await r.json();
    return lista.map((x) => {
      const dir = x.address || {};
      return {
        type: x.osm_type, id: x.osm_id, lat: Number(x.lat), lon: Number(x.lon),
        tags: {
          ...(x.extratags || {}), name: x.name || '', [x.category]: x.type,
          'addr:street': dir.road || dir.pedestrian || dir.square || dir.footway || '', 'addr:housenumber': dir.house_number || ''
        }
      };
    }).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon));
  } catch {
    return null;
  }
}

/** Posición ya conocida de una dirección (sin preguntar): { lat, lon }, null (no se encontró) o undefined. */
export const direccionConocida = (texto) => direcciones[String(texto || '').trim().toLowerCase()];

/** Posición de una dirección (la primera que encuentre OpenStreetMap). */
export async function situarDireccion(texto) {
  const clave = String(texto || '').trim().toLowerCase();
  if (!clave) return null;
  if (clave in direcciones) return direcciones[clave];
  const lista = await buscarDirecciones(texto, 1);
  if (lista === null) return null;          // sin conexión: se volverá a probar
  direcciones[clave] = lista[0] ? { lat: lista[0].lat, lon: lista[0].lon } : null;
  try { localStorage.setItem(CLAVE_DIRECCIONES, JSON.stringify(direcciones)); } catch { /* lleno */ }
  return direcciones[clave];
}

// ----- Wikipedia --------------------------------------------------------------------------------

/** Las dos primeras frases (como mucho unos 260 caracteres), sin las marcas de las notas. */
function resumenCorto(texto) {
  const limpio = String(texto || '').replace(/​/g, '').replace(/\s+/g, ' ').trim();
  const frases = limpio.match(/[^.!?]+[.!?]+(\s|$)/g) || [limpio];
  let resumen = frases.slice(0, 2).join('').trim();
  if (resumen.length > 260) resumen = `${resumen.slice(0, 257).replace(/\s+\S*$/, '')}…`;
  return resumen;
}

/**
 * Artículos con coordenadas cerca de un punto, con resumen, descripción y foto.
 * Devuelve las páginas, [] si no hay nada, o null si Wikipedia no ha contestado
 * (a veces dice que está demasiado ocupada: se reintenta dos veces).
 */
export async function wikipediaCerca(lat, lon, { radio = 1200, limite = 30, idioma = 'es', foto = 240, info = false } = {}) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', origin: '*',
    generator: 'geosearch', ggscoord: `${lat.toFixed(6)}|${lon.toFixed(6)}`,
    ggsradius: String(Math.round(Math.min(10000, Math.max(100, radio)))), ggslimit: String(limite),
    prop: `coordinates|pageimages|description|extracts${info ? '|info' : ''}`,
    exintro: '1', explaintext: '1', exsentences: '2', exlimit: '20',
    piprop: 'thumbnail', pithumbsize: String(foto), pilimit: String(limite), colimit: String(limite)
  });
  for (let intento = 0; intento < 3; intento++) {
    if (intento > 0) await new Promise((listo) => setTimeout(listo, 1500 * intento));
    try {
      const r = await fetch(`https://${idioma}.wikipedia.org/w/api.php?${params}`);
      const json = await r.json();
      if (json.error) continue;
      // A veces llega la introducción entera: se dejan las dos primeras frases.
      return (json.query?.pages || []).map((p) => ({ ...p, extract: resumenCorto(p.extract) }));
    } catch { /* se reintenta */ }
  }
  return null;
}
