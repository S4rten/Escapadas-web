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
import { urlFoto, paginaFoto } from '../fotos.js';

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
// Con la MISMA plantilla que las escapadas: el primero de la línea ocupa la portada
// grande con cuenta atrás; el resto, tarjetas como las de las escapadas. Como los planes
// no tienen foto de destino, llevan un degradado con su emoji.

const COLOR_EMOJI = {
  '🎭': '#8e44ad', '🎬': '#c0392b', '🎵': '#2980b9', '🍽️': '#e67e22', '🍻': '#c99a12', '⚽': '#27ae60',
  '🎨': '#d63384', '🎉': '#ff6b4a', '🏛️': '#8d6e63', '🧘': '#16a085', '🎳': '#34495e', '📍': '#ff6b4a'
};
export const colorPlan = (p) => COLOR_EMOJI[p.emoji] || '#ff6b4a';

// Fotos para cada tipo de plan (según su emoji), elegidas a mano en Wikimedia Commons:
// licencias libres, sin clave, como las fotos de los destinos. Cada plan coge siempre
// la misma (según su id), así dos cenas no salen igual. Si una foto no carga, queda
// el degradado de color.
const FOTOS_PLAN = {
  '🍽️': [
    'Homard bleu rôti à la coriandre et tomate émulsionnée.jpg',
    'The Peninsula Paris\' Chinese restaurant LiLi, 12 August 2014.jpg',
    'Filet de veau façon Rossini et truffe 2.JPG',
    'Restaurant room of Amantaka luxury Resort & Hotel in Luang Prabang Laos.jpg',
    'Monteux Noix de Saint-Jacques de la Côte d\'Armor et ses perles de ciboulette.JPG',
    'Inside of The Greenhouse Restaurant with vertical symmetry impression at the hotel The Ritz-Carlton Millenia Singapore.jpg',
    'Pavé de veau aux morilles.jpg',
    'La Ruche, crème glacée au miel de lavande.jpg'
  ],
  '🎭': [
    'Grand Théâtre Tours - Scène et parterre.jpg',
    'London Coliseum Auditorium 2018-09-23 9.jpg',
    'Teatro de Santa Isabel, Recife, Pernambuco, Brasil.jpg',
    'Театр оперы и балета. Зал.jpg'
  ],
  '🎬': [
    'Lichtburg-Essen-Kinosaal-2025.jpg',
    'JAPANNUAL 2024 in the Filmcasino in Vienna, Austria-cinema hall ar 16to9 PNr°1226.jpg',
    'Castro Theatre, San Francisco.jpg'
  ],
  '🎵': [
    'Deichbrand Cuxhaven 2015 (60).jpg',
    'Tianjin Grand Theater Concert Hall.jpg',
    'Dülmen, Dülmener Sommer, Open-Air-Konzert, "Look Sharp!" -- 2018 -- 9970.jpg',
    'Rock’s Cool on stage (DSC01466).jpg'
  ],
  '🍻': [
    'Leffe blonde verre et bouteille.jpg',
    '2 Manhattan cocktails, bird\'s eye view.jpg',
    'Pivo Laško icecold.jpg',
    'Kaiser Bier in Österreich -01.JPG'
  ],
  '⚽': [
    'Allianz arena daylight Richard Bartz.jpg',
    'Olympiastadion at dusk.JPG',
    'Petrovskiy football stadium in SPB.jpg'
  ],
  '🎨': [
    'Galería Nacional, Londres, Inglaterra, 2014-08-11, DD 178.JPG',
    'Interior of the National Gallery Singapore.jpg',
    'Galería Nacional, Londres, Inglaterra, 2022-11-24, DD 10-12 HDR.jpg'
  ],
  '🎉': [
    'Fireworks over Ponte Vecchio.JPG',
    'Fireworks lugano 2011-2.jpg',
    '- A New Year\'s fireworks in central Stockholm, Sweden.jpg'
  ],
  '🏛️': [
    'Ópera, París, Francia, 2022-10-31, DD 54-56 HDR.jpg',
    'Long Room Interior, Trinity College Dublin, Ireland - Diliff.jpg',
    'Sheldonian Theatre Interior, Oxford, UK - Diliff.jpg',
    'Bóveda de la sala de entrada, Galería Nacional, Londres, Inglaterra, 2014-08-11, DD 170-172 HDR.JPG'
  ],
  '🧘': ['Paddleboard yoga.jpg'],
  '🎳': ['Bowling Alley at Manor Resort.jpg', '20251013 Cosmic bowling.jpg'],
  '📍': [
    'Toruń - Old Town by night 01.jpg',
    'Piwna Street in Warsaw - christmas lights.jpg',
    'Cologne - Panoramic Image of the old town at dusk.jpg'
  ]
};

/** El archivo de Commons de la foto del plan ('' si su emoji no tiene fotos). */
export function fotoPlan(p) {
  const lista = FOTOS_PLAN[p.emoji] || FOTOS_PLAN['📍'];
  let h = 0;
  for (const c of String(p.id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lista[h % lista.length];
}

/** <img> de la foto del plan (si no carga, se quita y queda el degradado). */
function htmlFotoPlan(p, tamano) {
  const archivo = fotoPlan(p);
  const anchos = tamano === 'portada' ? [1280, 1920] : [500, 960];
  const tamanos = tamano === 'portada' ? '100vw' : '(max-width: 720px) 100vw, 420px';
  return `<img class="foto" src="${esc(urlFoto(archivo, anchos[0]))}"
    srcset="${anchos.map((a) => `${esc(urlFoto(archivo, a))} ${a}w`).join(', ')}" sizes="${tamanos}"
    alt="" loading="${tamano === 'portada' ? 'eager' : 'lazy'}" decoding="async" onerror="this.remove()">`;
}

/** Sin hora, se cuenta hasta el principio del día. */
const objetivo = (p) => (p.conHora ? p.fecha : inicioDelDia(p.fecha));
const subtitulo = (p) => (recortado(p.lugar) ? `${p.lugar} · ${textoCuandoPlan(p)}` : textoCuandoPlan(p));

/** La portada grande del próximo plan, como la de la próxima escapada. */
function htmlCuenta(fin) {
  const resto = Math.floor((fin - new Date()) / 1000);
  if (resto <= 0) return '<div><b>¡Es hoy!</b>A disfrutar</div>';
  const dias = Math.floor(resto / 86400);
  const horas = Math.floor((resto % 86400) / 3600);
  const minutos = Math.floor((resto % 3600) / 60);
  return `<div><b>${dias}</b>${dias === 1 ? 'día' : 'días'}</div>
    <div><b>${dos(horas)}</b>horas</div>
    <div><b>${dos(minutos)}</b>minutos</div>`;
}

// La cuenta atrás avanza sola: cada 30 s se cambian solo sus números (sin repintar la página).
setInterval(() => {
  for (const el of document.querySelectorAll('[data-cuenta-plan]')) {
    const html = htmlCuenta(new Date(Number(el.dataset.cuentaPlan)));
    if (el.innerHTML !== html) el.innerHTML = html;
  }
}, 30000);

export function portadaPlan(p) {
  return `
    <section class="portada de-plan" style="--color:${colorPlan(p)}">
      ${htmlFotoPlan(p, 'portada')}
      <div class="dentro">
        <div>
          <div class="kicker">Próximo plan</div>
          <div class="titular">${esc(p.titulo)}</div>
          <div class="entradilla">${esc(subtitulo(p))}</div>
          <div class="cuenta" data-cuenta-plan="${objetivo(p).getTime()}">${htmlCuenta(objetivo(p))}</div>
          <div class="pildoras"><button class="pildora principal" data-accion="abrirPlan" data-id="${esc(p.id)}">Abrir el plan ›</button></div>
        </div>
      </div>
      <a class="credito" href="${esc(paginaFoto(fotoPlan(p)))}" target="_blank" rel="noopener noreferrer" title="Autor y licencia de la foto">Foto: Wikimedia Commons</a>
    </section>`;
}

/** La tarjeta de un plan en «En el horizonte», como la de una escapada. */
export function tarjetaPlan(p) {
  const d = diasEntre(new Date(), p.fecha);
  const estado = d <= 0 ? 'Es hoy' : d === 1 ? 'Es mañana' : `Faltan ${d} días`;
  return `
    <a class="tarjeta-viaje" href="#" data-accion="abrirPlan" data-id="${esc(p.id)}">
      <div class="tv-foto foto-plan" style="--color:${colorPlan(p)}">
        ${htmlFotoPlan(p, 'tarjeta')}
        <span class="tv-estado">${esc(estado)}</span>
      </div>
      <div class="tv-cuerpo">
        <div class="kicker" style="color:${colorPlan(p)}">${esc(textoCuandoPlan(p))}</div>
        <div class="tv-titulo">${esc(p.emoji || '🎭')} ${esc(p.titulo)}</div>
        <div class="tv-sub">${esc(recortado(p.lugar) || 'Plan de un día')}</div>
      </div>
    </a>`;
}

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
