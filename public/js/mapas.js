// ============================================================================
// MAPAS con Leaflet y OpenStreetMap (gratis y sin clave).
// Cada pantalla pone un hueco con `htmlMapa(...)`; después de pintar, `montarMapas()`
// mete en cada hueco su mapa. Los mapas se guardan para no perder el zoom ni
// parpadear cada vez que llegan datos nuevos.
// ============================================================================

import { esc } from './util.js';

const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/';
let L = null;
let cargando = null;

function cargarLeaflet() {
  if (L) return Promise.resolve(L);
  if (!cargando) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = LEAFLET + 'leaflet.css';
    document.head.appendChild(css);
    cargando = import(LEAFLET + 'leaflet-src.esm.js').then((m) => { L = m; return m; });
  }
  return cargando;
}

const mapas = new Map();     // clave -> { el, mapa, capa, firma }
let pendientes = [];

/**
 * Hueco para un mapa.
 * puntos: [{ lat, lon, etiqueta (emoji o número), titulo, sub, enlace, color }]
 * opciones: { alto, linea (unir los puntos en orden), zoom (con un solo punto) }
 */
export function htmlMapa(clave, puntos, opciones = {}) {
  pendientes.push({ clave, puntos, opciones });
  return `<div class="mapa-hueco" data-mapa="${esc(clave)}" style="height:${opciones.alto || 280}px"></div>`;
}

function popup(p) {
  return `<b>${esc(p.titulo || '')}</b>${p.sub ? `<br>${esc(p.sub)}` : ''}${p.enlace ? `<br><a href="${esc(p.enlace)}">Abrir</a>` : ''}`;
}

function dibujar(m, puntos, opciones) {
  m.capa.clearLayers();
  const coords = puntos.map((p) => [p.lat, p.lon]);
  if (opciones.linea && coords.length > 1) {
    L.polyline(coords, { color: '#ff6b4a', weight: 3, opacity: 0.75 }).addTo(m.capa);
  }
  for (const p of puntos) {
    const icono = L.divIcon({
      className: 'marcador',
      html: `<span style="background:${p.color || '#ff6b4a'}">${esc(p.etiqueta ?? '')}</span>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15]
    });
    L.marker([p.lat, p.lon], { icon: icono, title: p.titulo || '' }).bindPopup(popup(p)).addTo(m.capa);
  }
  if (coords.length === 1) m.mapa.setView(coords[0], opciones.zoom || 13);
  else if (coords.length > 1) m.mapa.fitBounds(coords, { padding: [30, 30], maxZoom: 15 });
  else m.mapa.setView([40.4, -3.7], 3);
}

/** Mete cada mapa en su hueco (se llama después de cada repintado). */
export async function montarMapas() {
  const lista = pendientes;
  pendientes = [];
  if (!lista.length) return;
  try {
    await cargarLeaflet();
  } catch {
    for (const { clave } of lista) {
      const hueco = document.querySelector(`[data-mapa="${CSS.escape(clave)}"]`);
      if (hueco) hueco.innerHTML = '<div class="nota" style="padding:16px">No se pudo cargar el mapa (¿sin conexión?).</div>';
    }
    return;
  }
  for (const { clave, puntos, opciones } of lista) {
    const hueco = document.querySelector(`[data-mapa="${CSS.escape(clave)}"]`);
    if (!hueco) continue;
    let m = mapas.get(clave);
    if (!m) {
      const el = document.createElement('div');
      el.className = 'mapa';
      el.style.height = hueco.style.height;
      hueco.replaceWith(el);
      const mapa = L.map(el, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
      }).addTo(mapa);
      m = { el, mapa, capa: L.layerGroup().addTo(mapa), firma: '' };
      mapas.set(clave, m);
    } else {
      hueco.replaceWith(m.el);
    }
    m.mapa.invalidateSize();
    const firma = JSON.stringify([puntos.map((p) => [p.lat, p.lon, p.etiqueta, p.titulo, p.sub, p.color]), !!opciones.linea]);
    if (firma !== m.firma) {
      m.firma = firma;
      dibujar(m, puntos, opciones);
    }
  }
}

/** La ruta en orden en Google Maps (andando), como en el iPhone. Hasta 9 paradas intermedias. */
export function urlRutaGoogle(puntos) {
  if (!puntos.length) return '';
  const texto = (p) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
  if (puntos.length === 1) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(texto(puntos[0]));
  }
  const params = new URLSearchParams({
    api: '1',
    origin: texto(puntos[0]),
    destination: texto(puntos[puntos.length - 1]),
    travelmode: 'walking'
  });
  const intermedios = puntos.slice(1, -1).slice(0, 9);
  if (intermedios.length) params.set('waypoints', intermedios.map(texto).join('|'));
  return 'https://www.google.com/maps/dir/?' + params.toString();
}
