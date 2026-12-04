// ============================================================================
// VISADOS (solo espacios de empresa, como Empresa.swift en el iPhone):
//   - herramienta del viaje (#/e/{id}/visados): cada viajero con su estado;
//   - aviso rojo en la ficha si quedan visados sin resolver y faltan ≤ 30 días;
//   - panel «Visados del equipo» (#/visados) y su tarjeta en Próximas, para gestores.
// Solo se guarda el ESTADO del visado: nunca números de pasaporte ni datos personales.
// ============================================================================

import { nube, esEmpresa, soyGestor, guardarVisado, escapada as buscarEscapada } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, fechaMedia } from '../util.js';
import {
  ESTADOS_VISADO, EMOJI_SEMAFORO, estadoVisado, visadoResuelto, viajerosDe, estadoVisadoViaje,
  yaVivida, diasHastaInicio
} from '../modelos.js';
import { colorViaje } from './revista.js';

const DIAS_AVISO = 30;

// ----- Datos -------------------------------------------------------------------------------

const idsMiembros = () => nube.miembros.map((m) => m.id);
const nombre = (id) => {
  const m = nube.miembros.find((x) => x.id === id);
  const n = m?.nombre || 'Sin nombre';
  return id === sesion.miId ? `${n} (tú)` : n;
};

/** El valor guardado del visado de una persona en un viaje (sin doc = «sinRevisar»). */
export function valorVisado(escapadaId, personaId) {
  return nube.datos.visados.find((v) => v.id === `${escapadaId}_${personaId}`)?.estado || 'sinRevisar';
}

/** Quién viaja en este viaje (vacío = todo el equipo). */
export const viajeros = (e) => viajerosDe(e, idsMiembros());

/** El gestor cambia el de cualquiera; cada viajero, solo el suyo. */
export const puedeCambiar = (personaId) => soyGestor() || personaId === sesion.miId;

/** Estado del viaje: el de su viajero más retrasado. */
export const estadoDelViaje = (e) => estadoVisadoViaje(viajeros(e).map((p) => valorVisado(e.id, p)));

/** Página de requisitos de entrada del país en exteriores.gob.es (como en el iPhone). */
const NOMBRES_WEB = {
  CZ: 'República Checa', KR: 'Corea', VA: 'Santa Sede', CI: 'Costa de Marfil', MM: 'Myanmar',
  PS: 'Palestina', TR: 'Turquía', US: 'Estados Unidos', GB: 'Reino Unido', HK: 'China', MO: 'China'
};
const PAGINA_GENERAL = 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Recomendaciones-de-viaje.aspx';
const PAGINA_PAIS = 'https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx';

export function urlRequisitos(e) {
  const iso = String(e?.paisCodigo || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(iso)) return PAGINA_GENERAL;
  let pais = NOMBRES_WEB[iso];
  if (!pais) {
    try { pais = new Intl.DisplayNames(['es-ES'], { type: 'region' }).of(iso); } catch { /* navegador antiguo */ }
  }
  if (!pais || pais === iso) return PAGINA_GENERAL;
  return `${PAGINA_PAIS}?trc=${encodeURIComponent(pais)}`;
}

// ----- Piezas ------------------------------------------------------------------------------

function selector(e, personaId) {
  const actual = estadoVisado(valorVisado(e.id, personaId)).valor;
  return `<select class="estrecho" style="width:auto" data-cambio="cambiarVisado" data-escapada="${esc(e.id)}" data-persona="${esc(personaId)}"
      aria-label="Estado del visado de ${esc(nombre(personaId))}">
      ${ESTADOS_VISADO.map(([v, t, s]) => `<option value="${v}" ${v === actual ? 'selected' : ''}>${EMOJI_SEMAFORO[s]} ${esc(t)}</option>`).join('')}
    </select>`;
}

function filaViajero(e, personaId) {
  const est = estadoVisado(valorVisado(e.id, personaId));
  return `
    <div class="fila">
      <div class="icono" aria-hidden="true">${est.emoji}</div>
      <div class="cuerpo">
        <div class="titulo">${esc(nombre(personaId))}</div>
        <div class="sub">${esc(est.etiqueta)}</div>
      </div>
      ${puedeCambiar(personaId) ? selector(e, personaId) : ''}
    </div>`;
}

// ----- Herramienta del viaje (#/e/{id}/visados) ----------------------------------------------

export function pintar(e) {
  const lista = viajeros(e);
  const todos = !(Array.isArray(e.viajeros) && e.viajeros.filter(Boolean).length);
  const general = estadoDelViaje(e);
  return `
    <p class="nota" style="margin-top:0">${todos ? 'Viaja todo el equipo.' : `${lista.length} ${lista.length === 1 ? 'viajero' : 'viajeros'}.`}
      Estado del viaje: ${general.emoji} ${esc(general.etiqueta)} (va como su viajero más retrasado).</p>
    <div class="lista">
      ${lista.length ? lista.map((p) => filaViajero(e, p)).join('') : '<div class="fila vacia">Todavía no hay nadie en el equipo.</div>'}
      <div class="fila"><a href="${esc(urlRequisitos(e))}" target="_blank" rel="noopener noreferrer">🛂 Requisitos de entrada (exteriores.gob.es) ↗</a></div>
    </div>
    <p class="nota">${soyGestor() ? 'Como gestor, puedes cambiar el estado de cualquiera.' : 'Puedes cambiar el estado de tu visado; el de los demás lo cambian ellos o un gestor.'}</p>
    <p class="nota">Aquí solo se guarda el estado del visado. Nunca apuntéis números de pasaporte ni datos personales.</p>`;
}

// ----- Aviso rojo en la ficha -------------------------------------------------------------------

/** Visados sin resolver que le importan a este navegador (gestor: todos; viajero: el suyo). */
function sinResolver(e) {
  const lista = viajeros(e).filter((p) => !visadoResuelto(valorVisado(e.id, p)));
  return soyGestor() ? lista : lista.filter((p) => p === sesion.miId);
}

export function htmlAviso(e) {
  if (!esEmpresa() || yaVivida(e)) return '';
  const dias = diasHastaInicio(e);
  if (dias > DIAS_AVISO) return '';
  const pendientes = sinResolver(e);
  if (!pendientes.length) return '';
  const cuando = dias === 0 ? 'El viaje es hoy o ya ha empezado' : `Faltan ${dias} ${dias === 1 ? 'día' : 'días'}`;
  const quien = soyGestor()
    ? `${pendientes.length === 1 ? 'Queda 1 visado' : `Quedan ${pendientes.length} visados`} sin resolver (${pendientes.map((p) => esc(nombre(p))).join(', ')})`
    : 'Tu visado está sin resolver';
  return `<div class="banner error">🛂 ${cuando}: ${quien}.
    <a href="#/e/${encodeURIComponent(e.id)}/visados" style="color:inherit;font-weight:600">Ver visados ›</a></div>`;
}

// ----- Panel «Visados del equipo» (gestores) ------------------------------------------------------

const viajesPorVenir = () =>
  nube.datos.escapadas.filter((e) => !yaVivida(e)).sort((a, b) => a.fechaInicio - b.fechaInicio);

export function pintarPanel() {
  let html = '<h1>🛂 Visados del equipo</h1>';
  if (!esEmpresa() || !soyGestor()) {
    return html + '<div class="tarjeta vacio-grande"><div class="emoji">🔒</div><h3>Solo para gestores</h3><p class="nota">Aquí ven los gestores del espacio los visados de todo el equipo.</p></div>';
  }
  if (!nube.escapadasCargadas) return html + '<div class="cargando">Conectando…</div>';
  const viajes = viajesPorVenir();
  if (!viajes.length) {
    return html + '<div class="tarjeta vacio-grande"><div class="emoji">🧭</div><h3>No hay viajes por venir</h3></div>';
  }
  for (const e of viajes) {
    const g = estadoDelViaje(e);
    const dias = diasHastaInicio(e);
    html += `
      <h2 style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">
        <a href="#/e/${encodeURIComponent(e.id)}/visados" style="color:${colorViaje(e)}">${esc(e.icono)} ${esc(e.titulo)} ›</a>
        <span style="text-transform:none">${g.emoji}</span>
      </h2>
      <p class="nota" style="margin-top:0">${esc(e.destino || '')}${e.destino ? ' · ' : ''}${esc(fechaMedia(e.fechaInicio))}${dias > 0 ? ` · faltan ${dias} ${dias === 1 ? 'día' : 'días'}` : ' · en curso'}</p>
      <div class="lista">${viajeros(e).map((p) => filaViajero(e, p)).join('') || '<div class="fila vacia">Sin viajeros.</div>'}</div>`;
  }
  html += '<p class="nota">Aquí solo se guarda el estado del visado. Nunca apuntéis números de pasaporte ni datos personales.</p>';
  return html;
}

/** Tarjeta de Próximas (en lugar de la hucha): cuántos visados quedan por resolver. */
export function htmlTarjeta() {
  if (!esEmpresa() || !soyGestor()) return '';
  const cuenta = { rojo: 0, naranja: 0, verde: 0 };
  for (const e of viajesPorVenir()) {
    for (const p of viajeros(e)) cuenta[estadoVisado(valorVisado(e.id, p)).semaforo]++;
  }
  const total = cuenta.rojo + cuenta.naranja + cuenta.verde;
  return `
    <div class="tarjeta" style="cursor:pointer" data-accion="abrir" data-href="#/visados">
      <div style="display:flex;justify-content:space-between;gap:8px">
        <b>🛂 Visados del equipo</b><b style="color:var(--acento)">›</b>
      </div>
      <div class="nota" style="margin:6px 0 0">${total
        ? `🔴 ${cuenta.rojo} · 🟠 ${cuenta.naranja} · 🟢 ${cuenta.verde}`
        : 'No hay viajes por venir.'}</div>
    </div>`;
}

// ----- Acciones -----------------------------------------------------------------------------------

export const acciones = {
  cambiarVisado(el) {
    const e = buscarEscapada(el.dataset.escapada);
    const persona = el.dataset.persona;
    if (!e || !persona || !puedeCambiar(persona)) return;
    const valor = ESTADOS_VISADO.some(([v]) => v === el.value) ? el.value : 'sinRevisar';
    guardarVisado(e.id, persona, valor);
  }
};
