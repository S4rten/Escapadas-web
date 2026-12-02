// ============================================================================
// NUESTRO MAPA: chinchetas de todas las escapadas con coordenadas (como VistaMapa.swift).
// Las sorpresas aún ocultas para ti no aparecen ni en el mapa ni en la lista.
// ============================================================================

import { nube } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc } from '../util.js';
import { sorpresaOculta, yaVivida } from '../modelos.js';
import { htmlMapa } from '../mapas.js';
import { textoFechas } from './comunes.js';
import { cabeceraSeccion } from './revista.js';

export function pintar() {
  const visibles = nube.datos.escapadas
    .filter((e) => !sorpresaOculta(e, sesion.miId))
    .sort((a, b) => b.fechaInicio - a.fechaInicio);
  const conCoordenadas = visibles.filter((e) => e.latitud != null && e.longitud != null);

  let html = cabeceraSeccion('Nuestro mapa', 'Dónde habéis estado y adónde vais', '', { primera: true });
  if (!nube.escapadasCargadas) return html + '<div class="cargando">Conectando…</div>';

  html += `<div class="tarjeta" style="padding:0;overflow:hidden">${htmlMapa('escapadas', conCoordenadas.map((e) => ({
    lat: e.latitud,
    lon: e.longitud,
    etiqueta: e.icono,
    titulo: `${e.icono} ${e.titulo}`,
    sub: `${e.destino ? `${e.destino} · ` : ''}${textoFechas(e)}`,
    enlace: `#/e/${encodeURIComponent(e.id)}/plan`,
    // Las ya vividas, en verde; las próximas, en el color de la app.
    color: yaVivida(e) ? '#34c759' : '#ff6b4a'
  })), { alto: 560, zoom: 6 })}</div>
    <p class="nota">🟠 Próximas · 🟢 Ya vividas. Toca una chincheta para ver la escapada.</p>`;

  if (!visibles.length) {
    return html + '<div class="tarjeta" style="text-align:center"><p class="nota">Cuando añadáis viajes, aparecerán aquí.</p></div>';
  }
  html += `<div class="lista">${visibles.map((e) => `
    <div class="fila pulsable" data-accion="abrir" data-href="#/e/${encodeURIComponent(e.id)}/plan">
      <div class="icono">${esc(e.icono)}</div>
      <div class="cuerpo">
        <div class="titulo">${esc(e.titulo)}</div>
        <div class="sub">${esc(e.destino || '')}</div>
      </div>
      ${e.latitud == null || e.longitud == null ? '<span class="sub" title="Sin ubicación exacta">📍✕</span>' : ''}
    </div>`).join('')}</div>`;
  if (conCoordenadas.length < visibles.length) {
    html += '<p class="nota">Las escapadas con 📍✕ no tienen ubicación: editadlas y revisad el destino (ej: «Oporto, Portugal»).</p>';
  }
  return html;
}

export const acciones = {};
