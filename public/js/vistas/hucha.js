// ============================================================================
// HUCHA: ahorro común para la próxima escapada (como VistaHucha.swift).
// Un objetivo ("Japón: 3.000 €"), cada uno apunta lo que mete y se ve el
// progreso y cuándo llegaréis. Solo se apunta: el dinero no se mueve desde aquí.
//  · Tarjeta en Próximas · #/huchas (lista) · #/hucha/{id} (detalle)
// ============================================================================

import {
  nube, aportacionesDe, huchasActivas, guardar, cambiar, borrar, borrarHucha, nombreDe
} from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, dinero, fechaMedia, leerNumero, recortado, redondear2 } from '../util.js';
import { EMOJIS_HUCHA, nuevaHucha, nuevaAportacion, resumenHucha } from '../modelos.js';
import { abrirFormulario, confirmar, aviso, borrarConDeshacer } from '../ui.js';
import { abrirFormularioEscapada } from './comunes.js';

const estado = { sacar: false };
const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));
const pct = (r) => Math.round(r.progreso * 100);

function barra(r) {
  return `<div class="barra-progreso"><div style="width:${(r.progreso * 100).toFixed(1)}%;background:${r.conseguido ? 'var(--verde)' : 'var(--acento)'}"></div></div>`;
}

/** Tarjeta en Próximas. */
export function htmlTarjeta() {
  const activas = huchasActivas();
  const h = activas[0];
  if (!h) {
    return `<div class="tarjeta" style="cursor:pointer;display:flex;gap:10px;align-items:center" data-accion="abrir" data-href="#/huchas">
      <span style="font-size:22px">🐷</span><span class="nota" style="margin:0;flex:1">Empezad una hucha para la próxima escapada</span><b style="color:var(--acento)">＋</b>
    </div>`;
  }
  const r = resumenHucha(h, aportacionesDe(h.id));
  return `
    <div class="tarjeta" style="cursor:pointer" data-accion="abrir" data-href="#/huchas">
      <div style="display:flex;justify-content:space-between;gap:8px">
        <b>${esc(h.emoji)} ${esc(h.titulo)}</b>
        <b style="color:var(--acento)">${r.conseguido ? '🎉 ¡Conseguido!' : `${pct(r)} %`} ›</b>
      </div>
      ${barra(r)}
      <div class="nota" style="margin:0">${esc(dinero(r.ahorrado))} de ${esc(dinero(r.objetivo))}${activas.length > 1 ? ` · ${activas.length} huchas` : ''}</div>
    </div>`;
}

// ----- Lista de huchas ---------------------------------------------------------------------

function fila(h, apagada) {
  const r = resumenHucha(h, aportacionesDe(h.id));
  return `
    <div class="fila pulsable" data-accion="abrir" data-href="#/hucha/${encodeURIComponent(h.id)}" style="${apagada ? 'opacity:.6' : ''}">
      <div class="cuerpo">
        <div style="display:flex;justify-content:space-between;gap:8px">
          <b>${esc(h.emoji)} ${esc(h.titulo)}</b>
          <span class="sub">${esc(dinero(r.ahorrado))} / ${esc(dinero(r.objetivo))}</span>
        </div>
        ${barra(r)}
      </div>
    </div>`;
}

export function pintarLista() {
  const activas = huchasActivas();
  const cerradas = nube.datos.huchas.filter((h) => h.cerrada).sort((a, b) => b.creadaEn - a.creadaEn);
  let html = `<p style="margin:0 0 8px"><a href="#/">‹ Escapadas</a></p>
    <div style="display:flex;align-items:center;justify-content:space-between">
      <h1>Hucha</h1><button class="principal" data-accion="nuevaHucha">＋ Nueva</button>
    </div>`;
  if (!nube.datos.huchas.length) {
    html += `<div class="tarjeta" style="text-align:center;padding:32px 16px">
      <div style="font-size:40px">🐷</div><h3>Sin huchas</h3>
      <p class="nota">Poneos un objetivo (por ejemplo «Japón: 3.000 €») y apuntad lo que va metiendo cada uno.</p>
      <button class="principal" data-accion="nuevaHucha">Crear hucha</button></div>`;
  }
  if (activas.length) html += `<h2>Ahorrando</h2><div class="lista">${activas.map((h) => fila(h, false)).join('')}</div>`;
  if (cerradas.length) html += `<h2>Terminadas</h2><div class="lista">${cerradas.map((h) => fila(h, true)).join('')}</div>`;
  return html;
}

// ----- Detalle de una hucha ----------------------------------------------------------------

export function pintarDetalle(id) {
  const h = nube.datos.huchas.find((x) => x.id === id);
  if (!h) {
    return '<p><a href="#/huchas">‹ Hucha</a></p><div class="tarjeta" style="text-align:center"><h3>Esta hucha ya no existe</h3></div>';
  }
  const aportaciones = aportacionesDe(h.id);
  const r = resumenHucha(h, aportaciones);

  let html = `<p style="margin:0 0 8px"><a href="#/huchas">‹ Hucha</a></p>
    <div class="tarjeta" style="text-align:center">
      <div style="font-size:54px">${esc(h.emoji)}</div>
      <h3>${esc(h.titulo)}</h3>
      <div class="cifra" style="font-size:34px">${esc(dinero(r.ahorrado))}</div>
      <div class="nota" style="margin:0">de ${esc(dinero(r.objetivo))}</div>
      ${barra(r)}
      ${r.conseguido
        ? '<p style="color:var(--verde);font-weight:700;margin:8px 0 0">🎉 ¡Lo habéis conseguido!</p>'
        : `<p style="font-weight:600;margin:8px 0 0">Faltan ${esc(dinero(r.falta))}</p>`}
      ${!r.conseguido && r.porMesNecesario && h.fechaObjetivo
        ? `<p class="nota">📅 Para llegar al ${esc(fechaMedia(h.fechaObjetivo))} necesitáis ${esc(dinero(r.porMesNecesario))} al mes (${esc(dinero(r.porMesNecesario / 2))} cada uno).</p>` : ''}
      ${!r.conseguido && r.fechaEstimada
        ? `<p class="nota">📈 A este ritmo llegaréis hacia ${esc(new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(r.fechaEstimada))}.</p>` : ''}
    </div>`;

  if (!h.cerrada) {
    html += `<h2>Apuntar</h2>
      <div class="tarjeta">
        <div class="segmentado">
          <button type="button" class="${!estado.sacar ? 'activa' : ''}" data-accion="huchaModo" data-sacar="0">Meter</button>
          <button type="button" class="${estado.sacar ? 'activa' : ''}" data-accion="huchaModo" data-sacar="1">Sacar</button>
        </div>
        <div class="en-linea">
          <input type="text" inputmode="decimal" id="hu-importe" data-conservar placeholder="Importe en €" data-enter="aportar" data-id="${esc(h.id)}">
          ${[10, 20, 50].map((n) => `<button class="mini" data-accion="sumarHucha" data-cantidad="${n}">+${n}</button>`).join('')}
        </div>
        <input type="text" id="hu-nota" data-conservar placeholder="Nota (opcional)" style="margin-top:8px" data-enter="aportar" data-id="${esc(h.id)}">
        <button class="principal ancho" style="margin-top:10px" data-accion="aportar" data-id="${esc(h.id)}">
          ${estado.sacar ? '➖ Apuntar que he sacado' : '➕ Apuntar que he metido'}
        </button>
      </div>
      <p class="nota">La web solo lleva la cuenta: el dinero lo guardáis donde queráis (una cuenta común, un bote…).</p>`;
  }

  const porPersona = {};
  for (const a of aportaciones) porPersona[a.autorId] = (porPersona[a.autorId] || 0) + a.importe;
  const personas = Object.entries(porPersona).sort((a, b) => b[1] - a[1]);
  if (personas.length) {
    html += `<h2>Quién ha puesto qué</h2><div class="lista">${personas.map(([id, total]) =>
      `<div class="fila"><div class="cuerpo">${esc(nombreDe(id, sesion.miId))}</div><div class="derecha">${esc(dinero(total))}</div></div>`).join('')}</div>`;
  }

  if (aportaciones.length) {
    html += `<h2>Movimientos</h2><div class="lista">${aportaciones.map((a) => `
      <div class="fila">
        <div class="cuerpo">
          <div class="titulo">${esc(a.nota || (a.importe >= 0 ? 'Aportación' : 'Retirada'))}</div>
          <div class="sub">${esc(nombreDe(a.autorId, sesion.miId))} · ${esc(fechaMedia(a.fecha))}</div>
        </div>
        <b style="color:${a.importe >= 0 ? 'var(--verde)' : 'var(--rojo)'}">${a.importe >= 0 ? '+' : '−'}${esc(dinero(Math.abs(a.importe)))}</b>
        <button class="mini peligro" data-accion="borrarAportacion" data-id="${esc(a.id)}" title="Borrar">✕</button>
      </div>`).join('')}</div>`;
  }

  html += `<div class="lista" style="margin-top:20px">
      ${r.conseguido || r.ahorrado > 0 ? `<div class="fila"><button class="enlace" data-accion="planearHucha" data-id="${esc(h.id)}">✈️ Planear la escapada</button></div>` : ''}
      <div class="fila"><button class="enlace" data-accion="editarHucha" data-id="${esc(h.id)}">✏️ Editar hucha</button></div>
      <div class="fila"><button class="enlace" data-accion="cerrarHucha" data-id="${esc(h.id)}">${h.cerrada ? '↩️ Volver a abrir la hucha' : '✅ Dar la hucha por terminada'}</button></div>
      <div class="fila"><button class="peligro" data-accion="borrarHucha" data-id="${esc(h.id)}">🗑️ Borrar hucha</button></div>
    </div>`;
  return html;
}

// ----- Formulario y acciones ------------------------------------------------------------

function abrirHucha(existente) {
  const h = existente || nuevaHucha(sesion.miId);
  const limite = new Date(); limite.setDate(limite.getDate() + 180);
  abrirFormulario({
    titulo: existente ? 'Editar hucha' : 'Nueva hucha',
    textoGuardar: existente ? 'Guardar' : 'Crear',
    campos: [
      { id: 'titulo', etiqueta: 'Para qué', tipo: 'texto', valor: h.titulo, placeholder: 'Ej: Japón' },
      { id: 'objetivo', etiqueta: 'Cantidad en €', tipo: 'numero', valor: h.objetivo },
      { id: 'emoji', etiqueta: 'Icono', tipo: 'select', valor: h.emoji, opciones: [...new Set([h.emoji, ...EMOJIS_HUCHA])].map((e) => [e, e]) },
      { id: 'conFecha', etiqueta: 'Fecha límite', tipo: 'check', valor: !!h.fechaObjetivo, ayuda: 'Con fecha límite os dice cuánto tenéis que ahorrar al mes.' },
      { id: 'fechaObjetivo', etiqueta: 'Para el', tipo: 'fecha', valor: h.fechaObjetivo || limite, si: (v) => v.conFecha }
    ],
    alGuardar(v) {
      if (!v.titulo) return 'Escribe para qué es la hucha.';
      if (!(v.objetivo > 0)) return 'Pon la cantidad que queréis ahorrar.';
      const fecha = v.conFecha && v.fechaObjetivo ? v.fechaObjetivo : null;
      if (existente) {
        cambiar('huchas', h.id, { titulo: v.titulo, emoji: v.emoji, objetivo: v.objetivo, fechaObjetivo: fecha });
      } else {
        const nueva = { ...h, titulo: v.titulo, emoji: v.emoji, objetivo: v.objetivo, creadaEn: new Date() };
        if (fecha) nueva.fechaObjetivo = fecha;
        guardar('huchas', nueva);
        location.hash = `#/hucha/${encodeURIComponent(nueva.id)}`;
      }
    }
  });
}

export const acciones = {
  nuevaHucha() { abrirHucha(null); },
  editarHucha(el) {
    const h = nube.datos.huchas.find((x) => x.id === el.dataset.id);
    if (h) abrirHucha(h);
  },
  huchaModo(el) {
    estado.sacar = el.dataset.sacar === '1';
    repintar();
  },
  sumarHucha(el) {
    const input = document.getElementById('hu-importe');
    if (!input) return;
    const nuevo = redondear2(leerNumero(input.value) + Number(el.dataset.cantidad));
    input.value = String(nuevo).replace('.', ',');
  },
  aportar(el) {
    const input = document.getElementById('hu-importe');
    const valor = redondear2(leerNumero(input?.value));
    if (!(valor > 0)) return input?.focus();
    const nota = recortado(document.getElementById('hu-nota')?.value);
    guardar('aportaciones', nuevaAportacion(el.dataset.id, sesion.miId, estado.sacar ? -valor : valor, nota));
    input.value = '';
    const campoNota = document.getElementById('hu-nota');
    if (campoNota) campoNota.value = '';
    aviso(estado.sacar ? `➖ Apuntado: has sacado ${dinero(valor)}` : `➕ Apuntado: has metido ${dinero(valor)}`);
    estado.sacar = false;
  },
  borrarAportacion(el) {
    if (confirmar('¿Borrar este movimiento?')) borrarConDeshacer('aportaciones', el.dataset.id, 'Movimiento borrado');
  },
  cerrarHucha(el) {
    const h = nube.datos.huchas.find((x) => x.id === el.dataset.id);
    if (h) cambiar('huchas', h.id, { cerrada: !h.cerrada });
  },
  borrarHucha(el) {
    const h = nube.datos.huchas.find((x) => x.id === el.dataset.id);
    if (!h || !confirmar(`¿Borrar la hucha «${h.titulo}» para los dos?\n\nSe borrarán también todos sus movimientos.`)) return;
    location.hash = '#/huchas';
    borrarHucha(h);
  },
  planearHucha(el) {
    const h = nube.datos.huchas.find((x) => x.id === el.dataset.id);
    if (!h) return;
    abrirFormularioEscapada(null, (id) => { location.hash = `#/e/${encodeURIComponent(id)}/plan`; }, { titulo: h.titulo, icono: h.emoji });
  }
};
