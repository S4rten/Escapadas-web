// ============================================================================
// PLANES DE UN DÍA (como PlanesSueltos.swift del iPhone).
// Teatro, cine, una cena, un concierto… Solo lo básico: qué, qué día, a qué hora
// (si la hay), dónde y una nota. No tienen retos, listas, sellos ni revista: no son
// escapadas. Se pueden añadir al calendario (en la web, descargando un archivo .ics).
// Colección de Firestore: parejas/{codigo}/planes/{id} (la misma que el iPhone).
//  · En Próximas: mezclados con las escapadas por fecha (ordenarLinea); los que van
//    antes de la próxima escapada, arriba del todo; los pasados, plegados al final.
//  · El «＋» de Próximas pregunta: nueva escapada o nuevo plan de un día.
// ============================================================================

import { nube, guardar, cambiar, borrar } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, recortado, inicioDelDia, sumarDias, diasEntre, nuevoId, urlMapa, aInputHora } from '../util.js';
import { textoCuandoPlan } from '../modelos.js';
import { abrirFormulario, aviso, confirmar } from '../ui.js';

/** Emojis para elegir rápido (los mismos que en el iPhone). */
export const EMOJIS_PLAN = ['🎭', '🎬', '🎵', '🍽️', '🍻', '⚽', '🎨', '🎉', '🏛️', '🧘', '🎳', '📍'];

const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));
let verPasados = false;

/** Ya pasó el día del plan. */
const yaPasado = (p) => new Date() >= sumarDias(inicioDelDia(p.fecha), 1);

/** «Hoy», «Mañana», «En 5 días»… (null si ya pasó). */
function cuentaAtras(p) {
  const dias = diasEntre(new Date(), p.fecha);
  if (dias < 0) return null;
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return `En ${dias} días`;
}

const planes = () => (nube.datos.planes || []).filter((p) => p.fecha instanceof Date);
export const planesProximos = () => planes().filter((p) => !yaPasado(p)).sort((a, b) => a.fecha - b.fecha);
const planesPasados = () => planes().filter(yaPasado).sort((a, b) => b.fecha - a.fecha);

/**
 * Escapadas y planes juntos en una sola línea, por fecha (como ElementoProximo.ordenar
 * del iPhone): por día; el mismo día, primero el plan; y después por hora.
 * Cada elemento es { escapada } o { plan }.
 */
export function ordenarLinea(escapadas, planesLista = planesProximos()) {
  const todos = [
    ...escapadas.map((e) => ({ escapada: e, fecha: e.fechaInicio })),
    ...planesLista.map((p) => ({ plan: p, fecha: p.fecha }))
  ];
  return todos.sort((a, b) => {
    const da = inicioDelDia(a.fecha).getTime();
    const db = inicioDelDia(b.fecha).getTime();
    if (da !== db) return da - db;
    if (!!a.plan !== !!b.plan) return a.plan ? -1 : 1;
    return a.fecha - b.fecha;
  });
}

// ----- En Próximas -----------------------------------------------------------------------------

export function fila(p) {
  const cuenta = cuentaAtras(p);
  const sub = recortado(p.lugar) ? `${textoCuandoPlan(p)} · ${p.lugar}` : textoCuandoPlan(p);
  return `
    <div class="fila pulsable fila-plan" data-accion="abrirPlan" data-enter="abrirPlan" data-id="${esc(p.id)}" role="button" tabindex="0">
      <div class="emoji-plan">${esc(p.emoji || '🎭')}</div>
      <div class="cuerpo"><div class="titulo">${esc(p.titulo)}</div><div class="sub">${esc(sub)}</div></div>
      ${cuenta ? `<span class="cuenta-plan">${esc(cuenta)}</span>` : ''}
    </div>`;
}

/** Los planes ya pasados, plegados al final de Próximas (vacío si no hay ninguno). */
export function htmlPasados() {
  const pasados = planesPasados();
  if (!pasados.length) return '';
  let html = `<button class="enlace" style="font-weight:600;padding:18px 0 10px" data-accion="verPlanesPasados">${verPasados ? '▴' : '▾'} Planes pasados (${pasados.length})</button>`;
  if (verPasados) html += `<div class="lista planes-pasados">${pasados.map(fila).join('')}</div>`;
  return html;
}

// ----- Calendario (.ics) ----------------------------------------------------------------------

const dos = (n) => String(n).padStart(2, '0');
const utc = (d) => `${d.getUTCFullYear()}${dos(d.getUTCMonth() + 1)}${dos(d.getUTCDate())}T${dos(d.getUTCHours())}${dos(d.getUTCMinutes())}${dos(d.getUTCSeconds())}Z`;
const diaIcs = (d) => `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}`;
const textoIcs = (t) => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Parte las líneas largas a 75 bytes, como pide el formato iCalendar. */
function plegar(linea) {
  const cod = new TextEncoder();
  const trozos = [];
  let actual = '';
  for (const ch of linea) {
    const limite = trozos.length ? 74 : 75;      // las de continuación llevan un espacio delante
    if (cod.encode(actual + ch).length > limite) {
      trozos.push(actual);
      actual = ch;
    } else {
      actual += ch;
    }
  }
  trozos.push(actual);
  return trozos.join('\r\n ');
}

/** Con hora: evento de 2 h con aviso 1 h antes. Sin hora: todo el día. */
function archivoIcs(p) {
  const titulo = `${p.emoji || '🎭'} ${p.titulo}`;
  const notas = [recortado(p.notas), 'Añadido desde Nuestras Escapadas'].filter(Boolean).join('\n\n');
  const lineas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nuestras Escapadas//Planes de un dia//ES', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${p.id}@nuestras-escapadas`, `DTSTAMP:${utc(new Date())}`
  ];
  if (p.conHora) {
    lineas.push(`DTSTART:${utc(p.fecha)}`, `DTEND:${utc(new Date(p.fecha.getTime() + 2 * 3600 * 1000))}`);
  } else {
    const dia = inicioDelDia(p.fecha);
    lineas.push(`DTSTART;VALUE=DATE:${diaIcs(dia)}`, `DTEND;VALUE=DATE:${diaIcs(sumarDias(dia, 1))}`);
  }
  lineas.push(`SUMMARY:${textoIcs(titulo)}`);
  if (recortado(p.lugar)) lineas.push(`LOCATION:${textoIcs(p.lugar)}`);
  lineas.push(`DESCRIPTION:${textoIcs(notas)}`);
  if (p.conHora) {
    lineas.push('BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${textoIcs(titulo)}`, 'END:VALARM');
  }
  lineas.push('END:VEVENT', 'END:VCALENDAR');
  return `${lineas.map(plegar).join('\r\n')}\r\n`;
}

function descargarIcs(p) {
  const blob = new Blob([archivoIcs(p)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(p.titulo || 'Plan').replace(/[/\\:?%*|"<>]/g, ' ').trim().slice(0, 60) || 'Plan'}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ----- Crear, ver y cambiar un plan ------------------------------------------------------------

/** Junta el día con la hora "HH:MM" (sin hora: la medianoche de ese día). */
function unir(dia, hora) {
  const f = inicioDelDia(dia);
  if (hora) {
    const [h, m] = hora.split(':').map(Number);
    f.setHours(h || 0, m || 0, 0, 0);
  }
  return f;
}

export function abrirFormularioPlan(existente = null) {
  const p = existente || { emoji: '🎭', fecha: new Date(), conHora: true, titulo: '', lugar: '', notas: '' };
  const construir = (v) => ({
    titulo: v.titulo,
    emoji: v.emoji || '🎭',
    conHora: !!v.conHora,
    fecha: unir(v.dia, v.conHora ? (v.hora || '20:00') : ''),
    lugar: v.lugar || '',
    notas: v.notas || ''
  });
  // Guarda el plan (nuevo o cambiado) y devuelve cómo ha quedado.
  const guardarPlan = (v) => {
    const campos = construir(v);
    if (existente) {
      cambiar('planes', existente.id, campos);
      return { ...existente, ...campos };
    }
    const nuevo = { id: nuevoId(), ...campos, creadoPorId: sesion.miId, creadoEn: new Date() };
    guardar('planes', nuevo);
    existente = nuevo;           // si luego se añade al calendario, ya no se crea otra vez
    return nuevo;
  };
  const validar = (v) => {
    if (!v.titulo) return 'Escribid qué plan es.';
    if (!v.dia) return 'Elegid el día.';
    return null;
  };

  abrirFormulario({
    titulo: existente ? 'Plan' : 'Nuevo plan',
    campos: [
      { id: 'titulo', etiqueta: 'Qué plan es', tipo: 'texto', valor: p.titulo, placeholder: 'Teatro, cine, cena…' },
      { id: 'emoji', etiqueta: 'Icono', tipo: 'select', valor: p.emoji || '🎭', opciones: EMOJIS_PLAN.map((e) => [e, e]) },
      { id: 'dia', etiqueta: 'Día', tipo: 'fecha', valor: p.fecha },
      { id: 'conHora', etiqueta: 'A una hora concreta', tipo: 'check', valor: p.conHora },
      { id: 'hora', etiqueta: 'Hora', tipo: 'hora', valor: existente ? aInputHora(p.fecha) : '20:00', si: (v) => v.conHora },
      { id: 'lugar', etiqueta: 'Sitio (opcional)', tipo: 'texto', valor: p.lugar },
      { id: 'notas', etiqueta: 'Notas', tipo: 'area', valor: p.notas, placeholder: 'Entradas, con quién quedáis…' }
    ],
    alGuardar(v) {
      const error = validar(v);
      if (error) return error;
      guardarPlan(v);
      return undefined;
    },
    alBorrar: existente ? () => {
      if (!confirmar('¿Borrar este plan?\n\nSe borra para los dos. Si lo añadisteis al calendario, allí sigue.')) return false;
      borrar('planes', existente.id);
      return true;
    } : null,
    textoBorrar: 'Borrar plan'
  });

  // Lo que el formulario genérico no tiene: el enlace a mapas y el botón del calendario.
  const m = document.getElementById('modal');
  const leer = () => ({
    titulo: recortado(m.querySelector('#f-titulo')?.value),
    emoji: m.querySelector('#f-emoji')?.value,
    dia: m.querySelector('#f-dia')?.value ? new Date(`${m.querySelector('#f-dia').value}T00:00`) : null,
    conHora: !!m.querySelector('#f-conHora')?.checked,
    hora: m.querySelector('#f-hora')?.value,
    lugar: recortado(m.querySelector('#f-lugar')?.value),
    notas: recortado(m.querySelector('#f-notas')?.value)
  });

  const campoLugar = m.querySelector('[data-campo="lugar"]');
  const mapa = document.createElement('a');
  mapa.className = 'ayuda';
  mapa.target = '_blank';
  mapa.rel = 'noopener';
  mapa.textContent = '🗺️ Ver en el mapa';
  campoLugar?.append(mapa);

  const caja = document.createElement('div');
  caja.className = 'campo';
  caja.innerHTML = `
    <button type="button" class="ancho" data-calendario>📅 Añadir al calendario</button>
    <div class="ayuda" data-ayuda-calendario></div>`;
  m.querySelector('.contenido')?.append(caja);

  const refrescar = () => {
    const v = leer();
    mapa.hidden = !v.lugar;
    if (v.lugar) mapa.href = urlMapa(v.lugar);
    caja.querySelector('[data-ayuda-calendario]').textContent = v.conHora
      ? 'Se descarga un archivo para el calendario, con aviso 1 hora antes. También guarda el plan.'
      : 'Se descarga un archivo para el calendario, como evento de todo el día. También guarda el plan.';
  };
  m.querySelector('form')?.addEventListener('input', refrescar);
  m.querySelector('form')?.addEventListener('change', refrescar);
  refrescar();

  caja.querySelector('[data-calendario]').addEventListener('click', () => {
    const v = leer();
    const error = validar(v);
    if (error) {
      const banner = m.querySelector('[data-error]');
      banner.textContent = error;
      banner.hidden = false;
      return;
    }
    const plan = guardarPlan(v);
    descargarIcs(plan);
    m.close();
    aviso('Plan guardado. Abrid el archivo descargado para añadirlo al calendario.');
  });
}

// ----- Acciones ------------------------------------------------------------------------------

export const acciones = {
  nuevoPlan() { abrirFormularioPlan(null); },
  abrirPlan(el) {
    const p = planes().find((x) => x.id === el.dataset.id);
    if (p) abrirFormularioPlan(p);
  },
  verPlanesPasados() {
    verPasados = !verPasados;
    repintar();
  }
};
