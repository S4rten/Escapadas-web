// ============================================================================
// MODELOS: los mismos campos que en Modelos.swift del iPhone, para que los dos
// lean y escriban exactamente lo mismo en Firestore.
//   parejas/{codigo}/escapadas|vuelos|trenes|alojamientos|gastos|checklist|
//                    actividades|ideas|pagos|entradas|coches|novedades/{id}
// Las fechas se guardan como Timestamp (el SDK convierte los Date solo).
// Los campos opcionales que no tienen valor (latitud, hora…) no se escriben.
// ============================================================================

import { nuevoId, inicioDelDia, sumarDias, diasEntre } from './util.js';

// ----- Escapada --------------------------------------------------------------

export function nuevaEscapada(miId) {
  const hoy = inicioDelDia(new Date());
  return {
    id: nuevoId(), titulo: '', destino: '', divisaDestino: 'EUR',
    fechaInicio: hoy, fechaFin: hoy, icono: '✈️',
    tieneVuelos: false, tieneTrenes: false,
    esSorpresa: false, pistaSorpresa: '', diasRevelarAntes: 0, creadaPorId: miId,
    momentoFavorito: '', recuerdo: '',
    valoracion: { experienciaCiudad: 0, museosCultura: 0, gastronomia: 0, alojamientoDescanso: 0, momentosJuntos: 0 },
    creadaEn: new Date(), presupuesto: 0, paisCodigo: ''
  };
}

export const yaVivida = (e) => new Date() >= sumarDias(inicioDelDia(e.fechaFin), 1);
export const fechaRevelacion = (e) => sumarDias(inicioDelDia(e.fechaInicio), -Math.max(0, e.diasRevelarAntes || 0));
export const sorpresaOculta = (e, miId) => !!e.esSorpresa && e.creadaPorId !== miId && new Date() < fechaRevelacion(e);
export const totalDias = (e) => Math.max(1, diasEntre(e.fechaInicio, e.fechaFin) + 1);
export const fechaParaDia = (e, dia) => sumarDias(inicioDelDia(e.fechaInicio), dia - 1);
export const diasHastaInicio = (e) => Math.max(0, diasEntre(new Date(), e.fechaInicio));
export const haEmpezado = (e) => new Date() >= inicioDelDia(e.fechaInicio);

/** Día del viaje (1, 2, 3…) de una fecha, o null si cae fuera. */
export function diaDelViaje(e, fecha) {
  const dia = diasEntre(e.fechaInicio, fecha) + 1;
  return dia >= 1 && dia <= totalDias(e) ? dia : null;
}

export function mediaValoracion(v) {
  if (!v) return null;
  const notas = ['experienciaCiudad', 'museosCultura', 'gastronomia', 'alojamientoDescanso', 'momentosJuntos']
    .map((k) => v[k] || 0).filter((n) => n > 0);
  return notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null;
}

export const VALORACIONES = [
  ['experienciaCiudad', '🏙️ La ciudad'],
  ['museosCultura', '🏛️ Museos y cultura'],
  ['gastronomia', '🍽️ Gastronomía'],
  ['alojamientoDescanso', '🛏️ Alojamiento y descanso'],
  ['momentosJuntos', '💞 Momentos juntos']
];

// ----- Reservas ---------------------------------------------------------------

export function nuevoVuelo(escapadaId, fecha) {
  return {
    id: nuevoId(), escapadaId, trayecto: 'Ida', origen: '', destino: '',
    fechaHoraSalida: fecha, fechaHoraLlegada: fecha,
    aerolinea: '', numeroVuelo: '', localizador: '', terminalPuerta: '', urlReserva: '',
    ciudadOrigen: '', ciudadDestino: '', duracionMinutos: 0,
    zonaSalida: '', zonaLlegada: '', asiento: ''
  };
}

export function nuevoTren(escapadaId, fecha) {
  return {
    id: nuevoId(), escapadaId, trayecto: 'Ida', operadora: 'Renfe',
    estacionOrigen: '', estacionDestino: '',
    fechaHoraSalida: fecha, fechaHoraLlegada: fecha, localizador: '', urlReserva: ''
  };
}

export function nuevoAlojamiento(escapadaId, entrada, salida) {
  return {
    id: nuevoId(), escapadaId, nombre: '', direccion: '',
    entrada, salida, codigoReserva: '', urlReserva: '', estrellas: 0
  };
}

export const TIPOS_ENTRADA = [
  ['museo', '🖼️', 'Museo'],
  ['monumento', '🏛️', 'Monumento'],
  ['parque', '🎢', 'Parque o zoo'],
  ['espectaculo', '🎭', 'Espectáculo o evento'],
  ['freeTour', '🚶', 'Free tour'],
  ['tour', '🧭', 'Tour de pago'],
  ['excursion', '🚌', 'Excursión'],
  ['otro', '🎟️', 'Otra entrada']
];

export function tipoEntrada(tipo) {
  return TIPOS_ENTRADA.find((t) => t[0] === tipo) || TIPOS_ENTRADA[TIPOS_ENTRADA.length - 1];
}

export function nuevaEntrada(escapadaId, fecha, miId) {
  return {
    id: nuevoId(), escapadaId, tipo: 'museo', nombre: '', fecha,
    conFecha: true, conHora: false, direccion: '', localizador: '', urlReserva: '', notas: '',
    creadoPorId: miId, creadoEn: new Date()
  };
}

export const nombreEntrada = (en) => (en.nombre || '').trim() || tipoEntrada(en.tipo)[2];

// ----- Gastos -----------------------------------------------------------------

export const CATEGORIAS_GASTO = [
  ['Comida', '🍽️'], ['Transporte', '🚆'], ['Alojamiento', '🛏️'], ['Entradas', '🎟️'], ['Otros', '🛍️']
];

export function iconoCategoria(texto) {
  return (CATEGORIAS_GASTO.find((c) => c[0] === texto) || CATEGORIAS_GASTO[4])[1];
}

export function nuevoGasto(escapadaId, miId, fecha) {
  return {
    id: nuevoId(), escapadaId, concepto: '', importe: 0, importeOriginal: 0,
    codigoDivisa: 'EUR', tasaAEuros: 1, pagadoPorId: miId, categoria: 'Comida',
    fecha, porcentajePagador: 50, reservaId: '', unidades: 1
  };
}

/** Parte del gasto (en euros) que le toca a una persona. */
export function parteDe(g, miembroId) {
  const pct = Math.min(Math.max(g.porcentajePagador ?? 50, 0), 100) / 100;
  return g.pagadoPorId === miembroId ? g.importe * pct : g.importe * (1 - pct);
}

/** Igual que ResumenGastos del iPhone. saldo > 0: tu pareja te debe; < 0: debes tú. */
export function resumenGastos(gastos, miId, pagos = []) {
  const suma = (lista, f) => lista.reduce((t, x) => t + f(x), 0);
  const total = suma(gastos, (g) => g.importe || 0);
  const pagadoPorMi = suma(gastos.filter((g) => g.pagadoPorId === miId), (g) => g.importe || 0);
  const miParte = suma(gastos, (g) => parteDe(g, miId));
  const pagosHechos = suma(pagos.filter((p) => p.deId === miId), (p) => p.importe || 0);
  const pagosRecibidos = suma(pagos.filter((p) => p.aId === miId), (p) => p.importe || 0);
  return {
    total, pagadoPorMi, miParte, pagosHechos, pagosRecibidos,
    saldo: pagadoPorMi - miParte + pagosHechos - pagosRecibidos
  };
}

export function nuevoPago(escapadaId, deId, aId, importe) {
  return { id: nuevoId(), escapadaId, deId, aId, importe, fecha: new Date() };
}

// ----- Lista: maleta y tareas, ideas --------------------------------------------

export function nuevoItemChecklist(escapadaId, texto, asignadoAId = '') {
  return { id: nuevoId(), escapadaId, texto, completado: false, asignadoAId, creadoEn: new Date() };
}

export function nuevaIdea(escapadaId, texto, autorId) {
  return {
    id: nuevoId(), escapadaId, texto, autorId, creadaEn: new Date(), votos: {},
    enlace: '', fuente: '', direccion: '', miniatura: ''
  };
}

export const puntuacion = (votos) => Object.values(votos || {}).reduce((a, b) => a + b, 0);

// ----- Plan -----------------------------------------------------------------------

export function nuevaActividad(escapadaId, dia, nombreSitio) {
  return {
    id: nuevoId(), escapadaId, dia, nombreSitio, urlSitio: '', completada: false,
    creadaEn: new Date(), todoElDia: false, ubicacionBuscada: false, ambiente: '',
    estrellas: 0, repetiriamos: false, direccion: '', grupoDias: ''
  };
}

// ----- Divisas habituales -----------------------------------------------------

export const DIVISAS = [
  'EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CNY', 'MAD', 'TRY', 'CZK', 'HUF', 'PLN', 'DKK',
  'SEK', 'NOK', 'ISK', 'MXN', 'ARS', 'COP', 'PEN', 'CLP', 'BRL', 'CAD', 'AUD', 'NZD',
  'THB', 'IDR', 'VND', 'INR', 'AED', 'EGP', 'ZAR', 'KRW', 'SGD', 'HKD'
];

// ----- Actividad reciente (igual que Almacen.describir del iPhone) ---------------

export function describir(coleccion, v, dineroTxt) {
  switch (coleccion) {
    case 'escapadas': return ['🗺️', `creó la escapada «${v.titulo}»`, v.id];
    case 'vuelos': return ['✈️', `añadió un vuelo ${v.origen} → ${v.destino}`, v.escapadaId];
    case 'trenes': return ['🚂', `añadió un tren ${v.estacionOrigen} → ${v.estacionDestino}`, v.escapadaId];
    case 'alojamientos': return ['🛏️', `añadió el alojamiento ${v.nombre || 'reservado'}`, v.escapadaId];
    case 'entradas': return ['🎟️', `añadió una entrada: ${nombreEntrada(v)}`, v.escapadaId];
    case 'gastos': return ['💶', `añadió un gasto: ${v.concepto} (${dineroTxt(v.importe)})`, v.escapadaId];
    case 'checklist': return ['🧳', `añadió a la lista: ${v.texto}`, v.escapadaId];
    case 'actividades': return ['📍', `añadió un plan: ${v.nombreSitio}`, v.escapadaId];
    case 'ideas': return ['💡', `propuso una idea: ${v.texto}`, v.escapadaId];
    case 'pagos': return ['🤝', `registró un pago de ${dineroTxt(v.importe)}`, v.escapadaId];
    default: return null;
  }
}
