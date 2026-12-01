// ============================================================================
// DETALLE DE UNA ESCAPADA: cabecera, pestañas y Recuerdo
// (como VistaDetalle.swift). Cada pestaña está en su propio archivo.
// ============================================================================

import { nube, escapada as buscarEscapada, borrarEscapada, cambiar } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, fechaLarga } from '../util.js';
import {
  yaVivida, sorpresaOculta, diasHastaInicio, totalDias, diaDelViaje, fechaRevelacion, VALORACIONES, mediaValoracion
} from '../modelos.js';
import { abrirFormulario, confirmar } from '../ui.js';
import { abrirFormularioEscapada, textoFechas } from './comunes.js';
import * as plan from './plan.js';
import * as reservas from './reservas.js';
import * as lista from './lista.js';
import * as gastos from './gastos.js';
import * as opciones from './opciones.js';
import * as retos from './retos.js';
import * as revision from './revision.js';
import * as yAhoraQue from './yAhoraQue.js';
import * as necesito from './necesito.js';
import * as paradas from './paradas.js';
import { vaisEnCoche } from '../zonasTrafico.js';

// Herramientas del viaje (4ª tanda): pantallas propias dentro de la escapada, sin pestañas.
const HERRAMIENTAS = {
  revision: ['🩺', 'Revisión del viaje', (e) => revision.pintar(e)],
  yahoraque: ['🎲', '¿Y ahora qué?', (e) => yAhoraQue.pintar(e)],
  necesito: ['🆘', 'Necesito…', (e, extra) => necesito.pintar(e, extra)],
  paradas: ['🚗', 'Paradas por el camino', (e) => paradas.pintar(e)]
};

const PESTANAS = [
  ['plan', '📅 Plan'],
  ['reservas', '🎟️ Reservas'],
  ['opciones', '⚖️ Opciones'],
  ['lista', '✅ Lista'],
  ['gastos', '💶 Gastos'],
  ['retos', '📸 Retos'],
  ['recuerdo', '💖 Recuerdo']
];

/** Botones de las herramientas (como el menú ⋯ del iPhone). */
function herramientas(e) {
  const ruta = (h) => `#/e/${encodeURIComponent(e.id)}/${h}`;
  const boton = (h, extra = '') => `<a class="boton mini" href="${ruta(h)}${extra}">${HERRAMIENTAS[h][0]} ${HERRAMIENTAS[h][1]}</a>`;
  let html = boton('revision');
  if (!yaVivida(e)) {
    html += boton('yahoraque') + boton('necesito', '/bano');
    if (vaisEnCoche(e)) html += boton('paradas');
  }
  return html;
}

function cabecera(e, oculto) {
  let estado;
  const dia = diaDelViaje(e, new Date());
  if (yaVivida(e)) estado = '<span class="chip gris">Ya vivida</span>';
  else if (dia) estado = `<span class="chip verde">Día ${dia} de ${totalDias(e)}</span>`;
  else {
    const d = diasHastaInicio(e);
    estado = `<span class="chip">Faltan ${d} ${d === 1 ? 'día' : 'días'}</span>`;
  }
  return `
    <div class="tarjeta">
      <div class="cabecera">
        <div class="emoji">${oculto ? '🎁' : esc(e.icono)}</div>
        <div style="flex:1;min-width:0">
          <h1 style="margin:0;font-size:24px">${oculto ? 'Plan sorpresa' : esc(e.titulo)}</h1>
          <div class="sub">${oculto ? 'Destino secreto' : esc(e.destino || '')}</div>
          <div class="sub">${esc(textoFechas(e))} · ${totalDias(e)} ${totalDias(e) === 1 ? 'día' : 'días'}</div>
          <div style="margin-top:6px">${estado}${e.esSorpresa && !oculto ? ' <span class="chip gris">🎁 Sorpresa</span>' : ''}</div>
        </div>
      </div>
      ${oculto ? '' : `<div class="acciones" style="margin-bottom:0">
        <button class="mini" data-accion="editarEscapada" data-id="${esc(e.id)}">✏️ Editar</button>
        ${herramientas(e)}
        <button class="mini peligro" data-accion="borrarEscapada" data-id="${esc(e.id)}">🗑️ Eliminar</button>
      </div>`}
    </div>`;
}

export function pintar(id, pestana, extra) {
  const e = buscarEscapada(id);
  if (!e) {
    if (!nube.escapadasCargadas) return '<div class="cargando">Cargando…</div>';
    return '<div class="tarjeta" style="text-align:center;margin-top:24px"><h3>Esta escapada ya no existe</h3><p><a href="#/">Volver a Próximas</a></p></div>';
  }
  const oculto = sorpresaOculta(e, sesion.miId);

  // Herramientas (revisión, ¿y ahora qué?, necesito, paradas): pantalla propia.
  if (HERRAMIENTAS[pestana] && !oculto) {
    const [icono, titulo, pintarHerramienta] = HERRAMIENTAS[pestana];
    return `<p style="margin:0 0 8px"><a href="#/e/${encodeURIComponent(e.id)}/plan">‹ ${esc(e.titulo)}</a></p>
      <h1 style="margin:0 0 4px">${icono} ${esc(titulo)}</h1>
      <div class="nota" style="margin:0 0 12px">${esc(e.destino || '')} · ${esc(textoFechas(e))}</div>
      ${pintarHerramienta(e, extra)}`;
  }

  let html = '<p style="margin:0 0 8px"><a href="#/">‹ Escapadas</a></p>';
  if (nube.estado === 'error' && nube.mensajeError) html += `<div class="banner error">${esc(nube.mensajeError)}</div>`;
  html += cabecera(e, oculto);
  // Aviso rojo si la revisión encuentra algo importante (cerca del viaje o durante).
  if (!oculto) html += revision.htmlAviso(e);

  if (oculto) {
    // Sorpresa: solo se ve la lista de cosas (sin ideas, igual que en el iPhone).
    html += `<h2>Sorpresa protegida</h2>
      <div class="tarjeta"><p class="nota" style="margin:0">🙈 El destino, el itinerario y las reservas se mantienen ocultos hasta el ${esc(fechaLarga(fechaRevelacion(e)))}. ¡Que no se te escape nada!</p></div>`;
    return html + lista.pintar(e, false);
  }

  const visibles = PESTANAS.filter(([p]) => p !== 'recuerdo' || yaVivida(e));
  const activa = visibles.some(([p]) => p === pestana) ? pestana : 'plan';
  html += `<div class="pestanas">${visibles.map(([p, t]) =>
    `<a href="#/e/${encodeURIComponent(e.id)}/${p}" class="${p === activa ? 'activa' : ''}">${t}</a>`).join('')}</div>`;

  switch (activa) {
    case 'reservas': return html + reservas.pintar(e);
    case 'opciones': return html + opciones.pintar(e);
    case 'retos': return html + retos.pintar(e);
    case 'lista': return html + lista.pintar(e, true);
    case 'gastos': return html + gastos.pintar(e);
    case 'recuerdo': return html + pintarRecuerdo(e);
    default: return html + plan.pintar(e);
  }
}

// ----- Recuerdo (solo escapadas ya vividas) -----------------------------------------------

function estrellas(n) {
  return n > 0 ? '★'.repeat(n) + '☆'.repeat(5 - n) : 'Sin valorar';
}

function pintarRecuerdo(e) {
  const v = e.valoracion || {};
  const media = mediaValoracion(v);
  return `
    <h2>Valoración ${media ? `· ⭐️ ${media.toFixed(1).replace('.', ',')}` : ''}</h2>
    <div class="lista">
      ${VALORACIONES.map(([k, t]) => `<div class="fila"><div class="cuerpo">${esc(t)}</div><div class="derecha" style="color:var(--naranja)">${estrellas(v[k] || 0)}</div></div>`).join('')}
    </div>
    <h2>Momento favorito</h2>
    <div class="tarjeta">${e.momentoFavorito ? esc(e.momentoFavorito) : '<span class="nota">Aún sin escribir</span>'}</div>
    <h2>Recuerdo</h2>
    <div class="tarjeta" style="white-space:pre-wrap">${e.recuerdo ? esc(e.recuerdo) : '<span class="nota">Aún sin escribir</span>'}</div>
    <button class="principal ancho" data-accion="editarRecuerdo" data-id="${esc(e.id)}">✏️ Editar recuerdo y valoración</button>`;
}

export const acciones = {
  ...plan.acciones,
  ...reservas.acciones,
  ...lista.acciones,
  ...gastos.acciones,
  ...opciones.acciones,
  ...retos.acciones,
  ...revision.acciones,
  ...yAhoraQue.acciones,
  ...necesito.acciones,
  ...paradas.acciones,

  editarEscapada(el) {
    const e = buscarEscapada(el.dataset.id);
    if (e) abrirFormularioEscapada(e);
  },

  async borrarEscapada(el) {
    const e = buscarEscapada(el.dataset.id);
    if (!e) return;
    if (!confirmar(`¿Eliminar «${e.titulo}»?\n\nSe borrará para los dos, con sus planes, reservas, gastos, fotos y listas. No se puede deshacer.`)) return;
    location.hash = '#/';
    await borrarEscapada(e);
  },

  editarRecuerdo(el) {
    const e = buscarEscapada(el.dataset.id);
    if (!e) return;
    const v = e.valoracion || {};
    const notas = [['0', 'Sin valorar'], ['1', '★'], ['2', '★★'], ['3', '★★★'], ['4', '★★★★'], ['5', '★★★★★']];
    abrirFormulario({
      titulo: 'Recuerdo',
      campos: [
        ...VALORACIONES.map(([k, t]) => ({ id: k, etiqueta: t, tipo: 'select', valor: String(v[k] || 0), opciones: notas })),
        { id: 'momentoFavorito', etiqueta: 'Momento favorito', tipo: 'texto', valor: e.momentoFavorito },
        { id: 'recuerdo', etiqueta: 'Recuerdo', tipo: 'area', valor: e.recuerdo }
      ],
      alGuardar(x) {
        const valoracion = {};
        for (const [k] of VALORACIONES) valoracion[k] = Number(x[k] || 0);
        cambiar('escapadas', e.id, { valoracion, momentoFavorito: x.momentoFavorito, recuerdo: x.recuerdo });
      }
    });
  }
};
