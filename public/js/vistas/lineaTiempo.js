// ============================================================================
// LÍNEA DE TIEMPO DEL VIAJE (rediseño, 1ª tanda): la escapada de un vistazo, con
// los días de izquierda a derecha y, en filas, los vuelos y trenes, el alojamiento,
// el coche de alquiler, las entradas y cuántos planes hay cada día. Cada barra se
// toca para abrir su reserva. La raya roja es el momento actual.
// Las horas de los vuelos son las del billete (la hora de cada aeropuerto).
// ============================================================================

import { vuelosDe, trenesDe, alojamientosDe, cochesDe, entradasDe, actividadesDe } from '../nube.js';
import { esc, hora, diaSemana, inicioDelDia, sumarDias } from '../util.js';
import { totalDias, fechaParaDia, diaDelViaje, nombreEntrada, tipoEntrada } from '../modelos.js';
import { horaDeReloj } from '../tiempo.js';
import { colorDia } from './revista.js';

const ALTO_CARRIL = 30;

/** Reparte en carriles (filas) lo que se pisa: [{ desde, hasta (en %) }] -> carril de cada uno. */
function carriles(items) {
  const finales = [];
  for (const it of [...items].sort((a, b) => a.desde - b.desde)) {
    let c = finales.findIndex((fin) => fin <= it.desde);
    if (c === -1) {
      c = finales.length;
      finales.push(0);
    }
    finales[c] = it.hasta + 0.6;
    it.carril = c;
  }
  return Math.max(1, finales.length);
}

function fila(etiqueta, items, dias) {
  if (!items.length) return '';
  const n = carriles(items);
  return `
    <div class="lt-etiqueta">${etiqueta}</div>
    <div class="lt-pista" style="--dias:${dias};height:${n * ALTO_CARRIL + 8}px">
      ${items.map((it) => it.html.replace('{{arriba}}', String(4 + it.carril * ALTO_CARRIL))).join('')}
    </div>`;
}

export function pintar(e) {
  const dias = totalDias(e);
  const inicio = inicioDelDia(e.fechaInicio).getTime();
  const fin = sumarDias(new Date(inicio), dias).getTime();
  const total = fin - inicio;
  const pct = (t) => Math.min(100, Math.max(0, ((t - inicio) / total) * 100));
  const dentro = (t) => t >= inicio && t <= fin;

  /** Barra de un tramo (hotel, coche). Lo que se sale del viaje se corta, con el borde recto. */
  const barra = (desde, hasta, texto, titulo, color, accion, id) => {
    if (hasta < inicio || desde > fin) return null;
    const a = pct(desde);
    const b = Math.max(pct(hasta), a + 1.2);
    return {
      desde: a,
      hasta: b,
      html: `<button class="lt-barra ${desde < inicio ? 'corta-izq' : ''} ${hasta > fin ? 'corta-der' : ''}"
        style="left:${a}%;width:${b - a}%;top:{{arriba}}px;--color:${color}" title="${esc(titulo)}"
        data-accion="${accion}" data-id="${esc(id)}">${esc(texto)}</button>`
    };
  };
  /** Etiqueta de un momento (un vuelo, una entrada). Ocupa más de lo que dura, para que se lea. */
  const chip = (momento, texto, titulo, color, accion, id) => {
    if (!dentro(momento)) return null;
    const a = pct(momento);
    const izquierda = Math.min(a, 100 - 16);
    return {
      desde: izquierda,
      hasta: izquierda + 16,
      html: `<button class="lt-chip" style="left:${izquierda}%;top:{{arriba}}px;--color:${color}" title="${esc(titulo)}"
        data-accion="${accion}" data-id="${esc(id)}">${esc(texto)}</button>`
    };
  };

  // Vuelos y trenes (en la hora del billete).
  const transporte = [];
  for (const v of vuelosDe(e.id)) {
    const s = horaDeReloj(v.fechaHoraSalida, v.zonaSalida);
    const l = horaDeReloj(v.fechaHoraLlegada, v.zonaLlegada);
    transporte.push(chip(s.getTime(), `✈️ ${v.origen}→${v.destino} ${hora(s)}`,
      `Vuelo ${v.origen} → ${v.destino}: ${diaSemana(s)} ${hora(s)} – ${hora(l)}${v.numeroVuelo ? ` · ${v.numeroVuelo}` : ''}`,
      '#2f80ed', 'editarVuelo', v.id));
  }
  for (const t of trenesDe(e.id)) {
    transporte.push(chip(t.fechaHoraSalida.getTime(), `🚂 ${t.estacionOrigen}→${t.estacionDestino} ${hora(t.fechaHoraSalida)}`,
      `Tren ${t.estacionOrigen} → ${t.estacionDestino}: ${diaSemana(t.fechaHoraSalida)} ${hora(t.fechaHoraSalida)} – ${hora(t.fechaHoraLlegada)}`,
      '#00a3a3', 'editarTren', t.id));
  }

  const alojamiento = alojamientosDe(e.id).map((h) => {
    const noches = Math.max(0, Math.round((inicioDelDia(h.salida) - inicioDelDia(h.entrada)) / 86400000));
    const nombre = h.nombre || 'Alojamiento';
    return barra(h.entrada.getTime(), h.salida.getTime(), `🛏️ ${nombre}${noches ? ` · ${noches} ${noches === 1 ? 'noche' : 'noches'}` : ''}`,
      `${nombre}: ${diaSemana(h.entrada)} ${hora(h.entrada)} → ${diaSemana(h.salida)} ${hora(h.salida)}`, '#9b51e0', 'editarAlojamiento', h.id);
  });

  const coches = cochesDe(e.id).map((c) => barra(c.recogida.getTime(), c.devolucion.getTime(),
    `🚗 ${c.empresa || 'Coche de alquiler'}`,
    `Coche: recogida ${diaSemana(c.recogida)} ${hora(c.recogida)} · devolución ${diaSemana(c.devolucion)} ${hora(c.devolucion)}`,
    '#f2994a', 'editarCoche', c.id));

  const entradas = entradasDe(e.id).filter((en) => en.conFecha).map((en) => {
    const momento = en.conHora ? en.fecha : new Date(inicioDelDia(en.fecha).getTime() + 12 * 3600000);
    return chip(momento.getTime(), `${tipoEntrada(en.tipo)[1]} ${nombreEntrada(en)}${en.conHora ? ` ${hora(en.fecha)}` : ''}`,
      `${nombreEntrada(en)}: ${diaSemana(en.fecha)}${en.conHora ? ` ${hora(en.fecha)}` : ''}`, '#e0457b', 'editarEntrada', en.id);
  });

  // Planes: cuántos hay cada día (con el color del día).
  const actividades = actividadesDe(e.id);
  const planes = [];
  for (let d = 1; d <= dias; d++) {
    const n = actividades.filter((a) => a.dia === d).length;
    if (!n) continue;
    const a = ((d - 1) / dias) * 100;
    planes.push({
      desde: a,
      hasta: a + 100 / dias - 1,
      html: `<button class="lt-barra" data-accion="irADia" data-dia="${d}"
        style="left:calc(${a}% + 6px);width:calc(${100 / dias}% - 12px);top:{{arriba}}px;--color:${colorDia(d)}"
        title="Día ${d}: ${n} ${n === 1 ? 'plan' : 'planes'} (ver en el horario)">📍 ${n} ${n === 1 ? 'plan' : 'planes'}</button>`
    });
  }

  const ahora = Date.now();
  const hoy = diaDelViaje(e, new Date());
  const cabecera = Array.from({ length: dias }, (_, i) => {
    const f = fechaParaDia(e, i + 1);
    return `<div class="${hoy === i + 1 ? 'hoy' : ''}"><b style="color:${colorDia(i + 1)}">${i + 1}</b> · ${esc(diaSemana(f))}</div>`;
  }).join('');

  const filas = fila('✈️ Viaje', transporte.filter(Boolean), dias)
    + fila('🛏️ Dormir', alojamiento.filter(Boolean), dias)
    + fila('🚗 Coche', coches.filter(Boolean), dias)
    + fila('🎟️ Entradas', entradas.filter(Boolean), dias)
    + fila('📍 Planes', planes, dias);

  const vacia = !transporte.some(Boolean) && !alojamiento.some(Boolean) && !coches.some(Boolean) && !entradas.some(Boolean);
  return `
    <div class="linea-tiempo" data-scroll-id="lt-${esc(e.id)}">
      <div class="lt-rejilla" style="position:relative">
        <div></div>
        <div class="lt-cab-dias" style="--dias:${dias}">${cabecera}</div>
        ${filas || '<div></div><div class="nota" style="padding:12px 0">Todavía no hay nada apuntado.</div>'}
        ${ahora >= inicio && ahora <= fin ? `<div class="lt-ahora" style="left:calc(132px + (100% - 132px) * ${pct(ahora) / 100})" title="Ahora"></div>` : ''}
      </div>
    </div>
    ${vacia ? '<p class="nota">Cuando apuntéis vuelos, trenes, alojamiento, coche o entradas en Reservas, saldrán aquí en su día y su hora.</p>' : ''}`;
}
