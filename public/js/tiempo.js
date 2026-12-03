// ============================================================================
// TIEMPO Y SOL (4ª tanda; como Tiempo.swift, Sol.swift y Ambiente del iPhone)
//  · Previsión de Open-Meteo (gratis y sin clave), hasta 16 días vista, guardada
//    3 horas (y guardada en el navegador). También dice la zona horaria del destino.
//  · Amanecer y atardecer calculados aquí (fórmula astronómica, ±2 min).
//  · Si un plan es de interior o al aire libre (por el nombre, si no se marcó).
// ============================================================================

import { aInputFechaHora, desdeInputFechaHora } from './util.js';

// Guardada también en el navegador (como en el iPhone): así, al recargar o sin red,
// se sigue viendo la última previsión. Solo lo bajado hace menos de 17 días y, como
// mucho, los 30 sitios más recientes.
const CLAVE = 'escapadas_tiempo_v1';
const MAXIMO_GUARDADO = 17 * 24 * 3600000;
const MAXIMO_SITIOS = 30;

function leerGuardados() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (!guardado || typeof guardado !== 'object') return {};
    const ahora = Date.now();
    const vale = {};
    for (const [clave, l] of Object.entries(guardado)) {
      if (l && typeof l.en === 'number' && ahora - l.en < MAXIMO_GUARDADO && l.dias && typeof l.dias === 'object') {
        vale[clave] = { dias: l.dias, zona: l.zona || '', en: l.en };
      }
    }
    return vale;
  } catch {
    return {};
  }
}

function guardarLugares() {
  try {
    const ahora = Date.now();
    const recientes = Object.entries(lugares)
      .filter(([, l]) => ahora - l.en < MAXIMO_GUARDADO)
      .sort(([, a], [, b]) => b.en - a.en)
      .slice(0, MAXIMO_SITIOS);
    localStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(recientes)));
  } catch { /* sin espacio o sin permiso: se queda solo en memoria */ }
}

const lugares = leerGuardados();   // "lat,lon" -> { dias: { "yyyy-mm-dd": prevision }, zona, en }
const enCurso = new Set();
const fallidoEn = {};

const claveLugar = (lat, lon) => `${lat.toFixed(2)},${lon.toFixed(2)}`;
const dos = (n) => String(n).padStart(2, '0');
const textoDia = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

/** Descarga la previsión (si no está ya, o tiene más de 3 horas). Avisa para repintar al llegar. */
export async function cargarTiempo(lat, lon) {
  if (lat == null || lon == null) return;
  const clave = claveLugar(lat, lon);
  const ya = lugares[clave];
  if (ya && Date.now() - ya.en < 3 * 3600000) return;
  if (enCurso.has(clave) || (fallidoEn[clave] && Date.now() - fallidoEn[clave] < 600000)) return;
  enCurso.add(clave);
  try {
    const params = new URLSearchParams({
      latitude: lat.toFixed(4), longitude: lon.toFixed(4),
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'auto', forecast_days: '16'
    });
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!r.ok) throw new Error(String(r.status));
    const json = await r.json();
    const d = json.daily || {};
    const dias = {};
    (d.time || []).forEach((dia, i) => {
      dias[dia] = {
        codigo: d.weather_code?.[i] ?? -1,
        maxima: d.temperature_2m_max?.[i] ?? null,
        minima: d.temperature_2m_min?.[i] ?? null,
        probabilidadLluvia: d.precipitation_probability_max?.[i] ?? null
      };
    });
    lugares[clave] = { dias, zona: json.timezone || '', en: Date.now() };
    guardarLugares();
    delete fallidoEn[clave];
    setTimeout(() => window.dispatchEvent(new Event('escapadas:repintar')), 0);
  } catch {
    fallidoEn[clave] = Date.now();
  } finally {
    enCurso.delete(clave);
  }
}

/** Previsión de ese día (fecha del navegador), o null si no hay. */
export function prevision(lat, lon, fecha) {
  if (lat == null || lon == null) return null;
  return lugares[claveLugar(lat, lon)]?.dias[textoDia(fecha)] || null;
}

/** Zona horaria del destino ("Europe/Rome"), si ya se sabe. */
export function zonaDe(lat, lon) {
  if (lat == null || lon == null) return null;
  return lugares[claveLugar(lat, lon)]?.zona || null;
}

/** Códigos meteorológicos WMO de Open-Meteo. */
export function emojiTiempo(c) {
  if (c === 0) return '☀️';
  if (c === 1 || c === 2) return '🌤️';
  if (c === 3) return '☁️';
  if (c === 45 || c === 48) return '🌫️';
  if (c >= 51 && c <= 57) return '🌦️';
  if (c >= 61 && c <= 67) return '🌧️';
  if (c >= 71 && c <= 77) return '🌨️';
  if (c >= 80 && c <= 82) return '🌦️';
  if (c === 85 || c === 86) return '🌨️';
  if (c >= 95 && c <= 99) return '⛈️';
  return '🌡️';
}

export function descripcionTiempo(c) {
  if (c === 0) return 'Despejado';
  if (c === 1 || c === 2) return 'Poco nuboso';
  if (c === 3) return 'Nublado';
  if (c === 45 || c === 48) return 'Niebla';
  if (c >= 51 && c <= 57) return 'Llovizna';
  if (c >= 61 && c <= 67) return 'Lluvia';
  if (c >= 71 && c <= 77) return 'Nieve';
  if (c >= 80 && c <= 82) return 'Chubascos';
  if (c === 85 || c === 86) return 'Chubascos de nieve';
  if (c >= 95 && c <= 99) return 'Tormenta';
  return 'Variable';
}

/** ¿Ese día se espera lluvia? (igual que Ambiente.lluvioso) */
export function lluvioso(p) {
  if (!p) return false;
  if (p.probabilidadLluvia != null && p.probabilidadLluvia >= 60) return true;
  const c = p.codigo;
  return (c >= 61 && c <= 67) || (c >= 80 && c <= 82) || (c >= 95 && c <= 99);
}

// ----- Interior o al aire libre (Ambiente.de del iPhone) --------------------------------------

export const INTERIOR = 'interior';
export const EXTERIOR = 'exterior';

const PALABRAS_INTERIOR = [
  'museo', 'museu', 'musée', 'museum', 'galería', 'galeria', 'gallery', 'exposición', 'exposicion',
  'acuario', 'aquarium', 'catedral', 'iglesia', 'basílica', 'basilica', 'capilla', 'mezquita', 'sinagoga',
  'teatro', 'ópera', 'opera', 'cine', 'concierto', 'musical', 'restaurante', 'cena', 'comida', 'almuerzo',
  'desayuno', 'brunch', 'café', 'cafetería', 'bar ', 'cervecería', 'vinoteca', 'cata', 'mercado',
  'centro comercial', 'tienda', 'compras', 'outlet', 'spa', 'baños', 'hammam', 'termas', 'masaje',
  'palacio', 'castillo', 'biblioteca', 'planetario', 'escape room', 'bolera', 'casino', 'clase de',
  'taller', 'tour gastronómico', 'hotel'
];

const PALABRAS_EXTERIOR = [
  'parque', 'park', 'jardín', 'jardin', 'garden', 'playa', 'beach', 'cala', 'mirador', 'paseo',
  'excursión', 'excursion', 'ruta', 'senderismo', 'trekking', 'montaña', 'lago', 'río', 'rio',
  'barco', 'crucero', 'kayak', 'bici', 'bicicleta', 'zoo', 'safari', 'atracciones', 'puerto',
  'plaza', 'puente', 'muralla', 'ruinas', 'acantilado', 'cascada', 'atardecer', 'amanecer',
  'picnic', 'free tour', 'tour a pie', 'golf', 'esquí', 'esqui', 'snorkel', 'buceo', 'surf'
];

/** "interior", "exterior" o "" si no se sabe. */
export function ambienteDe(a) {
  if (a.ambiente === INTERIOR || a.ambiente === EXTERIOR) return a.ambiente;
  const nombre = ` ${String(a.nombreSitio || '').toLowerCase()} `;
  if (PALABRAS_INTERIOR.some((p) => nombre.includes(p))) return INTERIOR;
  if (PALABRAS_EXTERIOR.some((p) => nombre.includes(p))) return EXTERIOR;
  return '';
}

// ----- Sol --------------------------------------------------------------------------------------

/** Salida y puesta del sol (instantes exactos) el día de `fecha` (del navegador). null cerca de los polos. */
export function salidaYPuesta(fecha, lat, lon) {
  const rad = Math.PI / 180;
  const medianoche = Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 1000;
  const diaJuliano = medianoche / 86400 + 2440587.5;
  const n = Math.ceil(diaJuliano - 2451545.0 + 0.0008);
  const mediodiaMedio = n - lon / 360;
  const anomalia = (357.5291 + 0.98560028 * mediodiaMedio) % 360;
  const m = anomalia * rad;
  const centro = 1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m);
  const longitud = (anomalia + centro + 180 + 102.9372) % 360;
  const l = longitud * rad;
  const transito = 2451545.0 + mediodiaMedio + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * l);
  const senoDeclinacion = Math.sin(l) * Math.sin(23.4397 * rad);
  const cosenoDeclinacion = Math.cos(Math.asin(senoDeclinacion));
  const phi = lat * rad;
  const cosenoAngulo = (Math.sin(-0.833 * rad) - Math.sin(phi) * senoDeclinacion) / (Math.cos(phi) * cosenoDeclinacion);
  if (cosenoAngulo < -1 || cosenoAngulo > 1) return null;
  const angulo = Math.acos(cosenoAngulo) / rad;
  const aFecha = (juliano) => new Date((juliano - 2440587.5) * 86400000);
  return { salida: aFecha(transito - angulo / 360), puesta: aFecha(transito + angulo / 360) };
}

/**
 * La misma hora «de reloj» que en `zona` (la de un aeropuerto o el destino), pero en la
 * hora del navegador: así se compara con los planes y el alojamiento, como en el iPhone.
 */
export const horaDeReloj = (d, zona) => (zona ? desdeInputFechaHora(aInputFechaHora(d, zona)) : d);
