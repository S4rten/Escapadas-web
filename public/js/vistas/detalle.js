// ============================================================================
// DETALLE DE UNA ESCAPADA («revista»): portada con la foto del destino a toda la
// anchura, el índice del viaje fijo arriba (Plan, Reservas, Opciones…) y cada
// sección debajo. Cada pestaña está en su propio archivo (como VistaDetalle.swift).
// ============================================================================

import { nube, escapada as buscarEscapada, borrarEscapada, cambiar, esEmpresa, soyGestor } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, fechaLarga } from '../util.js';
import {
  yaVivida, sorpresaOculta, totalDias, fechaRevelacion, VALORACIONES, mediaValoracion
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
import * as revistaViaje from './revistaViaje.js';
import * as visados from './visados.js';
import * as itinerario from './itinerario.js';
import { vaisEnCoche } from '../zonasTrafico.js';
import { htmlFoto, htmlCredito, archivoFoto, colorViaje, estadoViaje, htmlEstrellas } from './revista.js';

// Herramientas del viaje (4ª tanda): pantallas propias dentro de la escapada, sin pestañas.
const HERRAMIENTAS = {
  revision: ['🩺', 'Revisión del viaje', (e) => revision.pintar(e)],
  yahoraque: ['🎲', '¿Y ahora qué?', (e) => yAhoraQue.pintar(e)],
  necesito: ['🆘', 'Necesito…', (e, extra) => necesito.pintar(e, extra)],
  paradas: ['🚗', 'Paradas por el camino', (e) => paradas.pintar(e)],
  // La revista del viaje (como en el iPhone): portada para descargar o guardar en PDF.
  revista: ['📰', 'La revista del viaje', (e) => revistaViaje.pintar(e)],
  // Espacios de empresa: el estado del visado de cada viajero.
  visados: ['🛂', 'Visados', (e) => visados.pintar(e)],
  // Espacios de empresa: el itinerario de cada viajero (PDF, texto o copiar).
  itinerario: ['🧳', 'Itinerario del viajero (PDF)', (e) => itinerario.pintar(e)]
};

/** Herramientas que solo tiene un espacio de empresa. */
const SOLO_EMPRESA = ['visados', 'itinerario'];

/** En empresa no hay lo lúdico (¿Y ahora qué?, revista, Retos, Recuerdo); sí Visados. */
const LUDICAS = ['yahoraque', 'revista', 'retos', 'recuerdo'];

/** Nombres de las pestañas en un espacio de empresa. */
const NOMBRES_EMPRESA = { plan: 'Agenda', lista: 'Checklist' };

const PESTANAS = [
  ['plan', 'Plan'],
  ['reservas', 'Reservas'],
  ['opciones', 'Opciones'],
  ['lista', 'Lista'],
  ['gastos', 'Gastos'],
  ['retos', 'Retos'],
  ['recuerdo', 'Recuerdo']
];

/** Botones de las herramientas (como el menú ⋯ del iPhone). */
function herramientas(e) {
  const ruta = (h) => `#/e/${encodeURIComponent(e.id)}/${h}`;
  const boton = (h, extra = '') => `<a class="pildora" href="${ruta(h)}${extra}">${HERRAMIENTAS[h][0]} ${HERRAMIENTAS[h][1]}</a>`;
  const empresa = esEmpresa();
  let html = boton('revision');
  if (!yaVivida(e)) {
    html += (empresa ? boton('visados') : boton('yahoraque')) + boton('necesito', '/bano');
    if (vaisEnCoche(e)) html += boton('paradas');
  } else if (empresa) {
    html += boton('visados');
  }
  // Empresa: el itinerario del viajero (en lugar de la revista).
  html += empresa ? boton('itinerario') : boton('revista');
  return html;
}

/** Portada: la foto del destino a toda la anchura, el título y los botones. */
function portada(e, oculto) {
  const estado = estadoViaje(e);
  const dias = totalDias(e);
  const conFoto = !oculto && archivoFoto(e);
  let antetitulo = oculto ? 'Sorpresa' : estado.texto;
  if (!oculto && yaVivida(e) && mediaValoracion(e.valoracion)) antetitulo += ` · ⭐️ ${mediaValoracion(e.valoracion).toFixed(1).replace('.', ',')}`;
  if (e.esSorpresa && !oculto) antetitulo += ' · 🎁 Sorpresa';
  return `
    <section class="portada ${conFoto ? '' : 'sin-foto'}" style="--color:${colorViaje(e)}">
      ${conFoto ? htmlFoto(e, 'portada') : `<div class="marca-agua">${oculto ? '🎁' : esc(e.icono)}</div>`}
      <div class="arriba"><a class="pildora" href="#/">‹ Escapadas</a></div>
      <div class="dentro">
        <div>
          <div class="kicker">${esc(antetitulo)}</div>
          <h1 class="titular">${oculto ? 'Plan sorpresa' : `${esc(e.titulo)}`}</h1>
          <div class="entradilla">${oculto ? 'Destino secreto' : esc(e.destino || '')}${(oculto || e.destino) ? ' · ' : ''}${esc(textoFechas(e))} · ${dias} ${dias === 1 ? 'día' : 'días'}</div>
          ${oculto ? '' : `<div class="pildoras">
            <button class="pildora principal" data-accion="editarEscapada" data-id="${esc(e.id)}">✏️ Editar</button>
            ${herramientas(e)}
            ${soyGestor() ? `<button class="pildora peligro" data-accion="borrarEscapada" data-id="${esc(e.id)}">🗑️ Eliminar</button>` : ''}
          </div>`}
        </div>
      </div>
      ${conFoto ? htmlCredito(e) : ''}
    </section>`;
}

export function pintar(id, pestana, extra) {
  const e = buscarEscapada(id);
  if (!e) {
    if (!nube.escapadasCargadas) return '<div class="cargando">Cargando…</div>';
    return '<div class="tarjeta vacio-grande lectura"><div class="emoji">🧭</div><h3>Esta escapada ya no existe</h3><p><a href="#/">Volver a las escapadas</a></p></div>';
  }
  const oculto = sorpresaOculta(e, sesion.miId);

  // Herramientas (revisión, ¿y ahora qué?, necesito, paradas): pantalla propia.
  const empresa = esEmpresa();
  if (HERRAMIENTAS[pestana] && !oculto && (empresa ? !LUDICAS.includes(pestana) : !SOLO_EMPRESA.includes(pestana))) {
    const [icono, titulo, pintarHerramienta] = HERRAMIENTAS[pestana];
    return `<div class="lectura">
        <p style="margin:0 0 8px"><a href="#/e/${encodeURIComponent(e.id)}/plan">‹ ${esc(e.titulo)}</a></p>
        <div class="cabeza-herramienta">
          <div class="kicker" style="color:${colorViaje(e)}">${esc(e.icono)} ${esc(e.titulo)} · ${esc(textoFechas(e))}</div>
          <h1>${icono} ${esc(titulo)}</h1>
        </div>
        ${pintarHerramienta(e, extra)}
      </div>`;
  }

  let html = portada(e, oculto);

  if (oculto) {
    // Sorpresa: solo se ve la lista de cosas (sin ideas, igual que en el iPhone).
    return html + `<div class="lectura" style="margin-top:28px">
        <div class="tarjeta"><p style="margin:0">🙈 El destino, el itinerario y las reservas se mantienen ocultos hasta el ${esc(fechaLarga(fechaRevelacion(e)))}. ¡Que no se te escape nada!</p></div>
        ${lista.pintar(e, false)}
      </div>`;
  }

  const visibles = PESTANAS.filter(([p]) => (p !== 'recuerdo' || yaVivida(e)) && !(empresa && LUDICAS.includes(p)));
  const activa = visibles.some(([p]) => p === pestana) ? pestana : 'plan';
  // En empresa, «Plan» se lee «Agenda» y «Lista», «Checklist» (solo el texto; las rutas, iguales).
  const textoPestana = (p, t) => (empresa ? NOMBRES_EMPRESA[p] || t : t);
  html += `<nav class="indice"><div class="dentro">${visibles.map(([p, t]) =>
    `<a href="#/e/${encodeURIComponent(e.id)}/${p}" class="${p === activa ? 'activa' : ''}">${textoPestana(p, t)}</a>`).join('')}</div></nav>`;

  if (nube.estado === 'error' && nube.mensajeError) html += `<div class="banner error">${esc(nube.mensajeError)}</div>`;
  // Aviso rojo si la revisión encuentra algo importante (cerca del viaje o durante).
  html += `<div class="lectura">${revision.htmlAviso(e)}${visados.htmlAviso(e)}</div>`;

  switch (activa) {
    case 'reservas': return html + `<div class="lectura">${reservas.pintar(e)}</div>`;
    case 'opciones': return html + `<div class="lectura">${opciones.pintar(e)}</div>`;
    case 'retos': return html + `<div class="lectura">${retos.pintar(e)}</div>`;
    case 'lista': return html + `<div class="lectura">${lista.pintar(e, true)}</div>`;
    case 'gastos': return html + `<div class="lectura">${gastos.pintar(e)}</div>`;
    case 'recuerdo': return html + `<div class="lectura">${pintarRecuerdo(e)}</div>`;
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
    <div class="kicker" style="margin-top:8px">Así fue</div>
    ${e.momentoFavorito
      ? `<blockquote class="cita-grande">«${esc(e.momentoFavorito)}»</blockquote>`
      : '<p class="nota">Aún no habéis escrito vuestro momento favorito.</p>'}
    <h2>Valoración ${media ? `· ⭐️ ${media.toFixed(1).replace('.', ',')}` : ''}</h2>
    ${htmlEstrellas(e)}
    <div class="lista" style="margin-top:10px">
      ${VALORACIONES.map(([k, t]) => `<div class="fila"><div class="cuerpo">${esc(t)}</div><div class="derecha" style="color:var(--naranja)">${estrellas(v[k] || 0)}</div></div>`).join('')}
    </div>
    <h2>Recuerdo</h2>
    <div class="tarjeta texto-guia" style="font-family:var(--serif);font-size:18px">${e.recuerdo ? esc(e.recuerdo) : '<span class="nota">Aún sin escribir</span>'}</div>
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
  ...revistaViaje.acciones,
  ...visados.acciones,
  ...itinerario.acciones,

  editarEscapada(el) {
    const e = buscarEscapada(el.dataset.id);
    if (e) abrirFormularioEscapada(e);
  },

  async borrarEscapada(el) {
    const e = buscarEscapada(el.dataset.id);
    if (!e || !soyGestor()) return;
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
