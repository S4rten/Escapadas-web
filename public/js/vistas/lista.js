// ============================================================================
// LISTA: ideas con votos 👍/👎 (y pasarlas al Plan) y la lista de maleta y
// tareas, cada cosa para uno o para los dos (como VistaLista.swift).
// ============================================================================

import { nube, ideasDe, checklistDe, guardar, cambiar, borrar, votar, nombreDe, actividadesDe } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, recortado, enlaceSeguro, diaSemana } from '../util.js';
import { nuevaIdea, nuevoItemChecklist, puntuacion, nuevaActividad, totalDias, fechaParaDia, diaDelViaje } from '../modelos.js';
import { abrirFormulario, confirmar, elegir, aviso } from '../ui.js';
import { vacio } from './comunes.js';

function pintarIdeas(e) {
  const ideas = ideasDe(e.id).sort((a, b) => puntuacion(b.votos) - puntuacion(a.votos));
  const planes = actividadesDe(e.id);
  const filas = ideas.map((i) => {
    const mio = (i.votos || {})[sesion.miId];
    const positivos = Object.values(i.votos || {}).filter((v) => v > 0).length;
    const negativos = Object.values(i.votos || {}).filter((v) => v < 0).length;
    const url = enlaceSeguro(i.enlace);
    const enPlan = planes.find((a) => a.nombreSitio.trim().toLowerCase() === i.texto.trim().toLowerCase());
    return `
      <div class="fila">
        ${i.miniatura ? `<img src="data:image/jpeg;base64,${esc(i.miniatura)}" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:8px">` : '<div class="icono">💡</div>'}
        <div class="cuerpo pulsable" data-accion="editarIdea" data-id="${esc(i.id)}" style="cursor:pointer">
          <div class="titulo">${esc(i.texto)}</div>
          <div class="sub">${esc(nombreDe(i.autorId, sesion.miId))}${i.fuente ? ` · ${esc(i.fuente)}` : ''}${i.direccion ? ` · ${esc(i.direccion)}` : ''}${enPlan ? ` · 📅 Día ${enPlan.dia}` : ''}</div>
        </div>
        ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="Ver el enlace">🔗</a>` : ''}
        <button class="voto ${mio === 1 ? 'mio' : ''}" data-accion="votarIdea" data-id="${esc(i.id)}" data-valor="1" title="Me apetece">👍 ${positivos || ''}</button>
        <button class="voto ${mio === -1 ? 'mio' : ''}" data-accion="votarIdea" data-id="${esc(i.id)}" data-valor="-1" title="No me convence">👎 ${negativos || ''}</button>
        <button class="mini" data-accion="ideaAlPlan" data-id="${esc(i.id)}" title="Pasar al Plan">📅</button>
      </div>`;
  });
  return `
    <h2>💡 Ideas</h2>
    <div class="lista">
      ${filas.length ? filas.join('') : vacio('Aún no hay ideas. ¿Qué os apetece hacer?')}
      <div class="fila">
        <div class="en-linea" style="flex:1">
          <input type="text" id="idea-nueva" data-conservar placeholder="Nueva idea (o pega un enlace)…" data-enter="anadirIdea" data-escapada="${esc(e.id)}">
          <button class="mini" data-accion="anadirIdea" data-escapada="${esc(e.id)}">Añadir</button>
        </div>
      </div>
    </div>
    <p class="nota">Votad las ideas y pasad las que más os gusten al Plan con 📅.</p>`;
}

function pintarChecklist(e) {
  const items = checklistDe(e.id);
  const hechos = items.filter((c) => c.completado).length;
  const opcionesPersona = [['', 'Los dos'], ...nube.miembros.map((m) => [m.id, m.id === sesion.miId ? `${m.nombre} (tú)` : m.nombre])];
  const filas = items
    .sort((a, b) => Number(a.completado) - Number(b.completado))
    .map((c) => `
      <div class="fila ${c.completado ? 'hecha' : ''}">
        <input type="checkbox" ${c.completado ? 'checked' : ''} data-cambio="itemHecho" data-id="${esc(c.id)}">
        <div class="cuerpo pulsable" data-accion="editarItem" data-id="${esc(c.id)}" style="cursor:pointer">
          <div class="titulo">${esc(c.texto)}</div>
        </div>
        <span class="chip ${c.asignadoAId ? '' : 'gris'}">${c.asignadoAId ? esc(nombreDe(c.asignadoAId, sesion.miId)) : 'Los dos'}</span>
      </div>`);
  return `
    <h2>🧳 Maleta y tareas ${items.length ? `<span style="float:right;text-transform:none">${hechos}/${items.length}</span>` : ''}</h2>
    <div class="lista">
      ${filas.length ? filas.join('') : vacio('Nada pendiente todavía.')}
      <div class="fila">
        <div class="en-linea" style="flex:1">
          <input type="text" id="item-nuevo" data-conservar placeholder="Añadir a la lista…" data-enter="anadirItem" data-escapada="${esc(e.id)}">
          <select id="item-persona" data-conservar class="estrecho" title="Para quién">
            ${opcionesPersona.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}
          </select>
          <button class="mini" data-accion="anadirItem" data-escapada="${esc(e.id)}">Añadir</button>
        </div>
      </div>
    </div>`;
}

export function pintar(e, conIdeas) {
  return (conIdeas ? pintarIdeas(e) : '') + pintarChecklist(e);
}

// ----- Acciones ------------------------------------------------------------------------------

export const acciones = {
  anadirIdea(el) {
    const input = document.getElementById('idea-nueva');
    const texto = recortado(input?.value);
    if (!texto) return input?.focus();
    const idea = nuevaIdea(el.dataset.escapada, texto, sesion.miId);
    // Si es un enlace, se guarda también como enlace (como al compartir desde TikTok o Maps).
    const url = /^https?:\/\//i.test(texto) ? enlaceSeguro(texto) : '';
    if (url) {
      idea.enlace = url;
      try {
        const host = new URL(url).hostname.replace(/^www\./, '');
        idea.fuente = host.includes('tiktok') ? 'TikTok' : host.includes('instagram') ? 'Instagram'
          : host.includes('google') || host.includes('goo.gl') ? 'Google Maps' : host;
      } catch { /* nada */ }
    }
    guardar('ideas', idea);
    input.value = '';
    input.focus();
  },

  votarIdea(el) {
    const i = nube.datos.ideas.find((x) => x.id === el.dataset.id);
    if (!i) return;
    const valor = Number(el.dataset.valor);
    votar('ideas', i.id, sesion.miId, (i.votos || {})[sesion.miId] === valor ? null : valor);
  },

  editarIdea(el) {
    const i = nube.datos.ideas.find((x) => x.id === el.dataset.id);
    if (!i) return;
    abrirFormulario({
      titulo: 'Idea',
      campos: [
        { id: 'texto', etiqueta: 'Idea', tipo: 'texto', valor: i.texto },
        { id: 'enlace', etiqueta: 'Enlace', tipo: 'url', valor: i.enlace }
      ],
      alGuardar(v) {
        if (!v.texto) return 'Escribe la idea.';
        cambiar('ideas', i.id, { texto: v.texto, enlace: v.enlace || '' });
      },
      alBorrar() {
        if (!confirmar(`¿Borrar la idea «${i.texto}»?`)) return false;
        borrar('ideas', i.id);
      },
      textoBorrar: 'Borrar idea'
    });
  },

  async ideaAlPlan(el) {
    const i = nube.datos.ideas.find((x) => x.id === el.dataset.id);
    const e = i && nube.datos.escapadas.find((x) => x.id === i.escapadaId);
    if (!i || !e) return;
    const existente = actividadesDe(e.id).find((a) => a.nombreSitio.trim().toLowerCase() === i.texto.trim().toLowerCase());
    const hoy = diaDelViaje(e, new Date());
    const opciones = [];
    for (let d = 1; d <= totalDias(e); d++) {
      opciones.push({ texto: `Día ${d} · ${diaSemana(fechaParaDia(e, d))}${hoy === d ? ' (hoy)' : ''}${existente?.dia === d ? ' ✓' : ''}`, valor: d });
    }
    const dia = await elegir({ titulo: '¿Qué día?', mensaje: `«${i.texto}» pasará al Plan de ese día.`, opciones });
    if (!dia) return;
    if (existente) {
      if (existente.dia !== dia) cambiar('actividades', existente.id, { dia, grupoDias: '' });
    } else {
      const a = nuevaActividad(e.id, dia, i.texto);
      a.urlSitio = i.enlace || '';
      if (i.latitud != null && i.longitud != null) {
        a.latitud = i.latitud;
        a.longitud = i.longitud;
        a.ubicacionBuscada = true;
        a.direccion = i.direccion || '';
      }
      guardar('actividades', a);
    }
    aviso(`📅 Al Plan del día ${dia}`);
  },

  anadirItem(el) {
    const input = document.getElementById('item-nuevo');
    const texto = recortado(input?.value);
    if (!texto) return input?.focus();
    const persona = document.getElementById('item-persona')?.value || '';
    guardar('checklist', nuevoItemChecklist(el.dataset.escapada, texto, persona));
    input.value = '';
    input.focus();
  },

  itemHecho(el) {
    cambiar('checklist', el.dataset.id, { completado: el.checked });
  },

  editarItem(el) {
    const c = nube.datos.checklist.find((x) => x.id === el.dataset.id);
    if (!c) return;
    abrirFormulario({
      titulo: 'Maleta y tareas',
      campos: [
        { id: 'texto', etiqueta: 'Qué', tipo: 'texto', valor: c.texto },
        {
          id: 'asignadoAId', etiqueta: 'Para quién', tipo: 'select', valor: c.asignadoAId,
          opciones: [['', 'Los dos'], ...nube.miembros.map((m) => [m.id, m.nombre])]
        },
        { id: 'completado', etiqueta: 'Hecho', tipo: 'check', valor: c.completado }
      ],
      alGuardar(v) {
        if (!v.texto) return 'Escribe qué es.';
        cambiar('checklist', c.id, v);
      },
      alBorrar() {
        borrar('checklist', c.id);
      },
      textoBorrar: 'Borrar de la lista'
    });
  }
};
