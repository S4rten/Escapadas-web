// ============================================================================
// DESEOS (wishlist): sitios y experiencias que queréis hacer algún día
// (como VistaDeseos.swift).
//  · Cada uno marca sus ganas (👍 / 👎) y se ordena por lo que más os apetece.
//  · «Sorpréndeme»: sortea un deseo (los que más os gustan tienen más papeletas).
//  · Se convierte en escapada y se detecta si ya está planeado o vivido.
// El iPhone localiza cada lugar en el mapa la próxima vez que abre Deseos.
// ============================================================================

import { nube, guardar, cambiar, borrar } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, recortado, fechaMedia } from '../util.js';
import {
  CATEGORIAS_DESEO, categoriaDeseo, nuevoDeseo, puntuacion, textoUbicacionDeseo,
  sorpresaOculta, yaVivida, distanciaKm, normalizarTexto
} from '../modelos.js';
import { abrirFormulario, confirmar, aviso, borrarConDeshacer } from '../ui.js';
import { abrirFormularioEscapada, htmlVotos } from './comunes.js';

const estado = {
  filtro: '',            // '' = todos
  orden: 'ganas',        // ganas | recientes
  elegido: null,         // id del deseo que ha tocado en el sorteo
  sorteando: false,
  verCumplidos: false
};
const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));
const deseo = (id) => nube.datos.deseos.find((d) => d.id === id);

/** Escapada que encaja con el deseo (país, menos de 40 km o el nombre). Nunca destapa sorpresas. */
function escapadaRelacionada(d) {
  const candidatas = nube.datos.escapadas
    .filter((e) => !sorpresaOculta(e, sesion.miId))
    .sort((a, b) => b.fechaInicio - a.fechaInicio);
  if (d.esPais && d.paisCodigo) {
    return candidatas.find((e) => (e.paisCodigo || '').toUpperCase() === d.paisCodigo.toUpperCase());
  }
  if (d.latitud != null && d.longitud != null) {
    const cercana = candidatas.find((e) => e.latitud != null && e.longitud != null
      && distanciaKm(d.latitud, d.longitud, e.latitud, e.longitud) < 40);
    if (cercana) return cercana;
  }
  const clave = normalizarTexto(textoUbicacionDeseo(d));
  if (clave.length < 3) return null;
  return candidatas.find((e) => {
    const destino = normalizarTexto(e.destino);
    return destino && (destino.includes(clave) || clave.includes(destino));
  });
}

function pendientes() {
  const lista = nube.datos.deseos.filter((d) => !d.cumplido && (!estado.filtro || d.categoria === estado.filtro));
  if (estado.orden === 'recientes') return lista.sort((a, b) => b.creadoEn - a.creadoEn);
  return lista.sort((a, b) => {
    const pa = puntuacion(a.votos), pb = puntuacion(b.votos);
    return pa !== pb ? pb - pa : b.creadoEn - a.creadoEn;
  });
}

function fila(d) {
  const [, emoji] = categoriaDeseo(d.categoria);
  const e = escapadaRelacionada(d);
  let relacion = '';
  if (e) {
    relacion = yaVivida(e)
      ? `<button class="mini" style="margin-top:6px;color:var(--verde)" data-accion="cumplirDeseo" data-id="${esc(d.id)}">✅ Ya lo vivisteis en «${esc(e.titulo)}». ¿Marcar cumplido?</button>`
      : `<div style="margin-top:4px"><span class="chip" style="background:color-mix(in srgb, var(--azul) 14%, transparent);color:var(--azul)">📅 Planeado: ${esc(e.titulo)}</span></div>`;
  }
  return `
    <div class="fila" style="align-items:flex-start">
      <div class="icono" style="font-size:26px">${emoji}</div>
      <div class="cuerpo">
        <div class="titulo pulsable" style="cursor:pointer;font-weight:600" data-accion="editarDeseo" data-id="${esc(d.id)}">${esc(d.titulo)}</div>
        ${d.lugar ? `<div class="sub">📍 ${esc(d.lugar)}</div>` : ''}
        ${d.notas ? `<div class="sub">${esc(d.notas)}</div>` : ''}
        ${relacion}
        <div style="display:flex;gap:4px;align-items:center;margin-top:6px;flex-wrap:wrap">
          ${htmlVotos('deseos', d)}
          <span style="flex:1"></span>
          <button class="mini" data-accion="convertirDeseo" data-id="${esc(d.id)}" title="Convertir en escapada">✈️ Planear</button>
          <button class="mini" data-accion="cumplirDeseo" data-id="${esc(d.id)}" title="Marcar como cumplido">✅</button>
        </div>
      </div>
    </div>`;
}

function htmlSorteo() {
  const d = estado.elegido && deseo(estado.elegido);
  if (!d) return '';
  const [, emoji] = categoriaDeseo(d.categoria);
  return `
    <h2>${estado.sorteando ? '🎲 Sorteando…' : '🎲 ¡Os toca!'}</h2>
    <div class="tarjeta" style="text-align:center;${estado.sorteando ? 'opacity:.75' : ''}">
      <div style="font-size:54px">${emoji}</div>
      <h3 style="font-size:20px">${esc(d.titulo)}</h3>
      ${d.lugar ? `<p class="nota">📍 ${esc(d.lugar)}</p>` : ''}
      ${estado.sorteando ? '' : `
        <div class="acciones" style="justify-content:center">
          <button class="principal" data-accion="convertirDeseo" data-id="${esc(d.id)}">📅 Planear escapada</button>
          <button data-accion="sortearDeseo">🔄 Otra</button>
          <button class="enlace" data-accion="cerrarSorteo">Cerrar</button>
        </div>`}
    </div>`;
}

export function pintar() {
  const todos = nube.datos.deseos;
  const hechos = todos.filter((d) => d.cumplido).length;
  const losDos = nube.miembros.length >= 2
    ? todos.filter((d) => !d.cumplido && nube.miembros.every((m) => (d.votos || {})[m.id] === 1)).length : 0;
  const lista = pendientes();
  const cumplidos = todos.filter((d) => d.cumplido && (!estado.filtro || d.categoria === estado.filtro))
    .sort((a, b) => (b.cumplidoEn || b.creadoEn) - (a.cumplidoEn || a.creadoEn));

  let html = `<div style="display:flex;align-items:center;justify-content:space-between">
      <h1>Deseos</h1><button class="principal" data-accion="nuevoDeseo">＋ Nuevo</button>
    </div>
    <div class="tarjeta">
      <div><span class="cifra">${hechos}</span> <span class="nota">de ${todos.length} deseos cumplidos</span></div>
      <div class="barra-progreso"><div style="width:${todos.length ? (hechos / todos.length) * 100 : 0}%"></div></div>
      ${losDos ? `<p style="margin:6px 0 0;color:#ff2d55;font-weight:600;font-size:14px">❤️ ${losDos} ${losDos === 1 ? 'deseo os apetece' : 'deseos os apetecen'} a los dos</p>` : ''}
      <button class="principal ancho" style="margin-top:12px" data-accion="sortearDeseo" ${estado.sorteando || !todos.some((d) => !d.cumplido) ? 'disabled' : ''}>
        🎲 ${estado.sorteando ? 'Sorteando…' : 'Sorpréndeme: ¿qué hacemos ahora?'}
      </button>
    </div>`;

  html += htmlSorteo();

  html += `<h2>Añadir a la wishlist</h2>
    <div class="lista"><div class="fila"><div class="en-linea" style="flex:1">
      <select id="de-categoria" data-conservar class="estrecho" title="Tipo">
        ${CATEGORIAS_DESEO.map(([c, e, n]) => `<option value="${c}">${e} ${n}</option>`).join('')}
      </select>
      <input type="text" id="de-titulo" data-conservar placeholder="Nuevo deseo (ej: ver auroras boreales)" data-enter="anadirDeseo">
      <button class="mini" data-accion="anadirDeseo">Añadir</button>
    </div></div></div>
    <p class="nota">Con «＋ Nuevo» puedes añadir también el lugar y notas.</p>`;

  // Filtros por tipo
  const chips = [`<button class="mini ${!estado.filtro ? 'principal' : ''}" data-accion="filtrarDeseos" data-filtro="">Todos</button>`];
  for (const [c, e, n] of CATEGORIAS_DESEO) {
    const cuantos = todos.filter((d) => d.categoria === c && !d.cumplido).length;
    if (cuantos > 0 || estado.filtro === c) {
      chips.push(`<button class="mini ${estado.filtro === c ? 'principal' : ''}" data-accion="filtrarDeseos" data-filtro="${c}">${e} ${n} · ${cuantos}</button>`);
    }
  }
  html += `<div class="acciones">${chips.join('')}</div>`;

  html += `<h2 style="display:flex;justify-content:space-between;align-items:center">
      <span>Pendientes (${lista.length})</span>
      <select id="de-orden" data-cambio="ordenDeseos" class="estrecho" style="width:auto;padding:4px 8px;font-size:13px">
        <option value="ganas" ${estado.orden === 'ganas' ? 'selected' : ''}>Más ganas</option>
        <option value="recientes" ${estado.orden === 'recientes' ? 'selected' : ''}>Recientes</option>
      </select>
    </h2>
    <div class="lista">${lista.length ? lista.map(fila).join('')
      : `<div class="fila vacia">${todos.length ? 'No hay deseos pendientes con este filtro.' : 'Aún no hay deseos. Apuntad ese sitio del que siempre habláis 😉'}</div>`}</div>`;

  if (cumplidos.length) {
    html += `<details ${estado.verCumplidos ? 'open' : ''} style="margin-top:16px">
      <summary data-accion="verCumplidos" style="cursor:pointer;color:var(--verde);font-weight:600;margin:8px 4px">✅ Cumplidos (${cumplidos.length})</summary>
      <div class="lista">${cumplidos.map((d) => `
        <div class="fila">
          <div class="icono">${categoriaDeseo(d.categoria)[1]}</div>
          <div class="cuerpo">
            <div class="titulo" style="text-decoration:line-through">${esc(d.titulo)}</div>
            ${d.cumplidoEn ? `<div class="sub">Cumplido el ${esc(fechaMedia(d.cumplidoEn))}</div>` : ''}
          </div>
          <button class="mini" data-accion="deseoPendiente" data-id="${esc(d.id)}">↩️ Pendiente</button>
          <button class="mini peligro" data-accion="borrarDeseo" data-id="${esc(d.id)}" title="Borrar">✕</button>
        </div>`).join('')}</div>
    </details>`;
  }
  return html;
}

// ----- Sorteo con «ruleta»: más ganas = más papeletas ------------------------------------

function sorteoPonderado(lista) {
  // 👎👎 = 1 papeleta · sin votos = 3 · 👍👍 = 5
  const pesos = lista.map((d) => Math.max(1, 3 + puntuacion(d.votos)));
  let tirada = Math.floor(Math.random() * pesos.reduce((a, b) => a + b, 0));
  for (let i = 0; i < lista.length; i++) {
    if (tirada < pesos[i]) return lista[i];
    tirada -= pesos[i];
  }
  return lista[lista.length - 1];
}

async function sortear() {
  const candidatos = nube.datos.deseos.filter((d) => !d.cumplido && (!estado.filtro || d.categoria === estado.filtro));
  const todos = candidatos.length ? candidatos : nube.datos.deseos.filter((d) => !d.cumplido);
  if (!todos.length || estado.sorteando) return;
  estado.sorteando = true;
  for (let paso = 0; paso < 14; paso++) {
    estado.elegido = todos[Math.floor(Math.random() * todos.length)].id;
    repintar();
    await new Promise((r) => setTimeout(r, 50 + paso * 18));
  }
  estado.elegido = sorteoPonderado(todos).id;
  estado.sorteando = false;
  repintar();
}

// ----- Formulario y acciones -----------------------------------------------------------------

function abrirDeseo(existente) {
  const d = existente || nuevoDeseo(sesion.miId, '');
  abrirFormulario({
    titulo: existente ? 'Editar deseo' : 'Nuevo deseo',
    campos: [
      { id: 'categoria', etiqueta: 'Tipo', tipo: 'select', valor: d.categoria, opciones: CATEGORIAS_DESEO.map(([c, e, n]) => [c, `${e} ${n}`]) },
      { id: 'titulo', etiqueta: '¿Qué queréis hacer?', tipo: 'texto', valor: d.titulo, placeholder: 'Ej: Dormir en un iglú' },
      {
        id: 'lugar', etiqueta: 'Lugar (opcional)', tipo: 'texto', valor: d.lugar, placeholder: 'Ej: Laponia',
        ayuda: 'Con el lugar, al convertirlo en escapada ya sale como destino y se detecta cuando lo tengáis planeado.'
      },
      { id: 'notas', etiqueta: 'Notas', tipo: 'area', valor: d.notas, placeholder: 'Mejor época, precio aproximado, enlaces…' }
    ],
    alGuardar(v) {
      if (!v.titulo) return 'Escribe el deseo.';
      if (existente) {
        // Solo estos campos: así no se pisan los votos del otro.
        cambiar('deseos', d.id, { titulo: v.titulo, lugar: v.lugar, notas: v.notas, categoria: v.categoria });
      } else {
        guardar('deseos', { ...d, titulo: v.titulo, lugar: v.lugar, notas: v.notas, categoria: v.categoria, creadoEn: new Date() });
      }
    },
    alBorrar: existente ? () => {
      if (!confirmar(`¿Borrar «${d.titulo}» de la wishlist?`)) return false;
      borrarConDeshacer('deseos', d.id, 'Deseo borrado');
    } : null,
    textoBorrar: 'Borrar deseo'
  });
}

export const acciones = {
  nuevoDeseo() { abrirDeseo(null); },
  editarDeseo(el) { const d = deseo(el.dataset.id); if (d) abrirDeseo(d); },
  anadirDeseo() {
    const input = document.getElementById('de-titulo');
    const titulo = recortado(input?.value);
    if (!titulo) return input?.focus();
    const categoria = document.getElementById('de-categoria')?.value || 'destino';
    guardar('deseos', nuevoDeseo(sesion.miId, titulo, categoria));   // quien lo apunta, lo quiere (👍)
    input.value = '';
    input.focus();
  },
  cumplirDeseo(el) {
    const d = deseo(el.dataset.id);
    if (!d) return;
    cambiar('deseos', d.id, { cumplido: true, cumplidoEn: new Date() });
    if (estado.elegido === d.id) estado.elegido = null;
    aviso(`🎉 ¡Deseo cumplido: ${d.titulo}!`);
  },
  deseoPendiente(el) {
    cambiar('deseos', el.dataset.id, { cumplido: false, cumplidoEn: null });
  },
  borrarDeseo(el) {
    const d = deseo(el.dataset.id);
    if (d && confirmar(`¿Borrar «${d.titulo}» de la wishlist?`)) borrarConDeshacer('deseos', d.id, 'Deseo borrado');
  },
  convertirDeseo(el) {
    const d = deseo(el.dataset.id);
    if (!d) return;
    abrirFormularioEscapada(null, (id) => { location.hash = `#/e/${encodeURIComponent(id)}/plan`; }, {
      titulo: d.titulo, destino: d.lugar || d.titulo, icono: categoriaDeseo(d.categoria)[1]
    });
  },
  sortearDeseo: sortear,
  cerrarSorteo() { estado.elegido = null; repintar(); },
  filtrarDeseos(el) {
    estado.filtro = estado.filtro === el.dataset.filtro ? '' : el.dataset.filtro;
    repintar();
  },
  ordenDeseos(el) { estado.orden = el.value; repintar(); },
  verCumplidos() { estado.verCumplidos = !estado.verCumplidos; repintar(); }
};
