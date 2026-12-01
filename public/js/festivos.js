// ============================================================================
// FESTIVOS DEL DESTINO (date.nager.at: gratis y sin clave), como Festivos.swift.
// Se guardan en el navegador por país y año. Salen en el Plan ("🎉 Festivo…")
// y en la ficha del país.
// ============================================================================

import { totalDias, fechaParaDia } from './modelos.js';

const CLAVE_CACHE = 'escapadas_festivos_v1';
const TRADUCCIONES = {
  "New Year's Day": 'Año Nuevo', "New Year's Eve": 'Nochevieja', Epiphany: 'Reyes', 'Good Friday': 'Viernes Santo',
  'Maundy Thursday': 'Jueves Santo', 'Holy Saturday': 'Sábado Santo', 'Easter Sunday': 'Domingo de Pascua',
  'Easter Monday': 'Lunes de Pascua', 'Labour Day': 'Día del Trabajo', 'Labor Day': 'Día del Trabajo',
  'May Day': 'Primero de mayo', 'Ascension Day': 'Ascensión', 'Whit Sunday': 'Pentecostés', Pentecost: 'Pentecostés',
  'Whit Monday': 'Lunes de Pentecostés', 'Corpus Christi': 'Corpus Christi', 'Assumption Day': 'La Asunción',
  'Assumption of Mary': 'La Asunción', "All Saints' Day": 'Todos los Santos', "All Souls' Day": 'Día de Difuntos',
  'Immaculate Conception': 'Inmaculada Concepción', 'Christmas Eve': 'Nochebuena', 'Christmas Day': 'Navidad',
  "St. Stephen's Day": 'San Esteban', 'Boxing Day': 'Boxing Day (26 de diciembre)',
  'Independence Day': 'Día de la Independencia', 'National Day': 'Fiesta nacional', 'Liberation Day': 'Día de la Liberación',
  'Republic Day': 'Día de la República', 'Constitution Day': 'Día de la Constitución', 'Thanksgiving Day': 'Acción de Gracias',
  'Memorial Day': 'Memorial Day', 'Early May Bank Holiday': 'Festivo de mayo', 'Spring Bank Holiday': 'Festivo de primavera',
  'Summer Bank Holiday': 'Festivo de verano'
};

function leerCache() {
  try { return JSON.parse(localStorage.getItem(CLAVE_CACHE) || '{}'); } catch { return {}; }
}

const festivos = leerCache();        // "CZ-2026" -> [{ date, localName, name, global }]
const enCurso = new Set();
const fallidoEn = {};

export const nombreFestivo = (f) => TRADUCCIONES[f.name] || f.name;
export const esRegional = (f) => f.global === false;

const dosCifras = (n) => String(n).padStart(2, '0');
const textoDia = (d) => `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;

async function cargarAno(pais, ano) {
  const c = `${pais}-${ano}`;
  if (festivos[c] || enCurso.has(c)) return;
  if (fallidoEn[c] && Date.now() - fallidoEn[c] < 600000) return;
  enCurso.add(c);
  try {
    const r = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${ano}/${pais}`);
    if (r.status === 200) festivos[c] = await r.json();
    else if (r.status === 204 || r.status === 404) festivos[c] = [];      // país sin datos: no volver a preguntar
    else { fallidoEn[c] = Date.now(); return; }
    try { localStorage.setItem(CLAVE_CACHE, JSON.stringify(festivos)); } catch { /* lleno */ }
    window.dispatchEvent(new Event('escapadas:repintar'));
  } catch {
    fallidoEn[c] = Date.now();
  } finally {
    enCurso.delete(c);
  }
}

/** Descarga los festivos de los años que toca el viaje (si no están ya guardados). */
export function cargarFestivos(e) {
  const pais = (e.paisCodigo || '').toUpperCase();
  if (pais.length !== 2) return;
  for (const ano of new Set([e.fechaInicio.getFullYear(), e.fechaFin.getFullYear()])) cargarAno(pais, ano);
}

/** Festivo de ese día en ese país (null si no lo es o no se sabe todavía). */
export function festivoDe(pais, fecha) {
  const lista = festivos[`${(pais || '').toUpperCase()}-${fecha.getFullYear()}`];
  return lista?.find((f) => f.date === textoDia(fecha)) || null;
}

/** Festivos que caen durante el viaje: [{ dia, festivo }]. */
export function festivosDelViaje(e) {
  const pais = (e.paisCodigo || '').toUpperCase();
  if (pais.length !== 2) return [];
  const lista = [];
  for (let d = 1; d <= totalDias(e); d++) {
    const f = festivoDe(pais, fechaParaDia(e, d));
    if (f) lista.push({ dia: d, festivo: f });
  }
  return lista;
}
