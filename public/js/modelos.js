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

// ----- Grupo de amigos: gastos entre varias personas (como en el iPhone) -----------------
// Solo en espacios de tipo "grupo"; los de pareja siguen con resumenGastos.

/**
 * Quién participa en un gasto (a partes iguales):
 *  · con `repartoEntre` (lista de IDs), esa lista;
 *  · si no, por `porcentajePagador`: 100 → solo quien pagó; 0 → todos los miembros menos
 *    quien pagó (o quien pagó, si no hay más); cualquier otro → todos los miembros.
 */
export function participantes(g, miembrosIds) {
  const lista = Array.isArray(g.repartoEntre) ? g.repartoEntre.filter(Boolean) : [];
  if (lista.length) return [...new Set(lista)];
  const pct = Number.isFinite(g.porcentajePagador) ? g.porcentajePagador : 50;
  if (Math.round(pct) >= 100) return [g.pagadoPorId];
  if (Math.round(pct) <= 0) {
    const otros = miembrosIds.filter((id) => id !== g.pagadoPorId);
    return otros.length ? otros : [g.pagadoPorId];
  }
  return miembrosIds.length ? [...miembrosIds] : [g.pagadoPorId];
}

/**
 * Las cuentas del grupo: { total, personas: [{ id, pagado, toca, saldo }], pagos: [{ deId, aId, importe }] }.
 * Personas: los miembros más cualquier ID que salga en un gasto o en un pago.
 * Saldo = pagado − lo que le toca + pagos hechos − pagos recibidos (positivo: le deben).
 */
export function cuentasGrupo(gastos, pagos, miembrosIds) {
  const ids = new Set(miembrosIds);
  for (const g of gastos) {
    if (g.pagadoPorId) ids.add(g.pagadoPorId);
    for (const id of g.repartoEntre || []) if (id) ids.add(id);
  }
  for (const p of pagos) {
    if (p.deId) ids.add(p.deId);
    if (p.aId) ids.add(p.aId);
  }
  const cuenta = new Map([...ids].map((id) => [id, { id, pagado: 0, toca: 0, saldo: 0 }]));
  let total = 0;
  for (const g of gastos) {
    const importe = g.importe || 0;
    total += importe;
    if (cuenta.has(g.pagadoPorId)) cuenta.get(g.pagadoPorId).pagado += importe;
    const entre = participantes(g, miembrosIds);
    for (const id of entre) {
      if (!cuenta.has(id)) cuenta.set(id, { id, pagado: 0, toca: 0, saldo: 0 });
      cuenta.get(id).toca += importe / entre.length;
    }
  }
  for (const c of cuenta.values()) c.saldo = c.pagado - c.toca;
  for (const p of pagos) {
    if (cuenta.has(p.deId)) cuenta.get(p.deId).saldo += p.importe || 0;
    if (cuenta.has(p.aId)) cuenta.get(p.aId).saldo -= p.importe || 0;
  }
  const personas = [...cuenta.values()];
  return { total, personas, pagos: pagosParaQuedarEnPaz(personas) };
}

/**
 * Pagos para quedar en paz: saldos en céntimos enteros; deudores y acreedores de mayor a
 * menor (si empatan, por ID); el primer deudor paga al primer acreedor el mínimo de los
 * dos y se avanza en cuanto uno llega a 0. Lo de menos de 1 céntimo no cuenta.
 */
export function pagosParaQuedarEnPaz(personas) {
  const orden = (a, b) => (b.c - a.c) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const centimos = personas.map((p) => ({ id: p.id, c: Math.round(p.saldo * 100) }));
  const deudores = centimos.filter((p) => p.c < 0).map((p) => ({ id: p.id, c: -p.c })).sort(orden);
  const acreedores = centimos.filter((p) => p.c > 0).sort(orden);
  const pagos = [];
  let i = 0;
  let j = 0;
  while (i < deudores.length && j < acreedores.length) {
    const importe = Math.min(deudores[i].c, acreedores[j].c);
    if (importe >= 1) pagos.push({ deId: deudores[i].id, aId: acreedores[j].id, importe: importe / 100 });
    deudores[i].c -= importe;
    acreedores[j].c -= importe;
    if (deudores[i].c <= 0) i += 1;
    if (acreedores[j].c <= 0) j += 1;
  }
  return pagos;
}

/** «Ana, Luis y Marta» */
export function unirNombres(nombres) {
  if (nombres.length <= 1) return nombres[0] || '';
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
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

// ----- Planes de un día (igual que PlanSuelto.textoCuando del iPhone) -------------

/** «sáb 12 dic · 20:30» o «sáb 12 dic» (con el año si no es el actual). */
export function textoCuandoPlan(p) {
  const f = p.fecha instanceof Date ? p.fecha : new Date(p.fecha);
  const partes = Object.fromEntries(new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
    .formatToParts(f).map((x) => [x.type, x.value.replace('.', '')]));
  let texto = `${partes.weekday} ${partes.day} ${partes.month}`;
  if (f.getFullYear() !== new Date().getFullYear()) texto += ` ${f.getFullYear()}`;
  if (p.conHora) texto += ` · ${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}`;
  return texto;
}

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
    case 'coches': return ['🚗', `añadió un coche de alquiler${v.empresa ? `: ${v.empresa}` : ''}`, v.escapadaId];
    case 'regalos': return ['🎁', `apuntó ${v.esEncargo ? 'un encargo' : 'un regalo'} para ${v.paraQuien}`, v.escapadaId];
    case 'retos': return ['📸', `añadió un reto: ${v.texto}`, v.escapadaId];
    case 'fechasEspeciales': return ['💝', `añadió la fecha especial ${v.emoji} ${v.titulo}`, ''];
    case 'deseos': return ['⭐️', `añadió a la wishlist: ${v.titulo}`, ''];
    case 'opciones': return ['⚖️', `propuso una opción: ${v.titulo}${v.precio > 0 ? ` (${dineroTxt(v.precio)})` : ''}`, v.escapadaId];
    case 'huchas': return ['🐷', `creó la hucha ${v.emoji} ${v.titulo}`, ''];
    case 'planes':
      // Una sorpresa no destapa nada en la actividad reciente: solo el día.
      if (v.esSorpresa) return ['🎁', `apuntó un plan sorpresa (${textoCuandoPlan(v)})`, ''];
      return [v.emoji || '🎭', `apuntó un plan: ${v.titulo} (${textoCuandoPlan(v)})`, ''];
    case 'aportaciones':
      return v.importe >= 0
        ? ['🐷', `metió ${dineroTxt(v.importe)} en la hucha`, '']
        : ['🐷', `sacó ${dineroTxt(-v.importe)} de la hucha`, ''];
    default: return null;
  }
}

// ============================================================================
// 2ª TANDA: fechas especiales, hucha, deseos, opciones, retos, regalos y coches
// ============================================================================

/**
 * Texto sin tildes, mayúsculas ni signos, para comparar nombres ("Málaga" = "malaga").
 * Igual que HorarioOSM.normalizar del iPhone.
 */
export function normalizarTexto(t) {
  return String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Distancia en km entre dos puntos. */
export function distanciaKm(lat1, lon1, lat2, lon2) {
  const rad = (g) => (g * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ----- Fechas especiales ---------------------------------------------------------

export const EMOJIS_FECHA = ['💍', '❤️', '🎂', '🥂', '🏠', '💋', '🐶', '✨', '🎉', '🌹'];

export function nuevaFechaEspecial(miId) {
  const f = new Date(); f.setHours(12, 0, 0, 0);
  return { id: nuevoId(), titulo: '', emoji: '💍', fecha: f, anual: true, creadaPorId: miId };
}

/** Próxima vez que toca (hoy incluido). null si no es anual y ya pasó. */
export function proximaOcurrencia(f, hoy = new Date()) {
  const inicioHoy = inicioDelDia(hoy);
  if (!f.anual) {
    const dia = inicioDelDia(f.fecha);
    return dia >= inicioHoy ? dia : null;
  }
  const mes = f.fecha.getMonth();
  const dia = f.fecha.getDate();
  let proxima = new Date(inicioHoy.getFullYear(), mes, dia);
  if (proxima < inicioHoy) proxima = new Date(inicioHoy.getFullYear() + 1, mes, dia);
  return proxima;
}

export function diasHastaFecha(f, hoy = new Date()) {
  const p = proximaOcurrencia(f, hoy);
  return p ? diasEntre(hoy, p) : null;
}

/** Años que se cumplen la próxima vez (solo si es anual y la fecha es pasada). */
export function anosQueSeCumplen(f, hoy = new Date()) {
  if (!f.anual) return null;
  const p = proximaOcurrencia(f, hoy);
  if (!p) return null;
  const anos = p.getFullYear() - f.fecha.getFullYear();
  return anos > 0 ? anos : null;
}

export function fechasEspecialesOrdenadas(lista) {
  const clave = (f) => diasHastaFecha(f) ?? Number.MAX_SAFE_INTEGER;
  return [...lista].sort((a, b) => clave(a) - clave(b));
}

// ----- Hucha ------------------------------------------------------------------------

export const EMOJIS_HUCHA = ['🐷', '✈️', '🏝️', '🗼', '🏔️', '🍣', '🎢', '💍'];

export function nuevaHucha(miId) {
  return { id: nuevoId(), titulo: '', emoji: '🐷', objetivo: 0, creadaPorId: miId, creadaEn: new Date(), cerrada: false };
}

export function nuevaAportacion(huchaId, autorId, importe, nota) {
  return { id: nuevoId(), huchaId, autorId, importe, nota, fecha: new Date() };
}

/** Igual que ResumenHucha del iPhone: progreso, fecha estimada y lo que hace falta al mes. */
export function resumenHucha(h, aportaciones) {
  const ahorrado = aportaciones.reduce((t, a) => t + (a.importe || 0), 0);
  const objetivo = h.objetivo || 0;
  const falta = Math.max(0, objetivo - ahorrado);
  let fechaEstimada = null;
  if (falta > 0 && ahorrado > 0 && aportaciones.length) {
    const primera = Math.min(...aportaciones.map((a) => a.fecha.getTime()));
    const dias = Math.max(14, (Date.now() - primera) / 86400000);
    const porDia = ahorrado / dias;
    if (porDia > 0) fechaEstimada = new Date(Date.now() + (falta / porDia) * 86400000);
  }
  let porMesNecesario = null;
  if (falta > 0 && h.fechaObjetivo && h.fechaObjetivo > new Date()) {
    const meses = Math.max(1, (h.fechaObjetivo - Date.now()) / (30.44 * 86400000));
    porMesNecesario = falta / meses;
  }
  return {
    ahorrado, objetivo, falta, fechaEstimada, porMesNecesario,
    progreso: objetivo > 0 ? Math.min(1, Math.max(0, ahorrado / objetivo)) : 0,
    conseguido: objetivo > 0 && ahorrado >= objetivo
  };
}

// ----- Deseos (wishlist) ---------------------------------------------------------------

export const CATEGORIAS_DESEO = [
  ['destino', '🌍', 'Destino'],
  ['experiencia', '✨', 'Experiencia'],
  ['comida', '🍽️', 'Comida'],
  ['aventura', '🧗', 'Aventura'],
  ['relax', '🧖', 'Relax'],
  ['otro', '💫', 'Otro']
];

export function categoriaDeseo(c) {
  return CATEGORIAS_DESEO.find((x) => x[0] === c) || CATEGORIAS_DESEO[CATEGORIAS_DESEO.length - 1];
}

export function nuevoDeseo(miId, titulo, categoria = 'destino') {
  return {
    id: nuevoId(), titulo, lugar: '', notas: '', categoria, votos: { [miId]: 1 },
    cumplido: false, creadoPorId: miId, creadoEn: new Date(),
    paisCodigo: '', esPais: false, ubicacionBuscada: ''
  };
}

/** El sitio del deseo: el lugar o, si es un destino sin lugar, el propio título. */
export function textoUbicacionDeseo(d) {
  const base = !(d.lugar || '').trim() && d.categoria === 'destino' ? d.titulo : d.lugar;
  return (base || '').trim();
}

// ----- Opciones (comparador antes de reservar) --------------------------------------------

export const TIPOS_OPCION = [
  ['alojamiento', '🛏️', 'Alojamiento', 'Alojamiento'],
  ['vuelo', '✈️', 'Vuelo', 'Vuelos'],
  ['tren', '🚂', 'Tren', 'Trenes'],
  ['coche', '🚗', 'Coche de alquiler', 'Coche de alquiler'],
  ['actividad', '🎟️', 'Actividad o entrada', ''],
  ['otro', '💫', 'Otro', '']
];

export function tipoOpcion(t) {
  return TIPOS_OPCION.find((x) => x[0] === t) || TIPOS_OPCION[TIPOS_OPCION.length - 1];
}

export const vaAReservas = (tipo) => ['alojamiento', 'vuelo', 'tren', 'coche'].includes(tipo);

export function nuevaOpcion(escapadaId, miId) {
  return {
    id: nuevoId(), escapadaId, tipo: 'alojamiento', titulo: '', precio: 0, enlace: '', notas: '',
    votos: {}, elegida: false, creadoPorId: miId, creadoEn: new Date()
  };
}

// ----- Retos de fotos -----------------------------------------------------------------------

export const RETOS_SUGERIDOS = [
  '🤳 Selfie con el monumento más famoso',
  '🍽️ Selfie probando la comida típica',
  '🌅 Foto del atardecer juntos',
  '🗿 Imitad una estatua',
  '🙋 Foto con alguien del lugar',
  '🦘 Selfie saltando a la vez',
  '☕️ El mejor café del viaje',
  '🪧 Un cartel con un nombre gracioso',
  '🌃 Foto nocturna de la ciudad',
  '💋 Beso en el sitio más bonito'
];

export function nuevoReto(escapadaId, texto, miId) {
  return { id: nuevoId(), escapadaId, texto, creadoPorId: miId, creadoEn: new Date(), completado: false, completadoPorId: '' };
}

/** Clave de la foto actual de un reto: cambia cada vez que se sube una nueva. */
export function claveFoto(r) {
  return `${r.id}-${Math.floor(((r.fotoEn || r.creadoEn || new Date()).getTime()) / 1000)}`;
}

// ----- Regalos y encargos ----------------------------------------------------------------------

export function nuevoRegalo(escapadaId, miId) {
  return {
    id: nuevoId(), escapadaId, paraQuien: '', que: '', esEncargo: false, loPagan: false, pagado: false,
    presupuesto: 0, precio: 0, comprado: false, compradoPorId: '', notas: '', creadoPorId: miId, creadoEn: new Date()
  };
}

export const pendienteDeCobro = (r) => r.esEncargo && r.loPagan && r.comprado && !r.pagado;

/** "Mamá, Laura y Pepe" (como mucho 4 nombres, sin repetir). */
export function personasDeRegalos(lista) {
  const vistas = new Set();
  const nombres = [];
  for (const r of lista) {
    const nombre = (r.paraQuien || '').trim();
    const clave = normalizarTexto(nombre);
    if (clave && !vistas.has(clave)) {
      vistas.add(clave);
      nombres.push(nombre);
    }
  }
  return nombres;
}

export function textoPersonas(lista) {
  const nombres = personasDeRegalos(lista);
  if (nombres.length > 4) return nombres.slice(0, 4).join(', ') + '…';
  if (nombres.length <= 1) return nombres[0] || '';
  return nombres.slice(0, -1).join(', ') + ' y ' + nombres[nombres.length - 1];
}

// ----- Coches de alquiler ------------------------------------------------------------------------

export const POLITICAS_COMBUSTIBLE = [
  ['lleno', 'Lleno / lleno', 'Se recoge lleno y hay que devolverlo lleno: si no, os cobran el combustible, normalmente bastante más caro.'],
  ['mismoNivel', 'Mismo nivel', 'Hay que devolverlo con el mismo nivel: haced una foto al indicador al recogerlo.'],
  ['prepago', 'Depósito prepagado', 'El depósito ya está pagado: no hace falta repostar al final (lo que sobre no se devuelve).'],
  ['otra', 'Otra o no lo sé', '']
];

export function nuevoCoche(escapadaId, miId, recogida, devolucion) {
  return {
    id: nuevoId(), escapadaId, empresa: '', modelo: '', matricula: '',
    recogida, lugarRecogida: '', devolucion, mismoSitio: true, lugarDevolucion: '',
    combustible: 'lleno', seguro: '', localizador: '', urlReserva: '', notas: '',
    creadoPorId: miId, creadoEn: new Date()
  };
}

// ----- Visados (espacios de empresa, como en el iPhone) ---------------------------------------
// Solo se guarda el ESTADO del visado de cada viajero; nunca datos personales ni del pasaporte.

/** [valor guardado, etiqueta, semáforo] — semáforo: 'rojo' | 'naranja' | 'verde'. */
export const ESTADOS_VISADO = [
  ['sinRevisar', 'Sin revisar', 'rojo'],
  ['noHaceFalta', 'No hace falta', 'verde'],
  ['pendiente', 'Hace falta, sin empezar', 'rojo'],
  ['documentacion', 'Reuniendo documentación', 'naranja'],
  ['cita', 'Cita pedida', 'naranja'],
  ['solicitado', 'Solicitado, en trámite', 'naranja'],
  ['concedido', 'Concedido', 'verde'],
  ['denegado', 'Denegado', 'rojo']
];
export const EMOJI_SEMAFORO = { rojo: '🔴', naranja: '🟠', verde: '🟢' };
const RANGO_SEMAFORO = { rojo: 0, naranja: 1, verde: 2 };

/** El estado (con etiqueta y semáforo) de un valor; desconocido o sin doc = «Sin revisar». */
export function estadoVisado(valor) {
  const e = ESTADOS_VISADO.find(([v]) => v === valor) || ESTADOS_VISADO[0];
  return { valor: e[0], etiqueta: e[1], semaforo: e[2], emoji: EMOJI_SEMAFORO[e[2]] };
}

/** Resuelto = en verde (no hace falta o concedido). */
export const visadoResuelto = (valor) => estadoVisado(valor).semaforo === 'verde';

/** Quién viaja: los `viajeros` del viaje, o todo el equipo si está vacío. */
export function viajerosDe(e, miembrosIds) {
  const lista = Array.isArray(e?.viajeros) ? e.viajeros.filter(Boolean) : [];
  return lista.length ? [...new Set(lista)] : [...miembrosIds];
}

// ----- Gastos de empresa (como en el iPhone) ---------------------------------------------------
// Campos nuevos de `gastos`: pagoEmpresa (tarjeta de la empresa: no se reembolsa), centroCoste
// y aprobacion ("" pendiente | "aprobado" | "rechazado"). Los antiguos no los tienen.

export const APROBACIONES = { '': 'Pendiente', aprobado: 'Aprobado', rechazado: 'Rechazado' };
export const aprobacionDe = (g) => (g.aprobacion === 'aprobado' || g.aprobacion === 'rechazado' ? g.aprobacion : '');

/** Anticipos y reembolsos (colección `anticipos`, solo la escriben los gestores). */
export const TIPOS_ANTICIPO = [
  ['anticipo', '💶', 'Anticipo', 'La empresa le adelanta dinero'],
  ['reembolso', '↩️', 'Reembolso', 'La empresa le devuelve lo que adelantó'],
  ['devolucion', '🏦', 'Devolución', 'Devuelve a la empresa lo que sobró']
];
export const tipoAnticipo = (a) => (TIPOS_ANTICIPO.some(([t]) => t === a.tipo) ? a.tipo : 'anticipo');

export function nuevoAnticipo(escapadaId, personaId, miId) {
  return { id: nuevoId(), escapadaId, personaId, tipo: 'anticipo', importe: 0, fecha: new Date(), nota: '', creadoPorId: miId };
}

/** ¿Lo adelantó alguien (y la empresa se lo debe)? Sin tarjeta de empresa y no rechazado. */
export const esReembolsable = (g) => !g.pagoEmpresa && aprobacionDe(g) !== 'rechazado';

/**
 * Liquidación de cada viajero con la empresa. Personas: los viajeros del viaje, después
 * quien haya pagado algo reembolsable o tenga movimientos (en ese orden).
 * saldo = adelantado − anticipos − reembolsos + devoluciones (> 0: la empresa le debe).
 */
export function liquidacionEmpresa(viajeros, gastos, anticipos) {
  const personas = [...new Set([
    ...viajeros,
    ...gastos.filter(esReembolsable).map((g) => g.pagadoPorId),
    ...anticipos.map((a) => a.personaId)
  ].filter(Boolean))];
  return personas.map((id) => {
    const adelantado = gastos.filter((g) => esReembolsable(g) && g.pagadoPorId === id).reduce((t, g) => t + (g.importe || 0), 0);
    const suyos = anticipos.filter((a) => a.personaId === id);
    const suma = (tipo) => suyos.filter((a) => tipoAnticipo(a) === tipo).reduce((t, a) => t + (Number(a.importe) || 0), 0);
    const anticipado = suma('anticipo');
    const reembolsado = suma('reembolso');
    const devuelto = suma('devolucion');
    const saldo = Math.round((adelantado - anticipado - reembolsado + devuelto) * 100) / 100;
    return { id, adelantado, anticipado, reembolsado, devuelto, saldo };
  });
}

/**
 * Gastos fuera de política (solo se avisa). `politica`: { dietaDiaria, hotelNoche } (0 = sin límite).
 * Dieta: «Comida» no rechazados, por (empresa o quien pagó) y día; si la suma por unidad
 * pasa la dieta, todos los del grupo. Hotel: «Alojamiento» no rechazados con
 * importe / unidades / noches > hotelNoche. Devuelve un Set de ids.
 */
export function fueraDePolitica(e, gastos, alojamientos, politica) {
  const fuera = new Set();
  const porUnidad = (g) => (g.importe || 0) / Math.max(1, g.unidades || 1);
  const dieta = Number(politica?.dietaDiaria) || 0;
  const hotel = Number(politica?.hotelNoche) || 0;
  const vivos = gastos.filter((g) => aprobacionDe(g) !== 'rechazado');
  if (dieta > 0) {
    const grupos = new Map();
    for (const g of vivos.filter((x) => x.categoria === 'Comida')) {
      const f = inicioDelDia(g.fecha);
      const clave = `${g.pagoEmpresa ? 'empresa' : g.pagadoPorId}|${f.getFullYear()}-${f.getMonth()}-${f.getDate()}`;
      if (!grupos.has(clave)) grupos.set(clave, []);
      grupos.get(clave).push(g);
    }
    for (const lista of grupos.values()) {
      if (lista.reduce((t, g) => t + porUnidad(g), 0) > dieta + 0.005) for (const g of lista) fuera.add(g.id);
    }
  }
  if (hotel > 0) {
    for (const g of vivos.filter((x) => x.categoria === 'Alojamiento')) {
      const a = alojamientos.find((x) => x.id === g.reservaId);
      const noches = a?.entrada && a?.salida
        ? Math.max(1, diasEntre(a.entrada, a.salida))
        : Math.max(1, totalDias(e) - 1);
      if (porUnidad(g) / noches > hotel + 0.005) fuera.add(g.id);
    }
  }
  return fuera;
}

/** Una celda del CSV: entre comillas si lleva ; " o salto de línea (comillas dobladas). */
function celdaCsv(valor) {
  const t = String(valor ?? '');
  return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
const numeroCsv = (n) => (Number(n) || 0).toFixed(2).replace('.', ',');
const fechaCsv = (f) => {
  const d = f instanceof Date ? f : new Date(f);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * CSV de los gastos de un viaje (como el iPhone): «;», decimales con coma, fechas yyyy-MM-dd,
 * BOM UTF-8 y \r\n. `nombre(id)`: nombre de quien pagó; `justificantes(id)`: cuántos tiene.
 */
export function csvGastos(e, gastos, { fuera, nombre, justificantes }) {
  const cabecera = ['Viaje', 'Fecha', 'Concepto', 'Categoría', 'Centro de coste', 'Pagado por', 'Tarjeta de empresa',
    'Importe (EUR)', 'Importe original', 'Divisa', 'Aprobación', 'Fuera de política', 'Justificantes'];
  const filas = [...gastos].sort((a, b) => new Date(a.fecha) - new Date(b.fecha)).map((g) => [
    e.titulo, fechaCsv(g.fecha), g.concepto, g.categoria, g.centroCoste || '',
    g.pagoEmpresa ? 'Empresa' : nombre(g.pagadoPorId), g.pagoEmpresa ? 'Sí' : 'No',
    numeroCsv(g.importe), numeroCsv(g.importeOriginal ?? g.importe), g.codigoDivisa || 'EUR',
    APROBACIONES[aprobacionDe(g)], fuera.has(g.id) ? 'Sí' : 'No', String(justificantes(g.id))
  ]);
  return '﻿' + [cabecera, ...filas].map((f) => f.map(celdaCsv).join(';')).join('\r\n') + '\r\n';
}

/** El estado del viaje: el de su viajero más retrasado (sin viajeros, «Sin revisar»). */
export function estadoVisadoViaje(estados) {
  if (!estados.length) return estadoVisado('sinRevisar');
  return estados.map(estadoVisado).reduce((peor, x) => (RANGO_SEMAFORO[x.semaforo] < RANGO_SEMAFORO[peor.semaforo] ? x : peor));
}
