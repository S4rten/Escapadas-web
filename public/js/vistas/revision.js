// ============================================================================
// REVISIÓN DEL VIAJE (4ª tanda; como RevisionViaje.swift del iPhone).
// Repasa todo lo apuntado en busca de fallos, antes de salir y durante el viaje:
//  · Noches sin alojamiento, dos alojamientos a la vez, fechas que no cuadran.
//  · Escalas muy justas o con cambio de aeropuerto, vuelos sin vuelta.
//  · Planes que chocan con un vuelo, antes de llegar o después de iros, dos a la vez.
//  · Lluvia en días con planes al aire libre, planes al aire libre de noche, festivos.
//  · Horas con las maletas a cuestas y llegadas de madrugada.
//  · Billetes sin guardar, checklist, presupuesto, regalos, coche de alquiler y zonas
//    prohibidas para el coche (ZTL, ZBE) y viñetas.
// Cada aviso se puede ignorar (se recuerda en este navegador).
// Lo que solo hace el iPhone: los horarios de apertura de los sitios y la caducidad de la app.
// ============================================================================

import {
  vuelosDe, trenesDe, alojamientosDe, actividadesDe, entradasDe, cochesDe, checklistDe,
  gastosDe, regalosDe, billetesDe
} from '../nube.js';
import { esc, hora, diaSemana, inicioDelDia, sumarDias, diasEntre, combinando, dinero } from '../util.js';
import {
  totalDias, fechaParaDia, diaDelViaje, yaVivida, haEmpezado, diasHastaInicio, nombreEntrada, tipoEntrada,
  textoPersonas, normalizarTexto
} from '../modelos.js';
import { mismoSitio, textoMinutos } from '../cerca.js';
import {
  cargarTiempo, prevision, zonaDe, lluvioso, ambienteDe, EXTERIOR, salidaYPuesta, horaDeReloj,
  emojiTiempo, descripcionTiempo
} from '../tiempo.js';
import { cargarFestivos, festivosDelViaje, nombreFestivo, esRegional } from '../festivos.js';
import { cargarZonas, revisarZonasTrafico, estadoZonas } from '../zonasTrafico.js';
import { nombrePais } from './estadisticas.js';

const NIVELES = [
  { titulo: 'Importante', icono: '🛑', color: 'var(--rojo)' },
  { titulo: 'Para revisar', icono: '⚠️', color: 'var(--naranja)' },
  { titulo: 'Para que lo sepáis', icono: 'ℹ️', color: 'var(--azul)' }
];

// ----- Avisos ignorados (en este navegador): "idEscapada|idAviso" -------------------------------

const CLAVE_IGNORADOS = 'escapadas_revision_ignorados_v1';
const leerIgnorados = () => new Set((localStorage.getItem(CLAVE_IGNORADOS) || '').split('\n').filter(Boolean));
const claveIgnorado = (p, escapadaId) => `${escapadaId}|${p.id}`;
let verIgnorados = false;

// ----- Utilidades -------------------------------------------------------------------------------

const mismoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const minutosEntre = (a, b) => Math.trunc((b - a) / 60000);

/** "3, 4 y 5" */
function textoLista(lista) {
  if (lista.length <= 1) return lista[0] || '';
  return lista.slice(0, -1).join(', ') + ' y ' + lista[lista.length - 1];
}

const nombreAloj = (h) => ((h.nombre || '').trim() ? h.nombre : 'el alojamiento');

// ----- La revisión ------------------------------------------------------------------------------

/** Repasa el viaje: { puntos: [{ id, nivel (0, 1, 2), icono, titulo, detalle, accion }], correctos: [texto] }. */
export function revisar(e) {
  const r = { puntos: [], correctos: [] };
  const ahora = new Date();
  const inicio = inicioDelDia(e.fechaInicio);
  const ultimoDia = inicioDelDia(e.fechaFin);
  const finExclusivo = sumarDias(ultimoDia, 1);
  const dias = totalDias(e);
  const dia = (f) => diaSemana(f);
  const punto = (id, nivel, icono, titulo, detalle, accion) => r.puntos.push({ id, nivel, icono, titulo, detalle, accion });

  const vuelos = vuelosDe(e.id);
  const trenes = trenesDe(e.id);
  const alojamientos = alojamientosDe(e.id);
  const actividades = actividadesDe(e.id);
  const entradas = entradasDe(e.id);

  // ---------------------------------------------------------------- Vuelos y trenes
  // Las horas «de reloj» (la hora local de cada aeropuerto, como en el billete) para
  // compararlas con las de los planes y el alojamiento; las reales para las escalas.
  const transportes = [];
  for (const v of vuelos) {
    transportes.push({
      id: v.id, nombre: `vuelo ${v.origen} → ${v.destino}`, tituloBillete: `Vuelo ${v.origen} → ${v.destino}`,
      esVuelo: true, trayecto: v.trayecto, origen: (v.origen || '').toUpperCase(), destino: (v.destino || '').toUpperCase(),
      salida: horaDeReloj(v.fechaHoraSalida, v.zonaSalida), llegada: horaDeReloj(v.fechaHoraLlegada, v.zonaLlegada),
      salidaReal: v.fechaHoraSalida, llegadaReal: v.fechaHoraLlegada,
      accion: { titulo: 'Revisar', accion: 'editarVuelo', id: v.id }
    });
  }
  for (const t of trenes) {
    transportes.push({
      id: t.id, nombre: `tren ${t.estacionOrigen} → ${t.estacionDestino}`, tituloBillete: `Tren ${t.estacionOrigen} → ${t.estacionDestino}`,
      esVuelo: false, trayecto: t.trayecto, origen: (t.estacionOrigen || '').toUpperCase(), destino: (t.estacionDestino || '').toUpperCase(),
      salida: t.fechaHoraSalida, llegada: t.fechaHoraLlegada, salidaReal: t.fechaHoraSalida, llegadaReal: t.fechaHoraLlegada,
      accion: { titulo: 'Revisar', accion: 'editarTren', id: t.id }
    });
  }
  transportes.sort((a, b) => a.salidaReal - b.salidaReal);
  const validos = transportes.filter((t) => t.llegadaReal > t.salidaReal);

  for (const t of transportes.filter((x) => x.llegadaReal <= x.salidaReal)) {
    punto(`horas-${t.id}`, 0, '⏰', `Revisad las horas del ${t.nombre}`,
      `Según lo apuntado llega antes de salir (${hora(t.salida)} → ${hora(t.llegada)}). Puede que esté mal el día o la hora.`, t.accion);
  }
  for (const t of transportes) {
    const d = inicioDelDia(t.salida);
    if (d < sumarDias(inicio, -1) || d > sumarDias(ultimoDia, 1)) {
      punto(`fuera-${t.id}`, 0, '📅', `El ${t.nombre} no cae en las fechas del viaje`,
        `Sale el ${dia(t.salida)} y el viaje es del ${dia(inicio)} al ${dia(ultimoDia)}.`, t.accion);
    }
  }

  if (e.tieneVuelos && !vuelos.length) {
    punto('sinvuelos', 1, '✈️', 'No hay vuelos apuntados',
      'Marcasteis que vais en avión. Con los vuelos apuntados tenéis avisos, el estado del vuelo y la tarjeta de embarque a mano.',
      { titulo: 'Añadir vuelo', accion: 'nuevoVuelo', escapada: e.id });
  }
  if (e.tieneTrenes && !trenes.length) {
    punto('sintrenes', 1, '🚆', 'No hay trenes apuntados',
      'Marcasteis que vais en tren. Apuntadlos para tener los avisos y el billete a mano.',
      { titulo: 'Añadir tren', accion: 'nuevoTren', escapada: e.id });
  }
  if (transportes.length) {
    const hayIda = transportes.some((t) => t.trayecto === 'Ida');
    const hayVuelta = transportes.some((t) => t.trayecto === 'Vuelta');
    if (hayIda && !hayVuelta && dias > 1) {
      const enAvion = vuelos.length > 0;
      punto('sinvuelta', 1, '↩️', 'No hay vuelta apuntada',
        `¿Volvéis en coche o falta añadir el ${enAvion ? 'vuelo' : 'tren'} de vuelta?`,
        { titulo: enAvion ? 'Añadir vuelo' : 'Añadir tren', accion: enAvion ? 'nuevoVuelo' : 'nuevoTren', escapada: e.id });
    } else if (hayIda && hayVuelta) {
      r.correctos.push('Ida y vuelta apuntadas');
    }
  }

  // Escalas: dos vuelos seguidos del mismo trayecto (no la ida y la vuelta).
  const soloVuelos = validos.filter((t) => t.esVuelo);
  for (let i = 0; i < soloVuelos.length - 1; i++) {
    const a = soloVuelos[i];
    const b = soloVuelos[i + 1];
    if ((a.trayecto === 'Ida' && b.trayecto === 'Vuelta') || (a.trayecto === 'Vuelta' && b.trayecto === 'Ida')) continue;
    if (b.destino && b.destino === a.origen) continue;
    const minutos = minutosEntre(a.llegadaReal, b.salidaReal);
    if (minutos >= 24 * 60) continue;
    if (minutos < 0) {
      punto(`escala-${a.id}-${b.id}`, 0, '🛫', `El ${b.nombre} sale antes de que llegue el anterior`,
        `El ${a.nombre} llega a las ${hora(a.llegada)} y el siguiente sale a las ${hora(b.salida)}.`, b.accion);
    } else if (a.destino && b.origen && a.destino !== b.origen) {
      punto(`aeropuerto-${a.id}-${b.id}`, 0, '🧭', 'Cambiáis de aeropuerto',
        `Llegáis a ${a.destino} y el siguiente vuelo sale de ${b.origen} ${textoMinutos(minutos)} después. Calculad bien el traslado.`);
    } else if (minutos < 60) {
      punto(`escala-${a.id}-${b.id}`, 0, '⏱️', `Escala muy justa en ${a.destino}`,
        `Solo ${textoMinutos(minutos)} entre vuelos. Si son reservas separadas, nadie os espera si el primero se retrasa.`);
    } else if (minutos > 8 * 60) {
      punto(`escala-${a.id}-${b.id}`, 2, '🛋️', `Escala larga en ${a.destino}`,
        `${textoMinutos(minutos)} entre vuelos: mirad si os da para salir del aeropuerto.`);
    }
  }

  // ---------------------------------------------------------------- Alojamiento
  const anadirAloj = { titulo: 'Añadir alojamiento', accion: 'nuevoAlojamiento', escapada: e.id };
  if (dias >= 2) {
    const sinCama = [];
    for (let n = 0; n < dias - 1; n++) {
      const noche = sumarDias(inicio, n);
      const cubierta = alojamientos.some((h) => inicioDelDia(h.entrada) <= noche && inicioDelDia(h.salida) > noche);
      if (!cubierta) sinCama.push(noche);
    }
    if (!sinCama.length) {
      if (alojamientos.length) r.correctos.push(dias === 2 ? 'Alojamiento para la noche' : `Alojamiento para las ${dias - 1} noches`);
    } else if (!alojamientos.length) {
      punto('sinalojamiento', 0, '🛏️', 'No hay alojamiento apuntado',
        `Son ${dias - 1} ${dias === 2 ? 'noche' : 'noches'}. Si dormís en casa de alguien, ignorad este aviso.`, anadirAloj);
    } else {
      const grupos = [];
      for (const n of sinCama) {
        const ultimo = grupos[grupos.length - 1];
        if (ultimo && mismoDia(sumarDias(ultimo[ultimo.length - 1], 1), n)) ultimo.push(n);
        else grupos.push([n]);
      }
      const texto = grupos.map((g) => (g.length === 1
        ? `la noche del ${dia(g[0])}`
        : `del ${dia(g[0])} al ${dia(g[g.length - 1])} (${g.length} noches)`)).join('; ');
      const clave = sinCama.map((n) => Math.floor(n.getTime() / 86400000)).join(',');
      punto(`noches-${clave}`, 0, '🛏️', sinCama.length === 1 ? 'Una noche sin alojamiento' : `${sinCama.length} noches sin alojamiento`,
        `Falta dónde dormir ${texto}.`, anadirAloj);
    }
  }

  for (let i = 0; i < alojamientos.length - 1; i++) {
    for (let j = i + 1; j < alojamientos.length; j++) {
      const a = alojamientos[i];
      const b = alojamientos[j];
      const desde = new Date(Math.max(inicioDelDia(a.entrada), inicioDelDia(b.entrada)));
      const hasta = new Date(Math.min(inicioDelDia(a.salida), inicioDelDia(b.salida)));
      const noches = diasEntre(desde, hasta);
      if (noches > 0) {
        punto(`solape-${a.id}-${b.id}`, 0, '🛏️', 'Dos alojamientos a la vez',
          `${nombreAloj(a)} y ${nombreAloj(b)} coinciden ${noches === 1 ? `la noche del ${dia(desde)}` : `${noches} noches desde el ${dia(desde)}`}. ¿Es a propósito o sobra una reserva?`,
          { titulo: `Ver ${nombreAloj(b)}`, accion: 'editarAlojamiento', id: b.id });
      }
    }
  }

  for (const h of alojamientos) {
    const revisarAloj = { titulo: 'Revisar', accion: 'editarAlojamiento', id: h.id };
    if (h.salida <= h.entrada) {
      punto(`alojhoras-${h.id}`, 0, '🛏️', `Revisad las fechas de ${nombreAloj(h)}`,
        `La salida (${dia(h.salida)}) es antes que la entrada (${dia(h.entrada)}).`, revisarAloj);
    } else if (inicioDelDia(h.entrada) < sumarDias(inicio, -1) || inicioDelDia(h.salida) > finExclusivo) {
      punto(`alojfuera-${h.id}`, 1, '📅', `${nombreAloj(h)} no cuadra con las fechas`,
        `Es del ${dia(h.entrada)} al ${dia(h.salida)} y el viaje, del ${dia(inicio)} al ${dia(ultimoDia)}.`, revisarAloj);
    }

    // Llegada: el último trayecto que llega el día de la entrada.
    const llegadas = validos.filter((t) => mismoDia(t.llegada, h.entrada));
    const t = llegadas.reduce((m, x) => (!m || x.llegada > m.llegada ? x : m), null);
    if (t) {
      const minutosAntes = minutosEntre(t.llegada, h.entrada);
      const horaLlegada = t.llegada.getHours();
      if (h.entrada.getHours() > 0 && minutosAntes >= 180) {
        punto(`consigna-in-${h.id}`, 1, '🧳', `Llegáis ${textoMinutos(minutosAntes)} antes de la entrada`,
          `El ${t.nombre} llega a las ${hora(t.llegada)} y la entrada en ${nombreAloj(h)} es a las ${hora(h.entrada)}. Preguntad si os guardan las maletas o buscad una consigna.`);
      }
      if (horaLlegada >= 22 || horaLlegada < 5) {
        punto(`tarde-${h.id}`, 1, '🌙', `Llegáis tarde a ${nombreAloj(h)}`,
          `El ${t.nombre} llega a las ${hora(t.llegada)}. Avisad al alojamiento de la hora: muchos cierran la recepción por la noche.`);
      }
    }

    // Salida: el primer trayecto que sale el día del check-out, después de dejarlo.
    const salidas = validos.filter((x) => mismoDia(x.salida, h.salida) && x.salida >= h.salida);
    const s = salidas.reduce((m, x) => (!m || x.salida < m.salida ? x : m), null);
    if (s && h.salida.getHours() > 0) {
      const minutos = minutosEntre(h.salida, s.salida);
      if (minutos >= 240) {
        punto(`consigna-out-${h.id}`, 2, '🧳', `${textoMinutos(minutos)} entre el check-out y el ${s.esVuelo ? 'vuelo' : 'tren'}`,
          `Dejáis ${nombreAloj(h)} a las ${hora(h.salida)} y el ${s.nombre} sale a las ${hora(s.salida)}. Preguntad si os guardan las maletas para aprovechar el día.`);
      }
    }
  }

  // ---------------------------------------------------------------- Planes y entradas con hora
  const conHora = [];
  for (const a of actividades) {
    if (a.todoElDia || a.completada || !a.hora) continue;
    conHora.push({ id: a.id, nombre: a.nombreSitio, hora: combinando(fechaParaDia(e, a.dia), a.hora), dia: a.dia, accion: { titulo: 'Cambiar la hora', accion: 'planEditar', id: a.id } });
  }
  for (const en of entradas) {
    if (!en.conFecha || !en.conHora) continue;
    const d = diaDelViaje(e, en.fecha);
    if (!d) continue;
    if (actividades.some((a) => a.dia === d && mismoSitio(a.nombreSitio, en.nombre))) continue;
    conHora.push({ id: en.id, nombre: nombreEntrada(en), hora: en.fecha, dia: d, accion: { titulo: 'Cambiar la hora', accion: 'editarEntrada', id: en.id } });
  }

  // Choques con vuelos y trenes (un aviso por plan como mucho).
  const avisados = new Set();
  for (const t of validos) {
    const desde = new Date(t.salida.getTime() - (t.esVuelo ? 150 : 40) * 60000);
    const hasta = new Date(t.llegada.getTime() + 30 * 60000);
    for (const p of conHora) {
      if (avisados.has(p.id)) continue;
      if (p.hora >= desde && p.hora <= hasta) {
        avisados.add(p.id);
        punto(`choque-${p.id}-${t.id}`, 0, '⚠️', `«${p.nombre}» choca con el ${t.nombre}`,
          `El plan es a las ${hora(p.hora)} y el ${t.esVuelo ? 'vuelo' : 'tren'} sale a las ${hora(t.salida)} y llega a las ${hora(t.llegada)}${t.esVuelo ? ' (hay que estar en el aeropuerto unas 2 h antes)' : ''}.`, p.accion);
      } else if (t.trayecto === 'Ida' && mismoDia(p.hora, t.llegada) && p.hora < t.llegada) {
        avisados.add(p.id);
        punto(`antes-${p.id}-${t.id}`, 1, '🛬', `«${p.nombre}» es antes de que lleguéis`,
          `El plan es a las ${hora(p.hora)} y el ${t.nombre} llega a las ${hora(t.llegada)}.`, p.accion);
      } else if (t.trayecto === 'Vuelta' && mismoDia(p.hora, t.salida) && p.hora > t.llegada) {
        avisados.add(p.id);
        punto(`despues-${p.id}-${t.id}`, 1, '🛫', `«${p.nombre}» es después de que os vayáis`,
          `El plan es a las ${hora(p.hora)} y el ${t.nombre} sale a las ${hora(t.salida)}.`, p.accion);
      }
    }
  }

  // Dos planes casi a la vez el mismo día.
  let aLaVez = 0;
  const porDia = {};
  for (const p of conHora) (porDia[p.dia] ||= []).push(p);
  for (const d of Object.keys(porDia).map(Number).sort((x, y) => x - y)) {
    const ordenada = porDia[d].sort((x, y) => x.hora - y.hora);
    for (let i = 0; i < ordenada.length - 1; i++) {
      const a = ordenada[i];
      const b = ordenada[i + 1];
      if (minutosEntre(a.hora, b.hora) < 30 && !mismoSitio(a.nombre, b.nombre)) {
        aLaVez++;
        punto(`vez-${a.id}-${b.id}`, 1, '🔀', 'Dos planes casi a la vez',
          `Día ${d}: «${a.nombre}» a las ${hora(a.hora)} y «${b.nombre}» a las ${hora(b.hora)}.`, b.accion);
      }
    }
  }
  if (conHora.length && !avisados.size && !aLaVez) {
    r.correctos.push(`Sin choques de horario (${conHora.length} ${conHora.length === 1 ? 'plan' : 'planes'} con hora)`);
  }

  // ---------------------------------------------------------------- Tiempo y luz
  const pais = (e.paisCodigo || '').toUpperCase();
  if (e.latitud != null && e.longitud != null) {
    let diasConPrevision = 0;
    let diasConLluvia = 0;
    for (let d = 1; d <= dias; d++) {
      const fecha = fechaParaDia(e, d);
      const p = fecha >= inicioDelDia(ahora) ? prevision(e.latitud, e.longitud, fecha) : null;
      if (!p) continue;
      diasConPrevision++;
      if (!lluvioso(p)) continue;
      const exteriores = actividades.filter((a) => a.dia === d && !a.completada && ambienteDe(a) === EXTERIOR);
      if (!exteriores.length) continue;
      diasConLluvia++;
      const nombres = exteriores.slice(0, 3).map((a) => `«${a.nombreSitio}»`).join(', ');
      const probabilidad = p.probabilidadLluvia != null ? `, ${p.probabilidadLluvia} % de lluvia` : '';
      punto(`lluvia-${d}`, 1, emojiTiempo(p.codigo), `Día ${d}: ${descripcionTiempo(p.codigo).toLowerCase()} con planes al aire libre`,
        `${dia(fecha)}${probabilidad}: ${nombres}. Mirad si os conviene cambiarlos por otros de interior.`);
    }
    if (diasConPrevision && !diasConLluvia) r.correctos.push('Sin lluvia prevista en los planes al aire libre');

    // Planes al aire libre después de anochecer (menos los que son de noche a propósito).
    const zona = zonaDe(e.latitud, e.longitud);
    const deNoche = ['atardecer', 'noche', 'nocturn', 'estrella', 'sunset', 'fuegos', 'luces', 'concierto', 'cena'];
    for (const a of actividades) {
      if (a.completada || a.todoElDia || !a.hora || ambienteDe(a) !== EXTERIOR) continue;
      const n = normalizarTexto(a.nombreSitio);
      if (deNoche.some((x) => n.includes(x))) continue;
      const fecha = fechaParaDia(e, a.dia);
      const sol = salidaYPuesta(fecha, e.latitud, e.longitud);
      if (!sol) continue;
      const puesta = horaDeReloj(sol.puesta, zona);
      const horaPlan = combinando(fecha, a.hora);
      if (horaPlan - puesta > 20 * 60000) {
        punto(`noche-${a.id}`, 2, '🌙', `«${a.nombreSitio}» será de noche`,
          `Día ${a.dia} a las ${hora(horaPlan)}, y anochece a las ${hora(puesta)}. Si es al aire libre, igual conviene antes.`,
          { titulo: 'Cambiar la hora', accion: 'planEditar', id: a.id });
      }
    }
  } else {
    punto('sincoordenadas', 2, '📍', 'El destino no está situado en el mapa',
      'Editad la escapada y guardadla otra vez (con el país si hace falta, por ejemplo «Oporto, Portugal»): así tendréis el tiempo, el mapa y los festivos.',
      { titulo: 'Editar escapada', accion: 'editarEscapada', id: e.id });
  }

  // Festivos con planes.
  for (const { dia: d, festivo } of festivosDelViaje(e)) {
    const tienePlanes = actividades.some((a) => a.dia === d)
      || entradas.some((en) => en.conFecha && diaDelViaje(e, en.fecha) === d);
    if (!tienePlanes) continue;
    punto(`festivo-${d}`, 2, '🎉', `Día ${d} es festivo en ${nombrePais(pais)}`,
      `${nombreFestivo(festivo)} (${festivo.localName})${esRegional(festivo) ? ', solo en algunas regiones' : ''}. Muchos museos y tiendas cierran o cambian de horario: comprobad los planes de ese día.`);
  }

  // Días sin nada (sin contar el primero y el último, que suelen ser de viaje).
  if (dias >= 3 && actividades.length) {
    const vacios = [];
    for (let d = 2; d <= dias - 1; d++) {
      const conAlgo = actividades.some((a) => a.dia === d) || entradas.some((en) => en.conFecha && diaDelViaje(e, en.fecha) === d);
      if (!conAlgo) vacios.push(d);
    }
    if (vacios.length) {
      punto(`vacios-${vacios.join(',')}`, 2, '🗓️', vacios.length === 1 ? 'Un día sin planes' : `${vacios.length} días sin planes`,
        `${vacios.length === 1 ? 'El día' : 'Los días'} ${textoLista(vacios.map(String))} no ${vacios.length === 1 ? 'tiene' : 'tienen'} nada apuntado. ¿Días libres o falta organizarlos?`);
    }
  }

  // Entradas sin día o fuera del viaje.
  for (const en of entradas) {
    const emoji = tipoEntrada(en.tipo)[1];
    if (!en.conFecha) {
      punto(`entradasindia-${en.id}`, 2, emoji, `«${nombreEntrada(en)}» no tiene día`,
        'Ponedle día (y hora si la tiene) para que salga en el Plan y os avise antes.',
        { titulo: 'Ponerle día', accion: 'editarEntrada', id: en.id });
    } else if (!diaDelViaje(e, en.fecha)) {
      punto(`entradafuera-${en.id}`, 0, emoji, `«${nombreEntrada(en)}» es fuera del viaje`,
        `La entrada es del ${dia(en.fecha)} y el viaje, del ${dia(inicio)} al ${dia(ultimoDia)}.`,
        { titulo: 'Revisar', accion: 'editarEntrada', id: en.id });
    }
  }

  // ---------------------------------------------------------------- Billetes, preparativos y dinero
  let conBillete = 0;
  for (const t of validos) {
    const falta = t.salidaReal - ahora;
    if (!(falta > -3600000 && falta < 72 * 3600000)) continue;
    if (!billetesDe(t.id).length) {
      punto(`billete-${t.id}`, 1, '🎫', t.esVuelo ? `Sin tarjeta de embarque del ${t.nombre}` : `Sin billete del ${t.nombre}`,
        t.esVuelo
          ? `Sale el ${dia(t.salida)} a las ${hora(t.salida)}. Haced el check-in online y guardad aquí la tarjeta para tenerla a mano.`
          : `Sale el ${dia(t.salida)} a las ${hora(t.salida)}. Guardad aquí el billete para tenerlo a mano.`,
        { titulo: t.esVuelo ? 'Añadir tarjeta' : 'Añadir billete', accion: 'verBilletes', reserva: t.id, escapada: e.id, tituloBillete: t.tituloBillete });
    } else {
      conBillete++;
    }
  }
  if (conBillete) r.correctos.push('Billetes de los próximos trayectos guardados');

  for (const v of vuelos) {
    if ((v.numeroVuelo || '').trim() || v.fechaHoraSalida <= ahora) continue;
    punto(`numvuelo-${v.id}`, 2, '✈️', `Falta el número del vuelo ${v.origen} → ${v.destino}`,
      'Con él, el día del vuelo el iPhone os avisa de retrasos y de la puerta.',
      { titulo: 'Añadirlo', accion: 'editarVuelo', id: v.id });
  }

  if (!haEmpezado(e)) {
    const lista = checklistDe(e.id);
    const pendientes = lista.filter((x) => !x.completado);
    const faltan = diasHastaInicio(e);
    if (faltan <= 3 && pendientes.length) {
      punto('maleta', 1, '🧳', `Quedan ${pendientes.length} ${pendientes.length === 1 ? 'cosa' : 'cosas'} en la checklist`,
        pendientes.slice(0, 4).map((x) => x.texto).join(', ') + (pendientes.length > 4 ? '…' : ''));
    } else if (faltan <= 7 && !lista.length) {
      punto('maletavacia', 2, '🧳', 'La checklist está vacía', 'En la pestaña Lista podéis apuntar la maleta y las tareas antes de salir.');
    } else if (lista.length && !pendientes.length) {
      r.correctos.push('Checklist completa');
    }
  }

  if (e.presupuesto > 0) {
    const total = gastosDe(e.id).reduce((s, g) => s + (g.importe || 0), 0);
    if (total > e.presupuesto) {
      punto('presupuesto', 1, '💶', 'Os habéis pasado del presupuesto',
        `Lleváis ${dinero(total)} de ${dinero(e.presupuesto)} (${dinero(total - e.presupuesto)} de más).`);
    } else {
      r.correctos.push(`Dentro del presupuesto (${dinero(total)} de ${dinero(e.presupuesto)})`);
    }
  }

  const faltanRegalos = regalosDe(e.id).filter((x) => !x.comprado);
  const hoy = diaDelViaje(e, ahora);
  if (faltanRegalos.length && hoy && hoy >= dias - 1) {
    punto(`regalos-${hoy}`, 2, '🎁', `Quedan ${faltanRegalos.length} ${faltanRegalos.length === 1 ? 'regalo' : 'regalos'} por comprar`,
      `Para ${textoPersonas(faltanRegalos)}. En «¿Y ahora qué?» os salen tiendas de recuerdos cerca.`);
  }

  // ---------------------------------------------------------------- Coche de alquiler y zonas
  const delCoche = revisarCoches(e);
  r.puntos.push(...delCoche.puntos);
  r.correctos.push(...delCoche.correctos);
  const deZonas = revisarZonasTrafico(e);
  r.puntos.push(...deZonas.puntos);
  r.correctos.push(...deZonas.correctos);
  return r;
}

/** Que la recogida y la devolución cuadren con el viaje y con los vuelos o trenes (CocheAlquiler.swift). */
function revisarCoches(e) {
  const r = { puntos: [], correctos: [] };
  const coches = cochesDe(e.id);
  if (!coches.length) return r;
  const ahora = new Date();
  const inicio = inicioDelDia(e.fechaInicio);
  const ultimoDia = inicioDelDia(e.fechaFin);
  const dia = (f) => diaSemana(f);
  const punto = (id, nivel, icono, titulo, detalle, accion) => r.puntos.push({ id, nivel, icono, titulo, detalle, accion });

  const llegadasIda = [];
  const salidasVuelta = [];
  for (const v of vuelosDe(e.id)) {
    if (v.trayecto === 'Vuelta') salidasVuelta.push({ nombre: 'vuelo', hora: horaDeReloj(v.fechaHoraSalida, v.zonaSalida), esVuelo: true });
    else llegadasIda.push({ nombre: 'vuelo', hora: horaDeReloj(v.fechaHoraLlegada, v.zonaLlegada) });
  }
  for (const t of trenesDe(e.id)) {
    if (t.trayecto === 'Vuelta') salidasVuelta.push({ nombre: 'tren', hora: t.fechaHoraSalida, esVuelo: false });
    else llegadasIda.push({ nombre: 'tren', hora: t.fechaHoraLlegada });
  }

  for (const c of coches) {
    const revisarCoche = { titulo: 'Revisar', accion: 'editarCoche', id: c.id };
    if (c.devolucion <= c.recogida) {
      punto(`coche-horas-${c.id}`, 0, '🚗', 'Revisad las horas del coche',
        `La devolución (${dia(c.devolucion)}, ${hora(c.devolucion)}) es antes que la recogida (${dia(c.recogida)}, ${hora(c.recogida)}).`, revisarCoche);
      continue;
    }
    if (inicioDelDia(c.recogida) < sumarDias(inicio, -1) || inicioDelDia(c.devolucion) > sumarDias(ultimoDia, 1)) {
      punto(`coche-fuera-${c.id}`, 0, '📅', 'El coche no cuadra con las fechas del viaje',
        `Es del ${dia(c.recogida)} al ${dia(c.devolucion)} y el viaje, del ${dia(inicio)} al ${dia(ultimoDia)}.`, revisarCoche);
    }

    // Recogerlo antes de llegar.
    const llegada = llegadasIda.filter((x) => mismoDia(x.hora, c.recogida)).reduce((m, x) => (!m || x.hora > m.hora ? x : m), null);
    if (llegada && llegada.hora > c.recogida) {
      punto(`coche-llegada-${c.id}`, 1, '🛬', 'Recogéis el coche antes de llegar',
        `La recogida es a las ${hora(c.recogida)} y el ${llegada.nombre} llega a las ${hora(llegada.hora)}. Poned una hora posterior y, si os retrasáis, avisad a la oficina: algunas cierran o dan el coche a otro.`, revisarCoche);
    }

    // Devolverlo con margen antes del vuelo o tren de vuelta.
    const salida = salidasVuelta.filter((x) => mismoDia(x.hora, c.devolucion)).reduce((m, x) => (!m || x.hora < m.hora ? x : m), null);
    if (salida) {
      const margen = minutosEntre(c.devolucion, salida.hora);
      if (margen < 0) {
        punto(`coche-vuelta-${c.id}`, 0, '⏰', `Devolvéis el coche después de que salga el ${salida.nombre}`,
          `La devolución es a las ${hora(c.devolucion)} y el ${salida.nombre} de vuelta sale a las ${hora(salida.hora)}.`, revisarCoche);
      } else if (margen < (salida.esVuelo ? 90 : 30)) {
        punto(`coche-justo-${c.id}`, 1, '⏱️', 'Devolución del coche muy justa',
          `Solo ${margen} min entre dejar el coche y el ${salida.nombre}. Contad con la cola de la devolución${salida.esVuelo ? ', el traslado a la terminal y el control' : ''}.`, revisarCoche);
      } else {
        r.correctos.push('El coche se devuelve con tiempo antes de la vuelta');
      }
    }

    // El día de la recogida: fotos del coche.
    if (ahora >= new Date(c.recogida.getTime() - 3 * 3600000) && ahora <= new Date(c.recogida.getTime() + 12 * 3600000)) {
      const fotos = billetesDe(c.id).filter((b) => !String(b.titulo || '').startsWith('Devolución'));
      if (!fotos.length) {
        punto(`coche-fotos-${c.id}`, 1, '📸', 'Haced fotos del coche al recogerlo',
          'Cada lado, los golpes y arañazos, el cuentakilómetros y el combustible. Quedan con la fecha por si luego os cobran algo que ya tenía.',
          { titulo: 'Guardar fotos', accion: 'verBilletes', reserva: c.id, escapada: e.id, tituloBillete: c.empresa ? `Coche · ${c.empresa}` : 'Coche de alquiler' });
      }
    }

    // El día de la devolución con lleno/lleno: repostar cerca de la oficina.
    if (c.combustible === 'lleno' && mismoDia(c.devolucion, ahora) && ahora < c.devolucion) {
      punto(`coche-gasolina-${c.id}`, 2, '⛽', 'Devolved el coche con el depósito lleno',
        `Echad gasolina cerca de la oficina antes de las ${hora(c.devolucion)}: si no, os cobran el combustible bastante más caro. Guardad el tique.`);
    }
  }
  return r;
}

// ----- Datos que hacen falta (tiempo, festivos y zonas) --------------------------------------------

/** Pide lo que falte; al llegar, la pantalla se repinta sola. */
export function prepararRevision(e) {
  if (e.latitud != null && e.longitud != null) cargarTiempo(e.latitud, e.longitud);
  cargarFestivos(e);
  cargarZonas(e);
}

// ----- Aviso en la ficha (solo si hay algo importante, y cerca del viaje) -------------------------

export function htmlAviso(e) {
  if (yaVivida(e) || !(haEmpezado(e) || diasHastaInicio(e) <= 30)) return '';
  prepararRevision(e);
  const ignorados = leerIgnorados();
  const importantes = revisar(e).puntos.filter((p) => p.nivel === 0 && !ignorados.has(claveIgnorado(p, e.id)));
  if (!importantes.length) return '';
  return `
    <a class="tarjeta fila-aviso" href="#/e/${encodeURIComponent(e.id)}/revision">
      <div style="font-size:26px">🛑</div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:700">${importantes.length === 1 ? '1 cosa importante que revisar' : `${importantes.length} cosas importantes que revisar`}</div>
        <div class="nota" style="margin:2px 0 0">${esc(importantes.slice(0, 2).map((p) => p.titulo).join(' · '))}</div>
      </div>
      <div class="nota" style="margin:0">›</div>
    </a>`;
}

// ----- Pantalla -------------------------------------------------------------------------------------

function botonAccion(a) {
  if (!a) return '';
  const datos = [
    a.id && `data-id="${esc(a.id)}"`,
    a.escapada && `data-escapada="${esc(a.escapada)}"`,
    a.reserva && `data-reserva="${esc(a.reserva)}"`,
    a.tituloBillete && `data-titulo="${esc(a.tituloBillete)}"`
  ].filter(Boolean).join(' ');
  return `<button class="mini principal" data-accion="${esc(a.accion)}" ${datos}>${esc(a.titulo)} ›</button>`;
}

function fila(p, e, ignorado) {
  return `
    <div class="fila" style="align-items:flex-start">
      <div class="icono">${esc(p.icono)}</div>
      <div class="cuerpo">
        <div class="titulo" style="font-weight:600">${esc(p.titulo)}</div>
        <div class="sub">${esc(p.detalle)}</div>
        <div class="acciones" style="margin:8px 0 0">
          ${ignorado ? '' : botonAccion(p.accion)}
          <button class="enlace" data-accion="revIgnorar" data-escapada="${esc(e.id)}" data-punto="${esc(p.id)}" data-ignorar="${ignorado ? '0' : '1'}">${ignorado ? 'Volver a mostrar' : 'Ignorar'}</button>
        </div>
      </div>
    </div>`;
}

export function pintar(e) {
  prepararRevision(e);
  const resultado = revisar(e);
  const ignorados = leerIgnorados();
  const visibles = resultado.puntos.filter((p) => !ignorados.has(claveIgnorado(p, e.id)));
  const ocultos = resultado.puntos.filter((p) => ignorados.has(claveIgnorado(p, e.id)));
  const cuenta = (n) => visibles.filter((p) => p.nivel === n).length;
  const [importantes, paraRevisar, info] = [cuenta(0), cuenta(1), cuenta(2)];

  let explicacion;
  if (yaVivida(e)) explicacion = 'Este viaje ya pasó: la revisión sirve sobre todo antes y durante el viaje.';
  else if (!importantes && !paraRevisar && !info) explicacion = 'He repasado reservas, horarios, planes, tiempo, billetes y presupuesto.';
  else explicacion = `${paraRevisar} para revisar · ${info} para que lo sepáis`;

  let html = `
    <div class="tarjeta" style="display:flex;gap:14px;align-items:center">
      <div style="font-size:44px">${importantes ? '🚨' : paraRevisar ? '🧐' : '✅'}</div>
      <div>
        <div style="font-weight:700;font-size:18px">${importantes
          ? `${importantes} ${importantes === 1 ? 'cosa importante' : 'cosas importantes'}`
          : paraRevisar ? 'Casi todo listo' : '¡Todo en orden!'}</div>
        <div class="nota" style="margin:2px 0 0">${esc(explicacion)}</div>
      </div>
    </div>
    ${estadoZonas.consultando ? '<p class="nota">⏳ Mirando en OpenStreetMap si el centro o el alojamiento están en una zona restringida para el coche (puede tardar un minuto)…</p>' : ''}`;

  NIVELES.forEach((nivel, n) => {
    const delNivel = visibles.filter((p) => p.nivel === n);
    if (!delNivel.length) return;
    html += `<h2 style="color:${nivel.color}">${nivel.icono} ${nivel.titulo}</h2>
      <div class="lista">${delNivel.map((p) => fila(p, e, false)).join('')}</div>`;
  });

  if (resultado.correctos.length) {
    html += `<h2>Comprobado y en orden</h2><div class="lista">${resultado.correctos.map((t) =>
      `<div class="fila"><div class="icono">✅</div><div class="cuerpo">${esc(t)}</div></div>`).join('')}</div>`;
  }

  if (ocultos.length) {
    html += `<h2><button class="enlace" data-accion="revVerIgnorados">${verIgnorados ? '▾' : '▸'} Ignorados (${ocultos.length})</button></h2>
      ${verIgnorados ? `<div class="lista">${ocultos.map((p) => fila(p, e, true)).join('')}</div>` : ''}
      <p class="nota">Lo ignorado solo se oculta en este navegador.</p>`;
  }

  html += `<p class="nota">El tiempo es de Open-Meteo, los festivos de date.nager.at y las zonas para el coche de OpenStreetMap.
    Los horarios de apertura de los sitios solo los revisa el iPhone.</p>`;
  return html;
}

export const acciones = {
  revIgnorar(el) {
    const conjunto = leerIgnorados();
    const clave = `${el.dataset.escapada}|${el.dataset.punto}`;
    if (el.dataset.ignorar === '1') conjunto.add(clave);
    else conjunto.delete(clave);
    try { localStorage.setItem(CLAVE_IGNORADOS, [...conjunto].sort().join('\n')); } catch { /* lleno */ }
    window.dispatchEvent(new Event('escapadas:repintar'));
  },
  revVerIgnorados() {
    verIgnorados = !verIgnorados;
    window.dispatchEvent(new Event('escapadas:repintar'));
  }
};
