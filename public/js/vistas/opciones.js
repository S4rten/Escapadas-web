// ============================================================================
// OPCIONES: comparador antes de reservar (como VistaOpciones.swift). Apuntáis
// 2-3 candidatos (hoteles, vuelos…) con precio y enlace, votáis y el elegido
// pasa a Reservas con su precio. Las actividades pasan al Plan.
// ============================================================================

import { nube, opcionesDe, guardar, cambiar, borrar, elegirOpcion, nombreDe } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, dinero, enlaceSeguro, leerNumero, recortado } from '../util.js';
import { TIPOS_OPCION, tipoOpcion, vaAReservas, nuevaOpcion, puntuacion } from '../modelos.js';
import { abrirFormulario, confirmar, borrarConDeshacer } from '../ui.js';
import { htmlVotos } from './comunes.js';
import { estaEnReservas, abrirReservaDesdeOpcion } from './reservas.js';
import { pasarAlPlan } from './plan.js';

function fila(o, masBarata) {
  const [, , , apartado] = tipoOpcion(o.tipo);
  const url = enlaceSeguro(o.enlace);
  const chips = [];
  if (o.elegida) chips.push('<span class="chip verde">✅ Elegida</span>');
  if (masBarata) {
    if (masBarata.id === o.id) chips.push('<span class="chip" style="background:color-mix(in srgb, var(--naranja) 18%, transparent);color:var(--naranja)">💰 La más barata</span>');
    else if (o.precio > 0) chips.push(`<span class="chip gris">+${esc(dinero(o.precio - masBarata.precio))}</span>`);
  }
  if (o.creadoPorId && o.creadoPorId !== sesion.miId) chips.push(`<span class="sub">de ${esc(nombreDe(o.creadoPorId, sesion.miId))}</span>`);

  let paso = '';
  if (vaAReservas(o.tipo)) {
    paso = estaEnReservas(o)
      ? `<div class="sub" style="color:var(--verde);font-weight:600">✅ Ya está en Reservas › ${esc(apartado)}</div>`
      : `<button class="mini" data-accion="opcionAReservas" data-id="${esc(o.id)}">🎟️ Añadir a Reservas › ${esc(apartado)}</button>`;
  } else if (o.tipo === 'actividad') {
    paso = `<button class="mini" data-accion="opcionAlPlan" data-id="${esc(o.id)}">📅 Al plan</button>`;
  }

  return `
    <div class="fila" style="align-items:flex-start">
      <div class="cuerpo">
        <div style="display:flex;justify-content:space-between;gap:8px">
          <div class="titulo pulsable" style="cursor:pointer;font-weight:600;${o.elegida ? 'color:var(--verde)' : ''}" data-accion="editarOpcion" data-id="${esc(o.id)}">${esc(o.titulo)}</div>
          ${o.precio > 0 ? `<b>${esc(dinero(o.precio))}</b>` : ''}
        </div>
        ${chips.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;align-items:center">${chips.join('')}</div>` : ''}
        ${o.notas ? `<div class="sub" style="margin-top:4px">${esc(o.notas)}</div>` : ''}
        <div style="display:flex;gap:4px;align-items:center;margin-top:6px;flex-wrap:wrap">
          ${htmlVotos('opciones', o)}
          <span style="flex:1"></span>
          ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="boton mini" style="padding:4px 10px;font-size:14px">Ver 🔗</a>` : ''}
          <button class="mini" data-accion="elegirOpcion" data-id="${esc(o.id)}">${o.elegida ? 'Quitar elegida' : 'Elegir'}</button>
        </div>
        ${paso ? `<div style="margin-top:6px">${paso}</div>` : ''}
      </div>
    </div>`;
}

export function pintar(e) {
  const todas = opcionesDe(e.id);
  let html = `
    <h2>Nueva opción</h2>
    <div class="lista">
      <div class="fila"><div class="en-linea" style="flex:1">
        <select id="op-tipo" data-conservar class="estrecho" title="Tipo">
          ${TIPOS_OPCION.map(([t, emoji, nombre]) => `<option value="${t}">${emoji} ${nombre}</option>`).join('')}
        </select>
        <input type="text" id="op-titulo" data-conservar placeholder="Nombre (ej: Hotel Roma Centro)" data-enter="anadirOpcion" data-escapada="${esc(e.id)}">
      </div></div>
      <div class="fila"><div class="en-linea" style="flex:1">
        <input type="text" inputmode="decimal" id="op-precio" data-conservar placeholder="Precio total en € (opcional)" data-enter="anadirOpcion" data-escapada="${esc(e.id)}">
        <input type="url" id="op-enlace" data-conservar placeholder="Enlace (Booking, Skyscanner…)" data-enter="anadirOpcion" data-escapada="${esc(e.id)}">
      </div></div>
      <div class="fila"><button class="enlace" data-accion="anadirOpcion" data-escapada="${esc(e.id)}">＋ Añadir opción</button></div>
    </div>`;
  if (!todas.length) {
    html += '<p class="nota">Apuntad aquí los candidatos antes de reservar, votad 👍/👎 y elegid uno. Los hoteles, vuelos, trenes y coches pasan a Reservas con su precio, y las actividades al Plan.</p>';
  }

  for (const [t, emoji, nombre] of TIPOS_OPCION) {
    const delTipo = todas.filter((o) => tipoOpcion(o.tipo)[0] === t);
    if (!delTipo.length) continue;
    const ordenadas = [...delTipo].sort((a, b) => {
      if (a.elegida !== b.elegida) return a.elegida ? -1 : 1;
      const pa = puntuacion(a.votos), pb = puntuacion(b.votos);
      if (pa !== pb) return pb - pa;
      if (a.precio !== b.precio) {
        if (!a.precio) return 1;
        if (!b.precio) return -1;
        return a.precio - b.precio;
      }
      return a.creadoEn - b.creadoEn;
    });
    const conPrecio = delTipo.filter((o) => o.precio > 0);
    const masBarata = conPrecio.length > 1 ? conPrecio.reduce((a, b) => (b.precio < a.precio ? b : a)) : null;
    html += `<h2>${emoji} ${esc(nombre)} · ${delTipo.length}</h2>
      <div class="lista">${ordenadas.map((o) => fila(o, masBarata)).join('')}</div>`;
  }
  return html;
}

// ----- Formulario y acciones ------------------------------------------------------------

function abrirOpcion(o) {
  abrirFormulario({
    titulo: 'Editar opción',
    campos: [
      { id: 'tipo', etiqueta: 'Tipo', tipo: 'select', valor: tipoOpcion(o.tipo)[0], opciones: TIPOS_OPCION.map(([t, e, n]) => [t, `${e} ${n}`]) },
      { id: 'titulo', etiqueta: 'Nombre', tipo: 'texto', valor: o.titulo },
      { id: 'precio', etiqueta: 'Precio total en €', tipo: 'numero', valor: o.precio },
      { id: 'enlace', etiqueta: 'Enlace', tipo: 'url', valor: o.enlace },
      { id: 'notas', etiqueta: 'Notas', tipo: 'area', valor: o.notas, placeholder: 'Ej: desayuno incluido, cancelación gratis…' }
    ],
    alGuardar(v) {
      if (!v.titulo) return 'Escribe el nombre.';
      // Solo estos campos: así no se tocan los votos.
      cambiar('opciones', o.id, { titulo: v.titulo, tipo: v.tipo, precio: Math.max(0, v.precio || 0), enlace: v.enlace, notas: v.notas });
    },
    alBorrar() {
      if (!confirmar(`¿Borrar la opción «${o.titulo}»?`)) return false;
      borrarConDeshacer('opciones', o.id, 'Opción borrada');
    },
    textoBorrar: 'Borrar opción'
  });
}

const opcion = (id) => nube.datos.opciones.find((x) => x.id === id);

export const acciones = {
  anadirOpcion(el) {
    const titulo = recortado(document.getElementById('op-titulo')?.value);
    if (!titulo) return document.getElementById('op-titulo')?.focus();
    const o = nuevaOpcion(el.dataset.escapada, sesion.miId);
    o.tipo = document.getElementById('op-tipo')?.value || 'alojamiento';
    o.titulo = titulo;
    o.precio = Math.max(0, leerNumero(document.getElementById('op-precio')?.value));
    o.enlace = recortado(document.getElementById('op-enlace')?.value);
    guardar('opciones', o);
    for (const id of ['op-titulo', 'op-precio', 'op-enlace']) {
      const campo = document.getElementById(id);
      if (campo) campo.value = '';
    }
  },
  editarOpcion(el) { const o = opcion(el.dataset.id); if (o) abrirOpcion(o); },
  elegirOpcion(el) { const o = opcion(el.dataset.id); if (o) elegirOpcion(o, !o.elegida); },
  opcionAReservas(el) {
    const o = opcion(el.dataset.id);
    if (!o) return;
    elegirOpcion(o, true);
    abrirReservaDesdeOpcion(o);
  },
  opcionAlPlan(el) {
    const o = opcion(el.dataset.id);
    const e = o && nube.datos.escapadas.find((x) => x.id === o.escapadaId);
    if (e) pasarAlPlan(e, { texto: o.titulo, enlace: o.enlace });
  }
};
