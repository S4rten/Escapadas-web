// ============================================================================
// PLAN («revista»): la escapada de un vistazo (línea de tiempo), el plan día a día
// como HORARIO de varios días con arrastrar y soltar (horario.js) o como la LISTA
// de siempre, y el mapa grande del viaje con los planes de cada día en su color.
// En la lista, los planes de cada día van con los vuelos, trenes, hoteles,
// entradas y coches de ese día (como VistaPlan.swift).
// ============================================================================

import {
  nube, actividadesDe, vuelosDe, trenesDe, alojamientosDe, entradasDe, cochesDe,
  guardar, cambiar, quitarCampos, borrar, esEmpresa
} from '../nube.js';
import { esc, hora, fechaLarga, diaSemana, recortado, combinando, enlaceSeguro, urlMapa } from '../util.js';
import { totalDias, fechaParaDia, diaDelViaje, nuevaActividad, tipoEntrada, nombreEntrada, normalizarTexto } from '../modelos.js';
import { abrirFormulario, confirmar, elegir, aviso, borrarConDeshacer } from '../ui.js';
import { htmlMapa, urlRutaGoogle } from '../mapas.js';
import { cargarFestivos, festivoDe, nombreFestivo, esRegional } from '../festivos.js';
import { nombrePais } from './estadisticas.js';
import { ordenPlan } from './proximas.js';
import * as horario from './horario.js';
import * as lineaTiempo from './lineaTiempo.js';
import { cabeceraSeccion, colorDia } from './revista.js';

/** Vuelos, trenes, hoteles, entradas y coches de un día (solo para ver; se editan en Reservas). */
function eventosReservas(e, dia) {
  const lista = [];
  const delDia = (f) => f && diaDelViaje(e, f) === dia;
  for (const v of vuelosDe(e.id)) {
    if (delDia(v.fechaHoraSalida)) {
      lista.push({
        minutos: v.fechaHoraSalida.getHours() * 60 + v.fechaHoraSalida.getMinutes(),
        hora: hora(v.fechaHoraSalida, v.zonaSalida), icono: '✈️',
        titulo: `Vuelo ${v.origen} → ${v.destino}`,
        sub: [v.aerolinea, v.numeroVuelo, v.terminalPuerta && `Terminal/puerta ${v.terminalPuerta}`].filter(Boolean).join(' · ')
      });
    }
  }
  for (const t of trenesDe(e.id)) {
    if (delDia(t.fechaHoraSalida)) {
      lista.push({
        minutos: t.fechaHoraSalida.getHours() * 60 + t.fechaHoraSalida.getMinutes(),
        hora: hora(t.fechaHoraSalida), icono: '🚂',
        titulo: `Tren ${t.estacionOrigen} → ${t.estacionDestino}`,
        sub: [t.operadora, t.localizador && `Localizador ${t.localizador}`].filter(Boolean).join(' · ')
      });
    }
  }
  for (const a of alojamientosDe(e.id)) {
    if (delDia(a.entrada)) {
      lista.push({ minutos: a.entrada.getHours() * 60 + a.entrada.getMinutes(), hora: hora(a.entrada), icono: '🛏️', titulo: `Entrada: ${a.nombre || 'alojamiento'}`, sub: a.direccion || '', mapa: a.direccion });
    }
    if (delDia(a.salida)) {
      lista.push({ minutos: a.salida.getHours() * 60 + a.salida.getMinutes(), hora: hora(a.salida), icono: '🧳', titulo: `Salida: ${a.nombre || 'alojamiento'}`, sub: '' });
    }
  }
  for (const en of entradasDe(e.id)) {
    if (en.conFecha && delDia(en.fecha)) {
      lista.push({
        minutos: en.conHora ? en.fecha.getHours() * 60 + en.fecha.getMinutes() : 9999,
        hora: en.conHora ? hora(en.fecha) : '', icono: tipoEntrada(en.tipo)[1],
        titulo: nombreEntrada(en), sub: en.direccion || '', mapa: en.direccion
      });
    }
  }
  for (const c of cochesDe(e.id)) {
    if (delDia(c.recogida)) {
      lista.push({ minutos: c.recogida.getHours() * 60 + c.recogida.getMinutes(), hora: hora(c.recogida), icono: '🚗', titulo: `Recoger el coche${c.empresa ? ` (${c.empresa})` : ''}`, sub: c.lugarRecogida || '' });
    }
    if (delDia(c.devolucion)) {
      lista.push({ minutos: c.devolucion.getHours() * 60 + c.devolucion.getMinutes(), hora: hora(c.devolucion), icono: '🔑', titulo: `Devolver el coche${c.empresa ? ` (${c.empresa})` : ''}`, sub: c.mismoSitio ? (c.lugarRecogida || '') : (c.lugarDevolucion || '') });
    }
  }
  return lista;
}

function filaActividad(a) {
  const url = enlaceSeguro(a.urlSitio);
  const sitio = a.direccion || '';
  const etiquetaHora = a.todoElDia ? 'Todo el día' : a.hora ? hora(a.hora) : '';
  const valoracion = a.estrellas > 0 ? ` · ${'★'.repeat(a.estrellas)}` : '';
  // Empresa: una reunión lleva 💼 y «Reunión · 👤 contacto · 📝 notas».
  const reunion = esEmpresa() && a.esReunion;
  const extra = esEmpresa()
    ? [reunion ? 'Reunión' : '', a.contacto ? `👤 ${a.contacto}` : '', a.notas ? `📝 ${a.notas}` : ''].filter(Boolean).join(' · ')
    : '';
  return `
    <div class="fila ${a.completada ? 'hecha' : ''}">
      <input type="checkbox" ${a.completada ? 'checked' : ''} data-cambio="planHecho" data-id="${esc(a.id)}" title="Hecho">
      <div class="cuerpo pulsable" data-accion="planEditar" data-id="${esc(a.id)}" style="cursor:pointer">
        <div class="titulo">${reunion ? '💼 ' : ''}${esc(a.nombreSitio || 'Plan sin nombre')}</div>
        <div class="sub">${esc(etiquetaHora)}${etiquetaHora && sitio ? ' · ' : ''}${esc(sitio)}${valoracion}</div>
        ${extra ? `<div class="sub">${esc(extra)}</div>` : ''}
      </div>
      ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="Abrir enlace">🔗</a>` : ''}
      ${a.latitud != null && a.longitud != null
        ? `<a href="${esc(urlMapa(`${a.latitud},${a.longitud}`))}" target="_blank" rel="noopener noreferrer" title="Ver en el mapa">📍</a>`
        : ''}
    </div>`;
}

function filaReserva(r) {
  return `
    <div class="fila">
      <div class="icono">${esc(r.icono)}</div>
      <div class="cuerpo">
        <div class="titulo">${esc(r.titulo)}</div>
        <div class="sub">${esc(r.hora)}${r.hora && r.sub ? ' · ' : ''}${esc(r.sub)}</div>
      </div>
      ${r.mapa ? `<a href="${esc(urlMapa(r.mapa))}" target="_blank" rel="noopener noreferrer" title="Ver en el mapa">📍</a>` : ''}
    </div>`;
}

// ----- Mapa del día (como VistaMapaDia.swift) ---------------------------------------------
// Los planes del día como puntos numerados en orden, unidos por una línea. La posición
// de cada plan la busca el iPhone por su nombre y la guarda en la nube.

const mapasAbiertos = new Set();      // "<escapada>-<día>" con el mapa desplegado

function puntosDia(planes) {
  const puntos = [];
  for (const a of planes) {
    if (a.latitud == null || a.longitud == null) continue;
    puntos.push({
      lat: a.latitud, lon: a.longitud, etiqueta: String(puntos.length + 1),
      titulo: `${puntos.length + 1}. ${a.nombreSitio}`, sub: a.direccion || '',
      color: a.completada ? '#34c759' : '#ff6b4a'
    });
  }
  return puntos;
}

function htmlFilaMapaDia(e, dia, planes) {
  const puntos = puntosDia(planes);
  if (!puntos.length) return '';
  const abierto = mapasAbiertos.has(`${e.id}-${dia}`);
  return `
    <div class="fila">
      <button class="enlace" data-accion="mapaDia" data-clave="${esc(`${e.id}-${dia}`)}">🗺️ ${abierto ? 'Ocultar el mapa' : 'Ver el mapa del día'} (${puntos.length} ${puntos.length === 1 ? 'sitio' : 'sitios'})</button>
      <span style="flex:1"></span>
      <a href="${esc(urlRutaGoogle(puntos))}" target="_blank" rel="noopener noreferrer" style="font-size:14px">${puntos.length > 1 ? 'Ruta en Google Maps' : 'Ver en Google Maps'} ↗</a>
    </div>`;
}

function htmlMapaDia(e, dia, planes) {
  const puntos = puntosDia(planes);
  if (!puntos.length) return '';
  return `<div class="tarjeta" style="padding:0;overflow:hidden;margin-top:8px">${htmlMapa(`dia-${e.id}-${dia}`, puntos, { alto: 260, linea: true, zoom: 15 })}</div>
    <p class="nota">Los números siguen el orden del plan. Los sitios los sitúa el iPhone buscando su nombre; los planes sin sitio no salen.</p>`;
}

/** Botones del día de hoy: «¿Y ahora qué?» y «Necesito…» (yAhoraQue.js y necesito.js). */
function htmlHerramientasHoy(e) {
  const ruta = `#/e/${encodeURIComponent(e.id)}`;
  const cosas = [['bano', '🚻', 'Baño'], ['farmacia', '💊', 'Farmacia'], ['cajero', '🏧', 'Cajero'], ['supermercado', '🛒', 'Súper'], ['consigna', '🧳', 'Consigna']];
  return `
    <div class="lista" style="margin-bottom:10px">
      <a class="fila pulsable" href="${ruta}/yahoraque" style="color:inherit;text-decoration:none">
        <div class="icono" style="font-size:24px">🎲</div>
        <div class="cuerpo"><div class="titulo" style="font-weight:700">¿Y ahora qué?</div>
          <div class="sub">Sitios cerca de vosotros que no tenéis ni en la lista ni en el plan</div></div>
        <div class="derecha">›</div>
      </a>
      <div class="fila" style="display:block">
        <div class="titulo" style="font-weight:700;margin-bottom:6px">Necesito…</div>
        <div class="botones-necesito">${cosas.map(([id, emoji, texto]) =>
          `<a href="${ruta}/necesito/${id}"><span>${emoji}</span>${texto}</a>`).join('')}</div>
      </div>
    </div>`;
}

// ----- Pestaña Plan («revista») -----------------------------------------------------------

const vistaElegida = {};      // escapada -> 'horario' | 'lista' (en este navegador, mientras está abierto)
const diaMapa = {};           // escapada -> día que se ve en el mapa grande (0 = todos)

export function pintar(e) {
  const hoy = diaDelViaje(e, new Date());
  const vista = vistaElegida[e.id] || (window.innerWidth < 760 ? 'lista' : 'horario');
  const actividades = actividadesDe(e.id);

  let html = cabeceraSeccion('La escapada de un vistazo', 'Línea de tiempo', '', { primera: true });
  html += lineaTiempo.pintar(e);

  const selector = `
    <div class="segmentado" style="margin:0">
      <button type="button" class="${vista === 'horario' ? 'activa' : ''}" data-accion="planVista" data-escapada="${esc(e.id)}" data-valor="horario">🗓️ Horario</button>
      <button type="button" class="${vista === 'lista' ? 'activa' : ''}" data-accion="planVista" data-escapada="${esc(e.id)}" data-valor="lista">☰ Lista</button>
    </div>`;
  html += cabeceraSeccion('Día a día', 'El plan', selector);
  if (hoy && vista === 'horario') html += htmlHerramientasHoyAncho(e);
  html += vista === 'horario' ? horario.pintar(e) : pintarLista(e);

  // Planes de días que ya no existen (si se acortó el viaje): se pueden arrastrar a un día.
  const dias = totalDias(e);
  const fuera = actividades.filter((a) => a.dia < 1 || a.dia > dias);
  if (fuera.length) {
    html += cabeceraSeccion('Fuera de las fechas del viaje', `${fuera.length} ${fuera.length === 1 ? 'plan' : 'planes'} sin día`, '',
      { nota: vista === 'horario' ? 'Son de días que ya no están en el viaje: arrastradlos a un día del horario o tocadlos para cambiarlos.' : 'Son de días que ya no están en el viaje. Tocadlos para pasarlos a otro día.' });
    html += vista === 'horario'
      ? `<div class="tarjeta" style="display:flex;flex-wrap:wrap;gap:8px">${fuera.map((a) => `
          <div class="chip-plan" style="--color:#7a8699" draggable="true" data-arrastre="plan" data-id="${esc(a.id)}"
            data-escapada="${esc(e.id)}" data-accion="planEditar">Día ${a.dia} · ${esc(a.nombreSitio || 'Plan')}</div>`).join('')}</div>`
      : `<div class="lista">${fuera.map(filaActividad).join('')}</div>`;
  }

  html += htmlMapaViaje(e, actividades);
  return html;
}

/** Hoy (durante el viaje): «¿Y ahora qué?» y «Necesito…» en una fila, encima del horario. */
function htmlHerramientasHoyAncho(e) {
  const ruta = `#/e/${encodeURIComponent(e.id)}`;
  const cosas = [['bano', '🚻', 'Baño'], ['farmacia', '💊', 'Farmacia'], ['cajero', '🏧', 'Cajero'], ['supermercado', '🛒', 'Súper'], ['consigna', '🧳', 'Consigna']];
  return `
    <div class="hoy-herramientas">
      <div class="lista"><a class="fila pulsable" href="${ruta}/yahoraque" style="color:inherit;text-decoration:none;height:100%">
        <div class="icono" style="font-size:26px">🎲</div>
        <div class="cuerpo"><div class="titulo" style="font-weight:700">¿Y ahora qué?</div>
          <div class="sub">Sitios cerca que no tenéis ni en la lista ni en el plan</div></div>
        <div class="derecha">›</div>
      </a></div>
      <div class="lista"><div class="fila" style="display:block">
        <div class="titulo" style="font-weight:700;margin-bottom:6px">Necesito…</div>
        <div class="botones-necesito">${cosas.map(([id, emoji, texto]) =>
          `<a href="${ruta}/necesito/${id}"><span>${emoji}</span>${texto}</a>`).join('')}</div>
      </div></div>
    </div>`;
}

/** El mapa grande del viaje: los planes situados de cada día, en el color del día. */
function htmlMapaViaje(e, actividades) {
  const situados = actividades.filter((a) => a.latitud != null && a.longitud != null && a.dia >= 1 && a.dia <= totalDias(e));
  if (!situados.length) return '';
  const diasConPlanes = [...new Set(situados.map((a) => a.dia))].sort((a, b) => a - b);
  const elegido = diasConPlanes.includes(diaMapa[e.id]) ? diaMapa[e.id] : 0;
  const visibles = situados.filter((a) => !elegido || a.dia === elegido)
    .sort((a, b) => a.dia - b.dia || ordenPlan(a, b));
  const contador = {};
  const puntos = visibles.map((a) => {
    contador[a.dia] = (contador[a.dia] || 0) + 1;
    return {
      lat: a.latitud, lon: a.longitud,
      etiqueta: elegido ? String(contador[a.dia]) : String(a.dia),
      titulo: `Día ${a.dia} · ${a.nombreSitio}`,
      sub: [a.hora && !a.todoElDia ? hora(a.hora) : '', a.direccion || ''].filter(Boolean).join(' · '),
      color: a.completada ? '#2f9e58' : colorDia(a.dia)
    };
  });
  const filtro = `
    <div class="filtro-dias">
      <button class="mini ${elegido ? '' : 'activa'}" data-accion="planMapaDia" data-escapada="${esc(e.id)}" data-dia="0">Todos</button>
      ${diasConPlanes.map((d) => `<button class="mini ${elegido === d ? 'activa' : ''}" style="--color:${colorDia(d)}" data-accion="planMapaDia" data-escapada="${esc(e.id)}" data-dia="${d}">Día ${d}</button>`).join('')}
    </div>`;
  return cabeceraSeccion('Dónde está cada cosa', 'El mapa del viaje',
    elegido && puntos.length ? `<a class="boton" href="${esc(urlRutaGoogle(puntos))}" target="_blank" rel="noopener noreferrer">${puntos.length > 1 ? 'Ruta del día en Google Maps' : 'Ver en Google Maps'} ↗</a>` : '')
    + filtro
    + `<div class="tarjeta" style="padding:0;overflow:hidden">${htmlMapa(`viaje-${e.id}-${elegido}`, puntos, { alto: 480, linea: !!elegido, zoom: 15 })}</div>
      <p class="nota">${elegido ? 'Los números siguen el orden del plan de ese día.' : 'Cada número es el día del plan. Elegid un día para ver su ruta.'} Los sitios los sitúa el iPhone buscando su nombre (o vienen de las ideas); los planes sin sitio no salen.</p>`;
}

/** La lista de siempre: cada día con sus reservas y sus planes. */
function pintarLista(e) {
  cargarFestivos(e);
  const actividades = actividadesDe(e.id);
  const dias = totalDias(e);
  const hoy = diaDelViaje(e, new Date());
  let html = '';
  for (let dia = 1; dia <= dias; dia++) {
    const fecha = fechaParaDia(e, dia);
    const planes = actividades.filter((a) => a.dia === dia).sort(ordenPlan);
    const reservas = eventosReservas(e, dia).sort((a, b) => a.minutos - b.minutos);
    const hechos = planes.filter((a) => a.completada).length;

    html += `<h2>Día ${dia} · ${esc(fechaLarga(fecha))} ${dia === hoy ? '<span class="chip verde">Hoy</span>' : ''}
      ${planes.length ? `<span style="float:right;text-transform:none">${hechos}/${planes.length}</span>` : ''}</h2>`;
    // Hoy: «¿Y ahora qué?» y «Necesito…» (4ª tanda), como en el iPhone.
    if (dia === hoy) html += htmlHerramientasHoy(e);
    html += '<div class="lista">';
    // Festivo en el destino ese día (festivos.js), como en el iPhone.
    const festivo = festivoDe(e.paisCodigo, fecha);
    if (festivo) {
      html += `<div class="fila"><div class="icono">🎉</div><div class="cuerpo">
        <div class="titulo" style="font-weight:600">Festivo en ${esc(nombrePais(e.paisCodigo))}: ${esc(nombreFestivo(festivo))}</div>
        <div class="sub">${esRegional(festivo)
          ? `Solo en algunas regiones (${esc(festivo.localName)}). Mirad si afecta a vuestra zona.`
          : `${esc(festivo.localName)}. Muchos museos, tiendas y oficinas pueden cerrar o abrir con otro horario.`}</div>
      </div></div>`;
    }
    html += reservas.map(filaReserva).join('');
    html += planes.map(filaActividad).join('');
    html += `
      <div class="fila">
        <div class="en-linea" style="flex:1">
          <input type="text" id="plan-nuevo-${dia}" data-conservar placeholder="Añadir un plan…" data-enter="planAnadir" data-dia="${dia}" data-escapada="${esc(e.id)}">
          <button class="mini" data-accion="planAnadir" data-dia="${dia}" data-escapada="${esc(e.id)}">Añadir</button>
        </div>
      </div>`;
    html += htmlFilaMapaDia(e, dia, planes);
    html += '</div>';
    if (mapasAbiertos.has(`${e.id}-${dia}`)) html += htmlMapaDia(e, dia, planes);
  }
  // Los planes de fuera de las fechas los pinta `pintar` (en las dos vistas).
  return `<div class="lectura">${html}</div>`;
}

// ----- Formulario de un plan -----------------------------------------------------------

function abrirPlan(a, e) {
  const opcionesDia = [];
  for (let d = 1; d <= totalDias(e); d++) opcionesDia.push([String(d), `Día ${d} · ${diaSemana(fechaParaDia(e, d))}`]);
  if (a.dia < 1 || a.dia > totalDias(e)) opcionesDia.unshift([String(a.dia), `Día ${a.dia} (fuera del viaje)`]);

  abrirFormulario({
    titulo: 'Plan',
    campos: [
      { id: 'nombreSitio', etiqueta: 'Qué', tipo: 'texto', valor: a.nombreSitio },
      { id: 'dia', etiqueta: 'Día', tipo: 'select', valor: String(a.dia), opciones: opcionesDia },
      { id: 'todoElDia', etiqueta: 'Ocupa todo el día', tipo: 'check', valor: a.todoElDia },
      { id: 'hora', etiqueta: 'Hora (opcional)', tipo: 'hora', valor: a.hora || '', si: (v) => !v.todoElDia },
      { id: 'urlSitio', etiqueta: 'Enlace (web, reserva, Google Maps…)', tipo: 'url', valor: a.urlSitio },
      { id: 'completada', etiqueta: 'Hecho', tipo: 'check', valor: a.completada },
      // Agenda de empresa: reuniones con su contacto y notas (como en el iPhone).
      ...(esEmpresa() ? [
        { id: 'esReunion', etiqueta: '💼 Es una reunión', tipo: 'check', valor: !!a.esReunion },
        { id: 'contacto', etiqueta: 'Contacto (nombre, teléfono o correo)', tipo: 'texto', valor: a.contacto || '' },
        { id: 'notas', etiqueta: 'Notas', tipo: 'area', valor: a.notas || '' }
      ] : [])
    ],
    alGuardar(v) {
      if (!v.nombreSitio) return 'Escribe qué vais a hacer.';
      const dia = Number(v.dia);
      const campos = {
        nombreSitio: v.nombreSitio, dia, todoElDia: v.todoElDia,
        urlSitio: v.urlSitio || '', completada: v.completada
      };
      if (esEmpresa()) {
        campos.esReunion = !!v.esReunion;
        campos.contacto = v.contacto || '';
        campos.notas = v.notas || '';
      }
      if (dia !== a.dia) campos.grupoDias = '';
      if (!v.todoElDia && v.hora) {
        const [hh, mm] = v.hora.split(':').map(Number);
        const h = new Date(); h.setHours(hh, mm, 0, 0);
        campos.hora = combinando(fechaParaDia(e, dia), h);
        cambiar('actividades', a.id, campos);
      } else {
        cambiar('actividades', a.id, campos);
        if (a.hora) quitarCampos('actividades', a.id, ['hora']);
      }
    },
    alBorrar() {
      if (!confirmar(`¿Borrar «${a.nombreSitio}» del plan?`)) return false;
      borrarConDeshacer('actividades', a.id, 'Plan borrado');
    },
    textoBorrar: 'Borrar plan'
  });
}

/**
 * Pasa algo (una idea, una opción…) al Plan del día que se elija. Si ya estaba en el
 * Plan con el mismo nombre, solo lo cambia de día (como PasarAlPlan.swift).
 */
export async function pasarAlPlan(e, { texto, enlace = '', latitud, longitud, direccion = '' }) {
  const existente = actividadesDe(e.id).find((a) => normalizarTexto(a.nombreSitio) === normalizarTexto(texto));
  const hoy = diaDelViaje(e, new Date());
  const opciones = [];
  for (let d = 1; d <= totalDias(e); d++) {
    opciones.push({ texto: `Día ${d} · ${diaSemana(fechaParaDia(e, d))}${hoy === d ? ' (hoy)' : ''}${existente?.dia === d ? ' ✓' : ''}`, valor: d });
  }
  const dia = await elegir({ titulo: '¿Qué día?', mensaje: `«${texto}» pasará al Plan de ese día.`, opciones });
  if (!dia) return;
  if (existente) {
    if (existente.dia !== dia) cambiar('actividades', existente.id, { dia, grupoDias: '' });
  } else {
    const a = nuevaActividad(e.id, dia, texto);
    a.urlSitio = enlace || '';
    if (latitud != null && longitud != null) {
      // Ya se sabe dónde está: no hace falta buscarlo por el nombre.
      a.latitud = latitud;
      a.longitud = longitud;
      a.ubicacionBuscada = true;
      a.direccion = direccion || '';
    }
    guardar('actividades', a);
  }
  aviso(`📅 Al Plan del día ${dia}`);
}

export const acciones = {
  ...horario.acciones,
  planVista(el) {
    vistaElegida[el.dataset.escapada] = el.dataset.valor;
    window.dispatchEvent(new Event('escapadas:repintar'));
  },
  planMapaDia(el) {
    diaMapa[el.dataset.escapada] = Number(el.dataset.dia);
    window.dispatchEvent(new Event('escapadas:repintar'));
  },
  mapaDia(el) {
    const clave = el.dataset.clave;
    if (mapasAbiertos.has(clave)) mapasAbiertos.delete(clave);
    else mapasAbiertos.add(clave);
    window.dispatchEvent(new Event('escapadas:repintar'));
  },
  planAnadir(el) {
    const dia = Number(el.dataset.dia);
    const input = document.getElementById(`plan-nuevo-${dia}`);
    const texto = recortado(input?.value);
    if (!texto) return input?.focus();
    guardar('actividades', nuevaActividad(el.dataset.escapada, dia, texto));
    input.value = '';
    input.focus();
  },
  planHecho(el) {
    cambiar('actividades', el.dataset.id, { completada: el.checked });
  },
  planEditar(el) {
    const a = nube.datos.actividades.find((x) => x.id === el.dataset.id);
    const e = a && nube.datos.escapadas.find((x) => x.id === a.escapadaId);
    if (a && e) abrirPlan(a, e);
  }
};
