// ============================================================================
// UTILIDADES COMUNES (fechas, dinero, textos)
// ============================================================================

/** Escapa un texto para meterlo en HTML sin riesgo. */
export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/** ID nuevo con el mismo formato que en el iPhone (UUID en mayúsculas). */
export function nuevoId() {
  if (crypto.randomUUID) return crypto.randomUUID().toUpperCase();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  }).toUpperCase();
}

export const recortado = (t) => String(t ?? '').trim();

// ----- Fechas ---------------------------------------------------------------

export function inicioDelDia(fecha) {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function sumarDias(fecha, dias) {
  const d = new Date(fecha);
  d.setDate(d.getDate() + dias);
  return d;
}

/** Días naturales de `a` a `b` (puede ser negativo). */
export function diasEntre(a, b) {
  return Math.round((inicioDelDia(b) - inicioDelDia(a)) / 86400000);
}

/** Esta fecha (día) con la hora y los minutos de `otra`. */
export function combinando(dia, otra) {
  const d = new Date(dia);
  d.setHours(otra.getHours(), otra.getMinutes(), 0, 0);
  return d;
}

const formatos = {};
function formato(clave, opciones) {
  if (!formatos[clave]) formatos[clave] = new Intl.DateTimeFormat('es-ES', opciones);
  return formatos[clave];
}

export const fechaCorta = (d) => d ? formato('corta', { day: 'numeric', month: 'short' }).format(d) : '';
export const fechaMedia = (d) => d ? formato('media', { day: 'numeric', month: 'short', year: 'numeric' }).format(d) : '';
export const fechaLarga = (d) => d ? formato('larga', { weekday: 'long', day: 'numeric', month: 'long' }).format(d) : '';
export const diaSemana = (d) => d ? formato('semana', { weekday: 'short', day: 'numeric', month: 'short' }).format(d) : '';

/** Hora "HH:MM"; con `zona` ("Europe/Rome"), la hora local de ese sitio. */
export function hora(d, zona) {
  if (!d) return '';
  const opciones = { hour: '2-digit', minute: '2-digit' };
  if (zona) {
    try { return new Intl.DateTimeFormat('es-ES', { ...opciones, timeZone: zona }).format(d); } catch { /* zona rara */ }
  }
  return formato('hora', opciones).format(d);
}

const dos = (n) => String(n).padStart(2, '0');

/** "2026-12-01" (para <input type="date">). */
export function aInputFecha(d) {
  if (!d) return '';
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** "09:30" (para <input type="time">). */
export function aInputHora(d) {
  if (!d) return '';
  return `${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** "2026-12-01" -> Date a medianoche (hora del navegador). */
export function desdeInputFecha(texto) {
  if (!texto) return null;
  const [a, m, d] = texto.split('-').map(Number);
  return new Date(a, m - 1, d);
}

/** Minutos que la zona va por delante de UTC en ese momento. */
function desfaseZona(fecha, zona) {
  const partes = {};
  new Intl.DateTimeFormat('en-US', {
    timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(fecha).forEach((p) => { partes[p.type] = Number(p.value); });
  const comoUTC = Date.UTC(partes.year, partes.month - 1, partes.day, partes.hour, partes.minute, partes.second);
  return (comoUTC - fecha.getTime()) / 60000;
}

/** "2026-12-01T09:30" en la hora de `zona` (o la del navegador si no hay zona). */
export function aInputFechaHora(d, zona) {
  if (!d) return '';
  if (zona) {
    try {
      const local = new Date(d.getTime() + desfaseZona(d, zona) * 60000);
      return `${local.getUTCFullYear()}-${dos(local.getUTCMonth() + 1)}-${dos(local.getUTCDate())}T${dos(local.getUTCHours())}:${dos(local.getUTCMinutes())}`;
    } catch { /* zona rara: se usa la del navegador */ }
  }
  return `${aInputFecha(d)}T${aInputHora(d)}`;
}

/** Lo contrario de `aInputFechaHora`. */
export function desdeInputFechaHora(texto, zona) {
  if (!texto) return null;
  const [f, h] = texto.split('T');
  const [a, m, d] = f.split('-').map(Number);
  const [hh, mm] = (h || '00:00').split(':').map(Number);
  if (zona) {
    try {
      const utc = Date.UTC(a, m - 1, d, hh, mm);
      let t = utc - desfaseZona(new Date(utc), zona) * 60000;
      t = utc - desfaseZona(new Date(t), zona) * 60000;
      return new Date(t);
    } catch { /* zona rara */ }
  }
  return new Date(a, m - 1, d, hh, mm);
}

// ----- Dinero ---------------------------------------------------------------

const monedas = {};
export function dinero(cantidad, divisa = 'EUR') {
  try {
    // useGrouping 'always': «3.000,00 €» (como en el iPhone) y no «3000,00 €».
    if (!monedas[divisa]) monedas[divisa] = new Intl.NumberFormat('es-ES', { style: 'currency', currency: divisa, useGrouping: 'always' });
    return monedas[divisa].format(cantidad || 0);
  } catch {
    return `${(cantidad || 0).toFixed(2)} ${divisa}`;
  }
}

/** Lee un número escrito con coma o con punto ("12,50"). */
export function leerNumero(texto) {
  const n = parseFloat(String(texto ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export const redondear2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Convierte un texto en URL válida (añade https:// si falta). */
export function urlDesdeTexto(texto) {
  let t = recortado(texto);
  if (!t) return null;
  if (!t.toLowerCase().startsWith('http')) t = 'https://' + t;
  try {
    const u = new URL(t);
    return u.hostname ? u.href : null;
  } catch {
    return null;
  }
}

/** Enlace seguro (solo http/https) o "" si no lo es. */
export function enlaceSeguro(texto) {
  const u = urlDesdeTexto(texto);
  return u && /^https?:/i.test(u) ? u : '';
}

export function urlMapa(consulta) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(consulta);
}
