// ============================================================================
// RESERVAS: vuelos, trenes, alojamientos, entradas y tours, y coches de alquiler
// (como VistaReservas.swift). Los coches se ven aquí; se editan en el iPhone.
// ============================================================================

import {
  nube, vuelosDe, trenesDe, alojamientosDe, entradasDe, cochesDe, gastoDeReserva,
  guardar, cambiar, borrarReserva
} from '../nube.js';
import { esc, hora, diaSemana, fechaCorta, dinero, enlaceSeguro, urlMapa, inicioDelDia, combinando } from '../util.js';
import {
  nuevoVuelo, nuevoTren, nuevoAlojamiento, nuevaEntrada, TIPOS_ENTRADA, tipoEntrada, nombreEntrada
} from '../modelos.js';
import { abrirFormulario, confirmar } from '../ui.js';
import { sesion } from '../sesion.js';
import { vacio } from './comunes.js';

const precio = (id) => {
  const g = gastoDeReserva(id);
  return g ? ` · ${dinero(g.importe)}` : '';
};

const enlaceExterno = (url, texto = '🔗') => {
  const u = enlaceSeguro(url);
  return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" title="Abrir la reserva">${texto}</a>` : '';
};

function seccion(titulo, accionNueva, escapadaId, filas, textoVacio) {
  return `
    <h2>${titulo}</h2>
    <div class="lista">
      ${filas.length ? filas.join('') : vacio(textoVacio)}
      <div class="fila"><button class="enlace" data-accion="${accionNueva}" data-escapada="${esc(escapadaId)}">＋ Añadir</button></div>
    </div>`;
}

export function pintar(e) {
  const vuelos = vuelosDe(e.id).map((v) => `
    <div class="fila pulsable" data-accion="editarVuelo" data-id="${esc(v.id)}">
      <div class="icono">✈️</div>
      <div class="cuerpo">
        <div class="titulo">${esc(v.trayecto)} · ${esc(v.origen)} → ${esc(v.destino)}</div>
        <div class="sub">${esc(diaSemana(v.fechaHoraSalida))}, ${esc(hora(v.fechaHoraSalida, v.zonaSalida))} – ${esc(hora(v.fechaHoraLlegada, v.zonaLlegada))}
          ${v.aerolinea || v.numeroVuelo ? ` · ${esc([v.aerolinea, v.numeroVuelo].filter(Boolean).join(' '))}` : ''}${esc(precio(v.id))}</div>
        ${v.localizador || v.asiento ? `<div class="sub">${v.localizador ? `Localizador <b>${esc(v.localizador)}</b>` : ''}${v.localizador && v.asiento ? ' · ' : ''}${v.asiento ? `Asiento ${esc(v.asiento)}` : ''}</div>` : ''}
      </div>
      ${enlaceExterno(v.urlReserva)}
    </div>`);

  const trenes = trenesDe(e.id).map((t) => `
    <div class="fila pulsable" data-accion="editarTren" data-id="${esc(t.id)}">
      <div class="icono">🚂</div>
      <div class="cuerpo">
        <div class="titulo">${esc(t.trayecto)} · ${esc(t.estacionOrigen)} → ${esc(t.estacionDestino)}</div>
        <div class="sub">${esc(diaSemana(t.fechaHoraSalida))}, ${esc(hora(t.fechaHoraSalida))} – ${esc(hora(t.fechaHoraLlegada))} · ${esc(t.operadora)}${esc(precio(t.id))}</div>
        ${t.localizador ? `<div class="sub">Localizador <b>${esc(t.localizador)}</b></div>` : ''}
      </div>
      ${enlaceExterno(t.urlReserva)}
    </div>`);

  const alojamientos = alojamientosDe(e.id).map((a) => `
    <div class="fila pulsable" data-accion="editarAlojamiento" data-id="${esc(a.id)}">
      <div class="icono">🛏️</div>
      <div class="cuerpo">
        <div class="titulo">${esc(a.nombre || 'Alojamiento')}</div>
        <div class="sub">${esc(fechaCorta(a.entrada))} ${esc(hora(a.entrada))} → ${esc(fechaCorta(a.salida))} ${esc(hora(a.salida))}${esc(precio(a.id))}</div>
        ${a.direccion ? `<div class="sub">${esc(a.direccion)}</div>` : ''}
        ${a.codigoReserva ? `<div class="sub">Reserva <b>${esc(a.codigoReserva)}</b></div>` : ''}
      </div>
      ${a.direccion ? `<a href="${esc(urlMapa(a.direccion))}" target="_blank" rel="noopener noreferrer" title="Ver en el mapa">📍</a>` : ''}
      ${enlaceExterno(a.urlReserva)}
    </div>`);

  const entradas = entradasDe(e.id).map((en) => `
    <div class="fila pulsable" data-accion="editarEntrada" data-id="${esc(en.id)}">
      <div class="icono">${tipoEntrada(en.tipo)[1]}</div>
      <div class="cuerpo">
        <div class="titulo">${esc(nombreEntrada(en))}</div>
        <div class="sub">${en.conFecha ? `${esc(diaSemana(en.fecha))}${en.conHora ? `, ${esc(hora(en.fecha))}` : ''}` : 'Fecha abierta'}${en.direccion ? ` · ${esc(en.direccion)}` : ''}${esc(precio(en.id))}</div>
        ${en.localizador ? `<div class="sub">Localizador <b>${esc(en.localizador)}</b></div>` : ''}
      </div>
      ${enlaceExterno(en.urlReserva)}
    </div>`);

  const coches = cochesDe(e.id).map((c) => `
    <div class="fila">
      <div class="icono">🚗</div>
      <div class="cuerpo">
        <div class="titulo">${esc(c.empresa || 'Coche de alquiler')}${c.modelo ? ` · ${esc(c.modelo)}` : ''}</div>
        <div class="sub">Recogida: ${esc(diaSemana(c.recogida))}, ${esc(hora(c.recogida))}${c.lugarRecogida ? ` · ${esc(c.lugarRecogida)}` : ''}</div>
        <div class="sub">Devolución: ${esc(diaSemana(c.devolucion))}, ${esc(hora(c.devolucion))}${!c.mismoSitio && c.lugarDevolucion ? ` · ${esc(c.lugarDevolucion)}` : ''}${esc(precio(c.id))}</div>
        ${c.localizador ? `<div class="sub">Localizador <b>${esc(c.localizador)}</b>${c.matricula ? ` · Matrícula ${esc(c.matricula)}` : ''}</div>` : ''}
      </div>
      ${enlaceExterno(c.urlReserva)}
    </div>`);

  return seccion('✈️ Vuelos', 'nuevoVuelo', e.id, vuelos, 'Sin vuelos')
    + seccion('🚂 Trenes', 'nuevoTren', e.id, trenes, 'Sin trenes')
    + seccion('🛏️ Alojamientos', 'nuevoAlojamiento', e.id, alojamientos, 'Sin alojamiento')
    + seccion('🎟️ Entradas y tours', 'nuevaEntrada', e.id, entradas, 'Sin entradas')
    + (coches.length ? `<h2>🚗 Coches de alquiler</h2><div class="lista">${coches.join('')}</div>
        <p class="nota">Los coches de alquiler se añaden y se editan desde el iPhone.</p>` : '')
    + '<p class="nota">El precio de cada reserva, sus billetes y los vuelos con búsqueda automática se gestionan desde el iPhone.</p>';
}

// ----- Formularios ----------------------------------------------------------------------

const escapadaDe = (id) => nube.datos.escapadas.find((x) => x.id === id);
const borrarCon = (coleccion, id, texto) => () => {
  if (!confirmar(`¿Borrar ${texto}? También se borran sus billetes y su precio en Gastos.`)) return false;
  borrarReserva(coleccion, id);
};

function abrirVuelo(v, nuevo) {
  abrirFormulario({
    titulo: nuevo ? 'Nuevo vuelo' : 'Vuelo',
    campos: [
      { id: 'trayecto', etiqueta: 'Trayecto', tipo: 'select', valor: v.trayecto, opciones: [['Ida', 'Ida'], ['Vuelta', 'Vuelta'], ['Escala', 'Escala']] },
      { id: 'origen', etiqueta: 'Origen (código, ej: MAD)', tipo: 'texto', valor: v.origen },
      { id: 'destino', etiqueta: 'Destino (código, ej: FCO)', tipo: 'texto', valor: v.destino },
      { id: 'fechaHoraSalida', etiqueta: v.zonaSalida ? `Salida (hora de ${v.zonaSalida})` : 'Salida', tipo: 'fechahora', valor: v.fechaHoraSalida, zona: v.zonaSalida },
      { id: 'fechaHoraLlegada', etiqueta: v.zonaLlegada ? `Llegada (hora de ${v.zonaLlegada})` : 'Llegada', tipo: 'fechahora', valor: v.fechaHoraLlegada, zona: v.zonaLlegada },
      { id: 'aerolinea', etiqueta: 'Aerolínea', tipo: 'texto', valor: v.aerolinea },
      { id: 'numeroVuelo', etiqueta: 'Número de vuelo', tipo: 'texto', valor: v.numeroVuelo, placeholder: 'Ej: IB3234' },
      { id: 'localizador', etiqueta: 'Localizador', tipo: 'texto', valor: v.localizador },
      { id: 'terminalPuerta', etiqueta: 'Terminal / puerta', tipo: 'texto', valor: v.terminalPuerta },
      { id: 'asiento', etiqueta: 'Asientos', tipo: 'texto', valor: v.asiento },
      { id: 'urlReserva', etiqueta: 'Enlace de la reserva', tipo: 'url', valor: v.urlReserva }
    ],
    alGuardar(x) {
      if (!x.origen || !x.destino) return 'Pon el origen y el destino.';
      if (!x.fechaHoraSalida || !x.fechaHoraLlegada) return 'Pon la salida y la llegada.';
      const campos = { ...x, origen: x.origen.toUpperCase(), destino: x.destino.toUpperCase() };
      if (nuevo) guardar('vuelos', { ...v, ...campos });
      else cambiar('vuelos', v.id, campos);
      const e = escapadaDe(v.escapadaId);
      if (e && !e.tieneVuelos) cambiar('escapadas', e.id, { tieneVuelos: true });
    },
    alBorrar: nuevo ? null : borrarCon('vuelos', v.id, 'este vuelo')
  });
}

function abrirTren(t, nuevo) {
  abrirFormulario({
    titulo: nuevo ? 'Nuevo tren' : 'Tren',
    campos: [
      { id: 'trayecto', etiqueta: 'Trayecto', tipo: 'select', valor: t.trayecto, opciones: [['Ida', 'Ida'], ['Vuelta', 'Vuelta']] },
      { id: 'operadora', etiqueta: 'Compañía', tipo: 'select', valor: t.operadora, opciones: [['Renfe', 'Renfe'], ['Iryo', 'Iryo'], ['Ouigo', 'Ouigo'], ['Otra', 'Otra']] },
      { id: 'estacionOrigen', etiqueta: 'Estación de salida', tipo: 'texto', valor: t.estacionOrigen },
      { id: 'estacionDestino', etiqueta: 'Estación de llegada', tipo: 'texto', valor: t.estacionDestino },
      { id: 'fechaHoraSalida', etiqueta: 'Salida', tipo: 'fechahora', valor: t.fechaHoraSalida },
      { id: 'fechaHoraLlegada', etiqueta: 'Llegada', tipo: 'fechahora', valor: t.fechaHoraLlegada },
      { id: 'localizador', etiqueta: 'Localizador', tipo: 'texto', valor: t.localizador },
      { id: 'urlReserva', etiqueta: 'Enlace de la reserva', tipo: 'url', valor: t.urlReserva }
    ],
    alGuardar(x) {
      if (!x.estacionOrigen || !x.estacionDestino) return 'Pon las dos estaciones.';
      if (!x.fechaHoraSalida || !x.fechaHoraLlegada) return 'Pon la salida y la llegada.';
      if (nuevo) guardar('trenes', { ...t, ...x });
      else cambiar('trenes', t.id, x);
      const e = escapadaDe(t.escapadaId);
      if (e && !e.tieneTrenes) cambiar('escapadas', e.id, { tieneTrenes: true });
    },
    alBorrar: nuevo ? null : borrarCon('trenes', t.id, 'este tren')
  });
}

function abrirAlojamiento(a, nuevo) {
  abrirFormulario({
    titulo: nuevo ? 'Nuevo alojamiento' : 'Alojamiento',
    campos: [
      { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto', valor: a.nombre, placeholder: 'Ej: Hotel Artemide' },
      { id: 'direccion', etiqueta: 'Dirección', tipo: 'texto', valor: a.direccion },
      { id: 'entrada', etiqueta: 'Entrada (check-in)', tipo: 'fechahora', valor: a.entrada },
      { id: 'salida', etiqueta: 'Salida (check-out)', tipo: 'fechahora', valor: a.salida },
      { id: 'codigoReserva', etiqueta: 'Código de reserva', tipo: 'texto', valor: a.codigoReserva },
      { id: 'urlReserva', etiqueta: 'Enlace de la reserva', tipo: 'url', valor: a.urlReserva }
    ],
    alGuardar(x) {
      if (!x.entrada || !x.salida) return 'Pon la entrada y la salida.';
      if (x.salida < x.entrada) return 'La salida es anterior a la entrada.';
      if (nuevo) guardar('alojamientos', { ...a, ...x });
      else cambiar('alojamientos', a.id, x);
    },
    alBorrar: nuevo ? null : borrarCon('alojamientos', a.id, 'este alojamiento')
  });
}

function abrirEntrada(en, nuevo) {
  abrirFormulario({
    titulo: nuevo ? 'Nueva entrada o tour' : 'Entrada o tour',
    campos: [
      { id: 'tipo', etiqueta: 'Tipo', tipo: 'select', valor: en.tipo, opciones: TIPOS_ENTRADA.map(([v, emoji, t]) => [v, `${emoji} ${t}`]) },
      { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto', valor: en.nombre, placeholder: 'Ej: Museos Vaticanos' },
      { id: 'conFecha', etiqueta: 'Tiene día fijo', tipo: 'check', valor: en.conFecha, ayuda: 'Desmárcalo si la entrada sirve cualquier día (fecha abierta).' },
      { id: 'fecha', etiqueta: 'Día', tipo: 'fecha', valor: en.fecha, si: (v) => v.conFecha },
      { id: 'conHora', etiqueta: 'Tiene hora de entrada o de quedada', tipo: 'check', valor: en.conHora, si: (v) => v.conFecha },
      { id: 'hora', etiqueta: 'Hora', tipo: 'hora', valor: en.conHora ? en.fecha : '', si: (v) => v.conFecha && v.conHora },
      { id: 'direccion', etiqueta: 'Dirección o punto de encuentro', tipo: 'texto', valor: en.direccion },
      { id: 'localizador', etiqueta: 'Localizador', tipo: 'texto', valor: en.localizador },
      { id: 'urlReserva', etiqueta: 'Enlace de la reserva', tipo: 'url', valor: en.urlReserva },
      { id: 'notas', etiqueta: 'Notas', tipo: 'area', valor: en.notas }
    ],
    alGuardar(x) {
      const conFecha = !!x.conFecha;
      const conHora = conFecha && !!x.conHora && !!x.hora;
      let fecha = en.fecha;
      if (conFecha) {
        if (!x.fecha) return 'Elige el día.';
        fecha = inicioDelDia(x.fecha);
        if (conHora) {
          const [hh, mm] = x.hora.split(':').map(Number);
          const h = new Date(); h.setHours(hh, mm, 0, 0);
          fecha = combinando(fecha, h);
        }
      }
      const campos = {
        tipo: x.tipo, nombre: x.nombre, conFecha, conHora, fecha,
        direccion: x.direccion, localizador: x.localizador, urlReserva: x.urlReserva, notas: x.notas
      };
      if (nuevo) guardar('entradas', { ...en, ...campos });
      else cambiar('entradas', en.id, campos);
    },
    alBorrar: nuevo ? null : borrarCon('entradas', en.id, 'esta entrada')
  });
}

function salidaPorDefecto(escapadaId, finalDelViaje = false) {
  const e = escapadaDe(escapadaId);
  const d = new Date(finalDelViaje ? e.fechaFin : e.fechaInicio);
  d.setHours(finalDelViaje ? 11 : 9, 0, 0, 0);
  return d;
}

export const acciones = {
  nuevoVuelo(el) { abrirVuelo(nuevoVuelo(el.dataset.escapada, salidaPorDefecto(el.dataset.escapada)), true); },
  nuevoTren(el) { abrirTren(nuevoTren(el.dataset.escapada, salidaPorDefecto(el.dataset.escapada)), true); },
  nuevoAlojamiento(el) {
    const entrada = salidaPorDefecto(el.dataset.escapada); entrada.setHours(15);
    abrirAlojamiento(nuevoAlojamiento(el.dataset.escapada, entrada, salidaPorDefecto(el.dataset.escapada, true)), true);
  },
  nuevaEntrada(el) { abrirEntrada(nuevaEntrada(el.dataset.escapada, salidaPorDefecto(el.dataset.escapada), sesion.miId), true); },
  editarVuelo(el) { const v = nube.datos.vuelos.find((x) => x.id === el.dataset.id); if (v) abrirVuelo(v, false); },
  editarTren(el) { const t = nube.datos.trenes.find((x) => x.id === el.dataset.id); if (t) abrirTren(t, false); },
  editarAlojamiento(el) { const a = nube.datos.alojamientos.find((x) => x.id === el.dataset.id); if (a) abrirAlojamiento(a, false); },
  editarEntrada(el) { const en = nube.datos.entradas.find((x) => x.id === el.dataset.id); if (en) abrirEntrada(en, false); }
};
