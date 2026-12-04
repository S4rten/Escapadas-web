// ============================================================================
// RESERVAS: vuelos, trenes, alojamientos, entradas y tours, y coches de alquiler
// (como VistaReservas.swift). El precio de cada reserva va a Gastos como un gasto
// enlazado ("reserva-<id>"), igual que en el iPhone (PrecioReserva.swift).
// ============================================================================

import {
  nube, vuelosDe, trenesDe, alojamientosDe, entradasDe, cochesDe, gastoDeReserva,
  guardar, cambiar, borrar, borrarReserva, quitarCampos, repartoEntreVarios, esEmpresa, soyGestor
} from '../nube.js';
import {
  esc, hora, diaSemana, fechaCorta, dinero, enlaceSeguro, urlMapa, inicioDelDia, combinando,
  sumarDias, redondear2, aInputFechaHora, desdeInputFechaHora
} from '../util.js';
import {
  nuevoVuelo, nuevoTren, nuevoAlojamiento, nuevaEntrada, nuevoCoche, nuevoGasto, TIPOS_ENTRADA, tipoEntrada,
  nombreEntrada, POLITICAS_COMBUSTIBLE, normalizarTexto
} from '../modelos.js';
import { abrirFormulario, confirmar } from '../ui.js';
import { sesion } from '../sesion.js';
import { vacio } from './comunes.js';
import * as billetes from './billetes.js';

// ----- Precio de las reservas ------------------------------------------------------------

/** " · 120,00 €" o " · 60,00 €/persona" (en Reservas se ve lo de 1 persona). */
const precio = (id) => {
  const g = gastoDeReserva(id);
  if (!g) return '';
  const n = Math.max(1, g.unidades || 1);
  // En un grupo: entre cuántos se reparte (se elige en Gastos).
  // (En empresa no se reparte: cada gasto lo adelanta alguien o lo paga la empresa.)
  const entre = repartoEntreVarios() && !esEmpresa() ? (g.repartoEntre?.length ? ` · entre ${g.repartoEntre.length}` : ' · entre todos') : '';
  return (n > 1 ? ` · ${dinero(g.importeOriginal / n, g.codigoDivisa)}/persona` : ` · ${dinero(g.importeOriginal, g.codigoDivisa)}`) + entre;
};

/** Campos del precio para los formularios de reserva. `sugerido`: el precio que trae una opción. */
function camposPrecio(reservaId, sugerido = 0) {
  const g = gastoDeReserva(reservaId);
  const personas = g ? Math.max(1, g.unidades || 1) : 1;
  const divisa = g?.codigoDivisa || 'EUR';
  const porPersona = g ? redondear2(g.importeOriginal / personas) : sugerido;
  const gente = nube.miembros.length ? nube.miembros : [{ id: sesion.miId, nombre: sesion.miNombre }];
  const conPrecio = (v) => v.precio > 0;
  // Grupo de amigos: solo «¿Quién pagó?» (se reparte entre todos; entre quiénes, en Gastos).
  if (repartoEntreVarios()) {
    return [
      {
        id: 'precio', etiqueta: `💶 Precio por persona en ${divisa} (opcional)`, tipo: 'numero', valor: porPersona || '',
        ayuda: 'Va a Gastos como un gasto más (precio × personas) y cuenta para el presupuesto y las cuentas.'
      },
      { id: 'personas', etiqueta: 'Personas', tipo: 'numero', valor: personas, si: conPrecio },
      {
        id: 'pagadoPorId', etiqueta: '¿Quién pagó?', tipo: 'select', valor: g?.pagadoPorId || sesion.miId, si: conPrecio,
        opciones: gente.map((m) => [m.id, m.id === sesion.miId ? `${m.nombre} (tú)` : m.nombre]),
        ayuda: esEmpresa()
          ? 'Quién lo adelantó. Para marcarlo como pagado con la tarjeta de la empresa, tocad el gasto en Gastos.'
          : 'Se reparte entre todos. Para elegir entre quiénes, tocad el gasto en Gastos.'
      }
    ];
  }
  return [
    {
      id: 'precio', etiqueta: `💶 Precio por persona en ${divisa} (opcional)`, tipo: 'numero', valor: porPersona || '',
      ayuda: 'Va a Gastos como un gasto más (precio × personas) y cuenta para el presupuesto y las cuentas.'
    },
    { id: 'personas', etiqueta: 'Personas', tipo: 'numero', valor: personas, si: conPrecio },
    {
      id: 'pagadoPorId', etiqueta: 'Pagó', tipo: 'select', valor: g?.pagadoPorId || sesion.miId, si: conPrecio,
      opciones: gente.map((m) => [m.id, m.id === sesion.miId ? `${m.nombre} (tú)` : m.nombre])
    },
    {
      id: 'porcentajePagador', etiqueta: 'Parte de quien pagó (%)', tipo: 'numero', valor: g ? g.porcentajePagador : 50, si: conPrecio,
      ayuda: '50 = a medias · 100 = solo de quien paga · 0 = todo de la otra persona.'
    }
  ];
}

/** Separa los campos del precio del resto del formulario. */
function separarPrecio(v) {
  const { precio: p, personas, pagadoPorId, porcentajePagador, ...resto } = v;
  return [resto, { precio: p, personas, pagadoPorId, porcentajePagador }];
}

/** Crea o actualiza el gasto de la reserva; si se quitó el precio, lo borra. */
function guardarPrecio(p, { reservaId, escapadaId, concepto, categoria, fecha }) {
  const existente = gastoDeReserva(reservaId);
  if (!(p.precio > 0)) {
    if (existente) borrar('gastos', existente.id);
    return;
  }
  const personas = Math.max(1, Math.round(p.personas || 1));
  const personasAntes = existente ? Math.max(1, existente.unidades || 1) : 0;
  // Si no se tocó ni el precio ni las personas, se deja el total exacto que había.
  const sinTocar = existente
    && redondear2(existente.importeOriginal / personasAntes) === redondear2(p.precio)
    && personas === personasAntes;
  const total = sinTocar ? existente.importeOriginal : redondear2(p.precio * personas);
  const tasa = existente?.tasaAEuros || 1;
  const pct = Math.min(Math.max(Number.isFinite(p.porcentajePagador) ? p.porcentajePagador : 50, 0), 100);
  const gasto = {
    ...(existente || nuevoGasto(escapadaId, sesion.miId, fecha)),
    id: existente?.id || `reserva-${reservaId}`,
    escapadaId, reservaId, concepto,
    importeOriginal: total, unidades: personas,
    codigoDivisa: existente?.codigoDivisa || 'EUR', tasaAEuros: tasa, importe: total * tasa,
    pagadoPorId: p.pagadoPorId || sesion.miId, porcentajePagador: pct,
    categoria, fecha
  };
  // Empresa: si quien no es gestor cambia importe, quién pagó o personas, vuelve a «pendiente»
  // en la misma escritura (las reglas lo exigen).
  if (esEmpresa() && existente && !soyGestor()
    && (gasto.importe !== existente.importe || gasto.pagadoPorId !== existente.pagadoPorId || gasto.unidades !== existente.unidades)) {
    gasto.aprobacion = '';
  }
  guardar('gastos', gasto);
}

// ----- Pantalla ------------------------------------------------------------------------------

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
        <div style="margin-top:6px">${billetes.htmlBoton(v.id, e.id, `Vuelo ${v.origen} → ${v.destino}`)}</div>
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
        <div style="margin-top:6px">${billetes.htmlBoton(t.id, e.id, `Tren ${t.estacionOrigen} → ${t.estacionDestino}`)}</div>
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
        <div style="margin-top:6px">${billetes.htmlBoton(a.id, e.id, a.nombre || 'Alojamiento')}</div>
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
        <div style="margin-top:6px">${billetes.htmlBoton(en.id, e.id, nombreEntrada(en))}</div>
      </div>
      ${enlaceExterno(en.urlReserva)}
    </div>`);

  const coches = cochesDe(e.id).map((c) => {
    const combustible = POLITICAS_COMBUSTIBLE.find((p) => p[0] === c.combustible);
    return `
    <div class="fila pulsable" data-accion="editarCoche" data-id="${esc(c.id)}">
      <div class="icono">🚗</div>
      <div class="cuerpo">
        <div class="titulo">${esc(c.empresa || 'Coche de alquiler')}${c.modelo ? ` · ${esc(c.modelo)}` : ''}</div>
        <div class="sub">Recogida: ${esc(diaSemana(c.recogida))}, ${esc(hora(c.recogida))}${c.lugarRecogida ? ` · ${esc(c.lugarRecogida)}` : ''}</div>
        <div class="sub">Devolución: ${esc(diaSemana(c.devolucion))}, ${esc(hora(c.devolucion))}${!c.mismoSitio && c.lugarDevolucion ? ` · ${esc(c.lugarDevolucion)}` : ''}${esc(precio(c.id))}</div>
        ${c.localizador || c.matricula ? `<div class="sub">${c.localizador ? `Localizador <b>${esc(c.localizador)}</b>` : ''}${c.localizador && c.matricula ? ' · ' : ''}${c.matricula ? `Matrícula ${esc(c.matricula)}` : ''}</div>` : ''}
        ${combustible && c.combustible !== 'otra' ? `<div class="sub">⛽ ${esc(combustible[1])}${c.seguro ? ` · 🛡️ ${esc(c.seguro)}` : ''}</div>` : c.seguro ? `<div class="sub">🛡️ ${esc(c.seguro)}</div>` : ''}
        <div style="margin-top:6px">${billetes.htmlBoton(c.id, e.id, c.empresa ? `Coche · ${c.empresa}` : 'Coche de alquiler')}</div>
      </div>
      ${c.lugarRecogida ? `<a href="${esc(urlMapa(c.lugarRecogida))}" target="_blank" rel="noopener noreferrer" title="Ver la recogida en el mapa">📍</a>` : ''}
      ${enlaceExterno(c.urlReserva)}
    </div>`;
  });

  return seccion('✈️ Vuelos', 'nuevoVuelo', e.id, vuelos, 'Sin vuelos')
    + seccion('🚂 Trenes', 'nuevoTren', e.id, trenes, 'Sin trenes')
    + seccion('🛏️ Alojamientos', 'nuevoAlojamiento', e.id, alojamientos, 'Sin alojamiento')
    + seccion('🎟️ Entradas y tours', 'nuevaEntrada', e.id, entradas, 'Sin entradas')
    + seccion('🚗 Coches de alquiler', 'nuevoCoche', e.id, coches, 'Sin coche de alquiler')
    + '<p class="nota">🎫 En cada reserva podéis guardar sus billetes: tarjetas de embarque, QR de entradas, fotos del coche…</p>';
}

// ----- Formularios ----------------------------------------------------------------------

const escapadaDe = (id) => nube.datos.escapadas.find((x) => x.id === id);
const borrarCon = (coleccion, id, texto) => () => {
  if (!confirmar(`¿Borrar ${texto}? También se borran sus billetes y su precio en Gastos.`)) return false;
  borrarReserva(coleccion, id);
};

export function abrirVuelo(v, nuevo, sugerido = 0) {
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
      { id: 'urlReserva', etiqueta: 'Enlace de la reserva', tipo: 'url', valor: v.urlReserva },
      ...camposPrecio(v.id, sugerido)
    ],
    alGuardar(todo) {
      const [x, p] = separarPrecio(todo);
      if (!x.origen || !x.destino) return 'Pon el origen y el destino.';
      if (!x.fechaHoraSalida || !x.fechaHoraLlegada) return 'Pon la salida y la llegada.';
      const campos = { ...x, origen: x.origen.toUpperCase(), destino: x.destino.toUpperCase() };
      if (nuevo) guardar('vuelos', { ...v, ...campos });
      else cambiar('vuelos', v.id, campos);
      const e = escapadaDe(v.escapadaId);
      if (e && !e.tieneVuelos) cambiar('escapadas', e.id, { tieneVuelos: true });
      guardarPrecio(p, {
        reservaId: v.id, escapadaId: v.escapadaId, concepto: `Vuelo ${campos.origen} → ${campos.destino}`,
        categoria: 'Transporte', fecha: campos.fechaHoraSalida
      });
    },
    alBorrar: nuevo ? null : borrarCon('vuelos', v.id, 'este vuelo')
  });
}

export function abrirTren(t, nuevo, sugerido = 0) {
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
      { id: 'urlReserva', etiqueta: 'Enlace de la reserva', tipo: 'url', valor: t.urlReserva },
      ...camposPrecio(t.id, sugerido)
    ],
    alGuardar(todo) {
      const [x, p] = separarPrecio(todo);
      if (!x.estacionOrigen || !x.estacionDestino) return 'Pon las dos estaciones.';
      if (!x.fechaHoraSalida || !x.fechaHoraLlegada) return 'Pon la salida y la llegada.';
      if (nuevo) guardar('trenes', { ...t, ...x });
      else cambiar('trenes', t.id, x);
      const e = escapadaDe(t.escapadaId);
      if (e && !e.tieneTrenes) cambiar('escapadas', e.id, { tieneTrenes: true });
      guardarPrecio(p, {
        reservaId: t.id, escapadaId: t.escapadaId, concepto: `Tren ${x.estacionOrigen} → ${x.estacionDestino}`,
        categoria: 'Transporte', fecha: x.fechaHoraSalida
      });
    },
    alBorrar: nuevo ? null : borrarCon('trenes', t.id, 'este tren')
  });
}

export function abrirAlojamiento(a, nuevo, sugerido = 0) {
  abrirFormulario({
    titulo: nuevo ? 'Nuevo alojamiento' : 'Alojamiento',
    campos: [
      { id: 'nombre', etiqueta: 'Nombre', tipo: 'texto', valor: a.nombre, placeholder: 'Ej: Hotel Artemide' },
      { id: 'direccion', etiqueta: 'Dirección', tipo: 'texto', valor: a.direccion },
      { id: 'entrada', etiqueta: 'Entrada (check-in)', tipo: 'fechahora', valor: a.entrada },
      { id: 'salida', etiqueta: 'Salida (check-out)', tipo: 'fechahora', valor: a.salida },
      { id: 'codigoReserva', etiqueta: 'Código de reserva', tipo: 'texto', valor: a.codigoReserva },
      { id: 'urlReserva', etiqueta: 'Enlace de la reserva', tipo: 'url', valor: a.urlReserva },
      ...camposPrecio(a.id, sugerido)
    ],
    alGuardar(todo) {
      const [x, p] = separarPrecio(todo);
      if (!x.entrada || !x.salida) return 'Pon la entrada y la salida.';
      if (x.salida < x.entrada) return 'La salida es anterior a la entrada.';
      if (nuevo) guardar('alojamientos', { ...a, ...x });
      else cambiar('alojamientos', a.id, x);
      guardarPrecio(p, {
        reservaId: a.id, escapadaId: a.escapadaId, concepto: x.nombre || 'Alojamiento',
        categoria: 'Alojamiento', fecha: x.entrada
      });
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
      { id: 'notas', etiqueta: 'Notas', tipo: 'area', valor: en.notas },
      ...camposPrecio(en.id)
    ],
    alGuardar(todo) {
      const [x, p] = separarPrecio(todo);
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
      // Si cambia la dirección, la posición que se eligió en el mapa del iPhone ya no vale.
      if (!nuevo && x.direccion !== en.direccion && en.latitud != null) quitarCampos('entradas', en.id, ['latitud', 'longitud']);
      if (nuevo) guardar('entradas', { ...en, ...campos });
      else cambiar('entradas', en.id, campos);
      const e = escapadaDe(en.escapadaId);
      guardarPrecio(p, {
        reservaId: en.id, escapadaId: en.escapadaId, concepto: nombreEntrada(campos),
        categoria: 'Entradas', fecha: conFecha ? fecha : (e?.fechaInicio || fecha)
      });
    },
    alBorrar: nuevo ? null : borrarCon('entradas', en.id, 'esta entrada')
  });
}

// ----- Coches de alquiler (como FormularioCoche de CocheAlquiler.swift) -----------------------

/** La misma hora «de reloj» que pone el billete, pero en la hora del navegador. */
const horaDeReloj = (d, zona) => (zona ? desdeInputFechaHora(aInputFechaHora(d, zona)) : d);

/**
 * Horas propuestas para un coche nuevo: recogerlo 1 h después de que llegue el vuelo o tren
 * de ida y devolverlo 2 h 30 min antes del vuelo de vuelta (1 h antes del tren).
 * Sin billetes, el primer día a las 10:00 y el último a las 18:00.
 */
function horasSugeridasCoche(e) {
  let recogida = new Date(e.fechaInicio); recogida.setHours(10, 0, 0, 0);
  let devolucion = new Date(e.fechaFin); devolucion.setHours(18, 0, 0, 0);
  const limiteIda = sumarDias(inicioDelDia(e.fechaInicio), 2);
  const llegadas = [];
  const salidasVuelo = [];
  const salidasTren = [];
  for (const v of vuelosDe(e.id)) {
    if (v.trayecto === 'Vuelta') salidasVuelo.push(horaDeReloj(v.fechaHoraSalida, v.zonaSalida));
    else llegadas.push(horaDeReloj(v.fechaHoraLlegada, v.zonaLlegada));
  }
  for (const t of trenesDe(e.id)) {
    if (t.trayecto === 'Vuelta') salidasTren.push(t.fechaHoraSalida);
    else llegadas.push(t.fechaHoraLlegada);
  }
  const llegadasIda = llegadas.filter((d) => d < limiteIda);
  if (llegadasIda.length) recogida = new Date(Math.max(...llegadasIda.map((d) => d.getTime())) + 3600000);
  if (salidasVuelo.length) devolucion = new Date(Math.min(...salidasVuelo.map((d) => d.getTime())) - 150 * 60000);
  else if (salidasTren.length) devolucion = new Date(Math.min(...salidasTren.map((d) => d.getTime())) - 60 * 60000);
  if (devolucion <= recogida) devolucion = new Date(recogida.getTime() + 24 * 3600000);
  // A la media hora más cercana (10:47 → 11:00).
  const redondear = (d) => new Date(Math.round(d.getTime() / 1800000) * 1800000);
  return [redondear(recogida), redondear(devolucion)];
}

export function abrirCoche(c, nuevo, sugerido = 0) {
  abrirFormulario({
    titulo: nuevo ? 'Coche de alquiler' : 'Editar coche',
    campos: [
      { id: 'empresa', etiqueta: 'Empresa', tipo: 'texto', valor: c.empresa, placeholder: 'Ej: Hertz, Europcar, Goldcar…' },
      { id: 'modelo', etiqueta: 'Modelo o categoría', tipo: 'texto', valor: c.modelo, placeholder: 'Ej: Fiat 500 o similar' },
      { id: 'matricula', etiqueta: 'Matrícula (al recogerlo)', tipo: 'texto', valor: c.matricula },
      { id: 'recogida', etiqueta: '🔑 Recogida: día y hora', tipo: 'fechahora', valor: c.recogida },
      {
        id: 'lugarRecogida', etiqueta: 'Sitio de recogida', tipo: 'texto', valor: c.lugarRecogida,
        placeholder: 'La oficina, el aeropuerto o la estación'
      },
      { id: 'devolucion', etiqueta: '🏁 Devolución: día y hora', tipo: 'fechahora', valor: c.devolucion },
      { id: 'mismoSitio', etiqueta: 'Se devuelve en el mismo sitio', tipo: 'check', valor: c.mismoSitio },
      { id: 'lugarDevolucion', etiqueta: 'Sitio de devolución', tipo: 'texto', valor: c.lugarDevolucion, si: (v) => !v.mismoSitio },
      {
        id: 'combustible', etiqueta: '⛽ Combustible', tipo: 'select', valor: c.combustible,
        opciones: POLITICAS_COMBUSTIBLE.map(([v, n]) => [v, n]),
        ayudaDe: (v) => (POLITICAS_COMBUSTIBLE.find((p) => p[0] === v.combustible) || [])[2] || ''
      },
      { id: 'seguro', etiqueta: '🛡️ Seguro y franquicia', tipo: 'texto', valor: c.seguro, placeholder: 'Ej: todo riesgo sin franquicia' },
      { id: 'localizador', etiqueta: 'Localizador o nº de reserva', tipo: 'texto', valor: c.localizador },
      { id: 'urlReserva', etiqueta: 'Enlace de la reserva', tipo: 'url', valor: c.urlReserva },
      { id: 'notas', etiqueta: 'Notas', tipo: 'area', valor: c.notas, placeholder: 'Conductor, sillita, extras…' },
      ...camposPrecio(c.id, sugerido)
    ],
    alGuardar(todo) {
      const [x, p] = separarPrecio(todo);
      if (!x.recogida || !x.devolucion) return 'Pon el día y la hora de recogida y de devolución.';
      if (x.devolucion <= x.recogida) return 'La devolución tiene que ser después de la recogida.';
      const campos = {
        empresa: x.empresa, modelo: x.modelo, matricula: (x.matricula || '').toUpperCase(),
        recogida: x.recogida, lugarRecogida: x.lugarRecogida, devolucion: x.devolucion,
        mismoSitio: !!x.mismoSitio, lugarDevolucion: x.mismoSitio ? '' : (x.lugarDevolucion || ''),
        combustible: x.combustible, seguro: x.seguro, localizador: (x.localizador || '').toUpperCase(),
        urlReserva: x.urlReserva, notas: x.notas
      };
      if (nuevo) {
        guardar('coches', { ...c, ...campos });
      } else {
        cambiar('coches', c.id, campos);
        // Si cambia el sitio escrito, la posición que se eligió en el mapa del iPhone ya no vale.
        const quitar = [];
        if (campos.lugarRecogida !== c.lugarRecogida && c.latRecogida != null) quitar.push('latRecogida', 'lonRecogida');
        if (campos.lugarDevolucion !== c.lugarDevolucion && c.latDevolucion != null) quitar.push('latDevolucion', 'lonDevolucion');
        if (quitar.length) quitarCampos('coches', c.id, quitar);
      }
      guardarPrecio(p, {
        reservaId: c.id, escapadaId: c.escapadaId,
        concepto: campos.empresa ? `Coche de alquiler · ${campos.empresa}` : 'Coche de alquiler',
        categoria: 'Transporte', fecha: campos.recogida
      });
    },
    alBorrar: nuevo ? null : borrarCon('coches', c.id, 'este coche de alquiler')
  });
}

// ----- Desde Opciones: el elegido pasa a Reservas con su precio --------------------------------

/** ¿Ya se pasó esta opción a Reservas? (mismo nombre o mismo enlace) */
export function estaEnReservas(o) {
  const nombre = normalizarTexto(o.titulo);
  const enlace = (o.enlace || '').trim();
  const mismoEnlace = (url) => enlace && url === enlace;
  switch (o.tipo) {
    case 'alojamiento': return alojamientosDe(o.escapadaId).some((a) => normalizarTexto(a.nombre) === nombre || mismoEnlace(a.urlReserva));
    case 'vuelo': return vuelosDe(o.escapadaId).some((v) => normalizarTexto(v.aerolinea) === nombre || mismoEnlace(v.urlReserva));
    case 'tren': return trenesDe(o.escapadaId).some((t) => mismoEnlace(t.urlReserva));
    case 'coche': return cochesDe(o.escapadaId).some((c) => normalizarTexto(c.empresa) === nombre || mismoEnlace(c.urlReserva));
    default: return false;
  }
}

/** Abre el formulario de la reserva ya relleno con lo de la opción (y su precio). */
export function abrirReservaDesdeOpcion(o) {
  const e = escapadaDe(o.escapadaId);
  if (!e) return;
  const a9 = new Date(e.fechaInicio); a9.setHours(9, 0, 0, 0);
  const llegada = new Date(a9.getTime() + 9000 * 1000);
  const sugerido = o.precio > 0 ? o.precio : 0;
  switch (o.tipo) {
    case 'alojamiento': {
      const entrada = new Date(e.fechaInicio); entrada.setHours(15, 0, 0, 0);
      const salida = new Date(e.fechaFin); salida.setHours(11, 0, 0, 0);
      const a = { ...nuevoAlojamiento(e.id, entrada, salida), nombre: o.titulo, urlReserva: o.enlace };
      return abrirAlojamiento(a, true, sugerido);
    }
    case 'vuelo':
      return abrirVuelo({ ...nuevoVuelo(e.id, a9), fechaHoraLlegada: llegada, aerolinea: o.titulo, urlReserva: o.enlace }, true, sugerido);
    case 'tren':
      return abrirTren({ ...nuevoTren(e.id, a9), fechaHoraLlegada: llegada, urlReserva: o.enlace }, true, sugerido);
    case 'coche': {
      const [recogida, devolucion] = horasSugeridasCoche(e);
      return abrirCoche({ ...nuevoCoche(e.id, sesion.miId, recogida, devolucion), empresa: o.titulo, urlReserva: o.enlace }, true, sugerido);
    }
    default:
      return undefined;
  }
}

// ----- Acciones -----------------------------------------------------------------------------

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
  nuevoCoche(el) {
    const e = escapadaDe(el.dataset.escapada);
    if (!e) return;
    const [recogida, devolucion] = horasSugeridasCoche(e);
    abrirCoche(nuevoCoche(e.id, sesion.miId, recogida, devolucion), true);
  },
  editarVuelo(el) { const v = nube.datos.vuelos.find((x) => x.id === el.dataset.id); if (v) abrirVuelo(v, false); },
  editarTren(el) { const t = nube.datos.trenes.find((x) => x.id === el.dataset.id); if (t) abrirTren(t, false); },
  editarAlojamiento(el) { const a = nube.datos.alojamientos.find((x) => x.id === el.dataset.id); if (a) abrirAlojamiento(a, false); },
  editarEntrada(el) { const en = nube.datos.entradas.find((x) => x.id === el.dataset.id); if (en) abrirEntrada(en, false); },
  editarCoche(el) { const c = nube.datos.coches.find((x) => x.id === el.dataset.id); if (c) abrirCoche(c, false); }
};
