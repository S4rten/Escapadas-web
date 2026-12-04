// ============================================================================
// HORARIO DEL VIAJE (rediseño, 1ª tanda): los días en columnas, uno al lado de
// otro, y las horas hacia abajo, como la semana de un calendario.
//  · Los planes se ARRASTRAN con el ratón a otro día o a otra hora (se redondea al
//    cuarto de hora). Arriba de cada día van los planes sin hora y los de todo el
//    día: soltar un plan ahí le quita la hora.
//  · Las ideas (pestaña Lista) también se arrastran al horario.
//  · Doble clic en una hora libre (o ＋ en el día) para añadir un plan.
//  · Los vuelos, trenes, hoteles, entradas y el coche salen en su hora, fijos y
//    rayados: se tocan para abrir su formulario.
//  · Después de mover algo sale «Deshacer» unos segundos.
// Se guarda el día y la hora del plan, igual que en el iPhone: allí sale igual.
// ============================================================================

import {
  nube, actividadesDe, vuelosDe, trenesDe, alojamientosDe, entradasDe, cochesDe, ideasDe,
  guardar, cambiar, quitarCampos, borrar, escapada as buscarEscapada, esEmpresa
} from '../nube.js';
import { esc, hora, combinando, diaSemana } from '../util.js';
import {
  totalDias, fechaParaDia, diaDelViaje, nuevaActividad, tipoEntrada, nombreEntrada, normalizarTexto, puntuacion
} from '../modelos.js';
import { prevision, emojiTiempo, horaDeReloj, cargarTiempo } from '../tiempo.js';
import { festivoDe, nombreFestivo, cargarFestivos } from '../festivos.js';
import { colorDia } from './revista.js';
import { ordenPlan } from './proximas.js';
import { abrirFormulario, avisoConAccion } from '../ui.js';

export const PX_HORA = 46;            // alto de una hora en el horario
const PASO = 15;                      // al soltar, se redondea a cuartos de hora
const DURACION_PLAN = 60;             // los planes no tienen duración: se dibujan de 1 hora
const VISIBLE_MINIMO = 30;            // lo más corto que se dibuja algo (para que se lea)
const ANCHO_HORAS = 58;               // la columna de las horas

const ideasAbiertas = new Set();      // escapadas con la bandeja de ideas abierta

const minutosDe = (d) => d.getHours() * 60 + d.getMinutes();
const mismoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const textoHora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** La fecha y hora de un plan: el día del viaje con esa hora. */
function aFecha(e, dia, minuto) {
  return combinando(fechaParaDia(e, dia), new Date(2000, 0, 1, Math.floor(minuto / 60), minuto % 60));
}

// ----- Lo que hay cada día --------------------------------------------------------------------

function delDia(e, d) {
  const fecha = fechaParaDia(e, d);
  const conHora = [];
  const sinHora = [];
  const reserva = (momento, icono, titulo, accion, id, finMomento = null) => {
    const inicio = minutosDe(momento);
    if (!finMomento && inicio === 0) {
      sinHora.push({ tipo: 'reserva', icono, titulo, accion, id });
      return;
    }
    let fin = finMomento && mismoDia(finMomento, momento) ? minutosDe(finMomento) : finMomento ? 24 * 60 : inicio + 30;
    if (fin <= inicio) fin = inicio + 30;
    const sub = finMomento ? `${hora(momento)} – ${hora(finMomento)}${mismoDia(finMomento, momento) ? '' : ' (+1)'}` : hora(momento);
    conHora.push({ tipo: 'reserva', icono, titulo, sub, accion, id, inicio, fin });
  };

  for (const a of actividadesDe(e.id).filter((x) => x.dia === d).sort(ordenPlan)) {
    if (a.hora && !a.todoElDia) {
      const inicio = minutosDe(a.hora);
      conHora.push({ tipo: 'plan', a, id: a.id, inicio, fin: Math.min(24 * 60, inicio + DURACION_PLAN) });
    } else {
      sinHora.push({ tipo: 'plan', a, id: a.id });
    }
  }
  for (const v of vuelosDe(e.id)) {
    const s = horaDeReloj(v.fechaHoraSalida, v.zonaSalida);
    if (mismoDia(s, fecha)) reserva(s, '✈️', `${v.origen} → ${v.destino}${v.numeroVuelo ? ` · ${v.numeroVuelo}` : ''}`, 'editarVuelo', v.id, horaDeReloj(v.fechaHoraLlegada, v.zonaLlegada));
  }
  for (const t of trenesDe(e.id)) {
    if (mismoDia(t.fechaHoraSalida, fecha)) reserva(t.fechaHoraSalida, '🚂', `${t.estacionOrigen} → ${t.estacionDestino}`, 'editarTren', t.id, t.fechaHoraLlegada);
  }
  for (const h of alojamientosDe(e.id)) {
    if (mismoDia(h.entrada, fecha)) reserva(h.entrada, '🛏️', `Entrada: ${h.nombre || 'alojamiento'}`, 'editarAlojamiento', h.id);
    if (mismoDia(h.salida, fecha)) reserva(h.salida, '🧳', `Salida: ${h.nombre || 'alojamiento'}`, 'editarAlojamiento', h.id);
  }
  for (const en of entradasDe(e.id)) {
    if (!en.conFecha || !mismoDia(en.fecha, fecha)) continue;
    const icono = tipoEntrada(en.tipo)[1];
    if (en.conHora) {
      const inicio = minutosDe(en.fecha);
      conHora.push({ tipo: 'reserva', icono, titulo: nombreEntrada(en), sub: hora(en.fecha), accion: 'editarEntrada', id: en.id, inicio, fin: Math.min(24 * 60, inicio + 60) });
    } else {
      sinHora.push({ tipo: 'reserva', icono, titulo: nombreEntrada(en), accion: 'editarEntrada', id: en.id });
    }
  }
  for (const c of cochesDe(e.id)) {
    if (mismoDia(c.recogida, fecha)) reserva(c.recogida, '🔑', `Recoger el coche${c.empresa ? ` (${c.empresa})` : ''}`, 'editarCoche', c.id);
    if (mismoDia(c.devolucion, fecha)) reserva(c.devolucion, '🏁', `Devolver el coche${c.empresa ? ` (${c.empresa})` : ''}`, 'editarCoche', c.id);
  }
  for (const it of conHora) it.finVisible = Math.max(it.fin, it.inicio + VISIBLE_MINIMO);
  repartirCarriles(conHora);
  return { fecha, conHora, sinHora };
}

/** Lo que coincide en el tiempo se pone lado a lado (cada cosa en su carril). */
function repartirCarriles(items) {
  items.sort((a, b) => a.inicio - b.inicio || b.finVisible - a.finVisible);
  let grupo = [];
  let finGrupo = -1;
  const cerrar = () => {
    const n = grupo.reduce((m, x) => Math.max(m, x.carril + 1), 1);
    for (const x of grupo) x.carriles = n;
    grupo = [];
    finGrupo = -1;
  };
  for (const it of items) {
    if (grupo.length && it.inicio >= finGrupo) cerrar();
    const ocupados = new Set(grupo.filter((x) => x.finVisible > it.inicio).map((x) => x.carril));
    let c = 0;
    while (ocupados.has(c)) c++;
    it.carril = c;
    grupo.push(it);
    finGrupo = Math.max(finGrupo, it.finVisible);
  }
  if (grupo.length) cerrar();
}

// ----- Piezas -----------------------------------------------------------------------------------

function htmlBloque(it, e, d, desde) {
  const top = ((it.inicio - desde * 60) * PX_HORA) / 60;
  const alto = ((it.finVisible - it.inicio) * PX_HORA) / 60 - 3;
  const posicion = `top:${top}px;height:${alto}px;--carril:${it.carril};--carriles:${it.carriles}`;
  if (it.tipo === 'plan') {
    const a = it.a;
    return `
      <div class="bloque ${a.completada ? 'hecho' : ''}" style="${posicion};--color:${colorDia(d)}" draggable="true"
        data-arrastre="plan" data-id="${esc(a.id)}" data-escapada="${esc(e.id)}" data-accion="planEditar"
        title="${esc(a.nombreSitio || 'Plan')} · arrastradlo para cambiarlo de día o de hora">
        <div class="bq-hora">${esc(hora(a.hora))}${a.completada ? ' · ✓' : ''}${a.latitud != null ? ' · 📍' : ''}</div>
        <div class="bq-titulo">${esEmpresa() && a.esReunion ? '💼 ' : ''}${esc(a.nombreSitio || 'Plan')}</div>
        ${a.direccion && alto > 56 ? `<div class="bq-sub">${esc(a.direccion)}</div>` : ''}
      </div>`;
  }
  // Lo corto (una entrada al hotel, recoger el coche…) va en una sola línea.
  const compacto = alto < 40;
  return `
    <div class="bloque reserva ${compacto ? 'compacto' : ''}" style="${posicion}" data-accion="${it.accion}" data-id="${esc(it.id)}" title="${esc(`${it.titulo} · ${it.sub}`)}">
      <span class="bq-hora">${esc(it.icono)} ${esc(it.sub)}</span>
      ${compacto ? '' : '<br>'}<span class="bq-titulo">${esc(it.titulo)}</span>
    </div>`;
}

function htmlChip(it, e, d) {
  if (it.tipo === 'plan') {
    const a = it.a;
    return `<div class="chip-plan ${a.completada ? 'hecho' : ''}" style="--color:${colorDia(d)}" draggable="true"
      data-arrastre="plan" data-id="${esc(a.id)}" data-escapada="${esc(e.id)}" data-accion="planEditar"
      title="${a.todoElDia ? 'Todo el día' : 'Sin hora'} · arrastradlo a una hora o a otro día">${a.todoElDia ? '☀️ ' : ''}${esEmpresa() && a.esReunion ? '💼 ' : ''}${esc(a.nombreSitio || 'Plan')}</div>`;
  }
  return `<div class="chip-plan reserva" data-accion="${it.accion}" data-id="${esc(it.id)}" title="${esc(it.titulo)}">${esc(it.icono)} ${esc(it.titulo)}</div>`;
}

function htmlIdea(i, e, planes) {
  const ya = planes.find((a) => normalizarTexto(a.nombreSitio) === normalizarTexto(i.texto));
  const votos = puntuacion(i.votos);
  return `<div class="chip-idea ${ya ? 'ya' : ''}" draggable="true" data-arrastre="idea" data-id="${esc(i.id)}" data-escapada="${esc(e.id)}"
    title="${ya ? `Ya está en el plan (día ${ya.dia}): al soltarla se mueve` : 'Arrastradla al día y la hora que queráis'}">
    💡 <span>${esc(i.texto)}</span>${votos ? ` <b>${votos > 0 ? '👍' : '👎'}${Math.abs(votos)}</b>` : ''}${ya ? ` <small>· día ${ya.dia}</small>` : ''}</div>`;
}

// ----- Horario --------------------------------------------------------------------------------

export function pintar(e) {
  cargarFestivos(e);
  if (e.latitud != null && e.longitud != null) cargarTiempo(e.latitud, e.longitud);
  const n = totalDias(e);
  const dias = Array.from({ length: n }, (_, i) => delDia(e, i + 1));

  // De qué hora a qué hora (como poco de 8:00 a 24:00; más si hace falta).
  let desde = 8;
  let hasta = 24;
  for (const dia of dias) {
    for (const it of dia.conHora) {
      desde = Math.min(desde, Math.floor(it.inicio / 60));
      hasta = Math.max(hasta, Math.ceil(it.finVisible / 60));
    }
  }
  desde = Math.max(0, desde);
  hasta = Math.min(24, hasta);
  const alto = (hasta - desde) * PX_HORA;
  const ahora = new Date();
  const hoy = diaDelViaje(e, ahora);
  const planes = actividadesDe(e.id);

  // Bandeja de ideas para arrastrar.
  const ideas = ideasDe(e.id).sort((a, b) => puntuacion(b.votos) - puntuacion(a.votos));
  const abiertas = ideasAbiertas.has(e.id);
  let html = `
    <div class="horario-herramientas">
      ${ideas.length ? `<button class="mini ${abiertas ? 'principal' : ''}" data-accion="horarioIdeas" data-escapada="${esc(e.id)}">💡 Ideas (${ideas.length})</button>` : ''}
      <span class="nota">✋ Arrastrad los planes a otro día o a otra hora · doble clic en una hora libre para añadir uno</span>
    </div>`;
  if (abiertas && ideas.length) {
    html += `<div class="ideas-arrastrar">
        <div class="kicker">💡 Ideas · arrastradlas al día y la hora que queráis</div>
        <div class="lista-ideas">${ideas.map((i) => htmlIdea(i, e, planes)).join('')}</div>
      </div>`;
  }

  html += `<div class="horario" data-scroll-id="horario-${esc(e.id)}">
    <div class="hr-rejilla" style="--dias:${n};--px-hora:${PX_HORA}px">
      <div class="hr-esquina"></div>`;

  // Fila 1: cabecera de cada día (fecha, tiempo previsto, festivo).
  dias.forEach((dia, i) => {
    const d = i + 1;
    const p = prevision(e.latitud, e.longitud, dia.fecha);
    const festivo = festivoDe(e.paisCodigo, dia.fecha);
    const extra = [
      p && p.maxima != null ? `${emojiTiempo(p.codigo)} ${Math.round(p.maxima)}°${p.minima != null ? `/${Math.round(p.minima)}°` : ''}` : '',
      festivo ? `<span title="${esc(nombreFestivo(festivo))}">🎉 Festivo</span>` : ''
    ].filter(Boolean).join(' · ');
    html += `
      <div class="hr-cab ${d === hoy ? 'hoy' : ''}" style="--color:${colorDia(d)}" data-dia="${d}" ${d === hoy ? 'data-scroll-a' : ''}>
        <div class="kicker">Día ${d}${d === hoy ? ' · Hoy' : ''}</div>
        <div class="hr-fecha">${esc(diaSemana(dia.fecha))}</div>
        <div class="hr-extra">${extra}</div>
        <button class="hr-anadir" data-accion="horarioNuevo" data-escapada="${esc(e.id)}" data-dia="${d}" title="Añadir un plan al día ${d}">＋</button>
      </div>`;
  });

  // Fila 2: lo que no tiene hora (y lo de todo el día).
  html += '<div class="hr-etiqueta-sinhora">Sin hora</div>';
  dias.forEach((dia, i) => {
    html += `<div class="hr-sinhora" data-soltar="sinhora" data-dia="${i + 1}" data-escapada="${esc(e.id)}">
      ${dia.sinHora.map((it) => htmlChip(it, e, i + 1)).join('') || '<div class="hr-vacio">Sin planes sin hora</div>'}
    </div>`;
  });

  // Fila 3: las horas.
  let etiquetas = '';
  for (let h = desde; h < hasta; h++) {
    etiquetas += `<span style="top:${(h - desde) * PX_HORA}px;${h === desde ? 'transform:none;top:3px' : ''}">${h}:00</span>`;
  }
  html += `<div class="hr-etiquetas" style="height:${alto}px">${etiquetas}</div>`;
  dias.forEach((dia, i) => {
    const d = i + 1;
    const minutoAhora = minutosDe(ahora);
    const lineaAhora = d === hoy && minutoAhora >= desde * 60 && minutoAhora <= hasta * 60
      ? `<div class="linea-ahora" style="top:${((minutoAhora - desde * 60) * PX_HORA) / 60}px" title="Ahora (${hora(ahora)})"></div>` : '';
    html += `<div class="hr-horas ${d === hoy ? 'hoy' : ''}" style="height:${alto}px" data-soltar="hora" data-dia="${d}"
      data-escapada="${esc(e.id)}" data-desde="${desde}" data-hasta="${hasta}">
      ${dia.conHora.map((it) => htmlBloque(it, e, d, desde)).join('')}
      ${lineaAhora}
    </div>`;
  });

  html += '</div></div>';
  return html;
}

// ----- Formulario rápido de plan nuevo ---------------------------------------------------------

function abrirNuevoPlan(e, dia, minuto) {
  abrirFormulario({
    titulo: `Nuevo plan · Día ${dia}`,
    textoGuardar: 'Añadir',
    nota: `${diaSemana(fechaParaDia(e, dia))}. Saldrá también en el iPhone.`,
    campos: [
      { id: 'nombreSitio', etiqueta: 'Qué', tipo: 'texto', valor: '', placeholder: 'Ej: Museos Vaticanos' },
      { id: 'hora', etiqueta: 'Hora (opcional)', tipo: 'hora', valor: minuto === null ? '' : textoHora(minuto) },
      { id: 'urlSitio', etiqueta: 'Enlace (opcional)', tipo: 'url', valor: '' }
    ],
    alGuardar(v) {
      if (!v.nombreSitio) return 'Escribe qué vais a hacer.';
      const a = nuevaActividad(e.id, dia, v.nombreSitio);
      a.urlSitio = v.urlSitio || '';
      if (v.hora) {
        const [hh, mm] = v.hora.split(':').map(Number);
        a.hora = aFecha(e, dia, hh * 60 + mm);
      }
      guardar('actividades', a);
    }
  });
}

// ----- Mover planes e ideas ---------------------------------------------------------------------

function moverPlan(e, a, dia, minuto) {
  const sinHoraAhora = !a.hora || a.todoElDia;
  if (a.dia === dia && (minuto === null ? sinHoraAhora : !sinHoraAhora && minutosDe(a.hora) === minuto)) return;
  const antes = { dia: a.dia, hora: a.hora || null, todoElDia: !!a.todoElDia, grupoDias: a.grupoDias || '' };
  const campos = { dia };
  // Si cambia de día, deja de ser parte de un plan de varios días (como en el iPhone).
  if (dia !== a.dia) campos.grupoDias = '';
  if (minuto === null) {
    cambiar('actividades', a.id, campos);
    if (a.hora) quitarCampos('actividades', a.id, ['hora']);
  } else {
    campos.hora = aFecha(e, dia, minuto);
    campos.todoElDia = false;
    cambiar('actividades', a.id, campos);
  }
  avisoConAccion(`«${a.nombreSitio}» → día ${dia}${minuto === null ? ', sin hora' : ` a las ${textoHora(minuto)}`}`, 'Deshacer', () => {
    const vuelta = { dia: antes.dia, todoElDia: antes.todoElDia, grupoDias: antes.grupoDias };
    if (antes.hora) vuelta.hora = antes.hora;
    cambiar('actividades', a.id, vuelta);
    if (!antes.hora) quitarCampos('actividades', a.id, ['hora']);
  });
}

function ideaAlHorario(e, i, dia, minuto) {
  // Si ya estaba en el plan con el mismo nombre, se mueve (como «Pasar al Plan»).
  const existente = actividadesDe(e.id).find((a) => normalizarTexto(a.nombreSitio) === normalizarTexto(i.texto));
  if (existente) return moverPlan(e, existente, dia, minuto);
  const a = nuevaActividad(e.id, dia, i.texto);
  a.urlSitio = i.enlace || '';
  if (i.latitud != null && i.longitud != null) {
    a.latitud = i.latitud;
    a.longitud = i.longitud;
    a.ubicacionBuscada = true;
    a.direccion = i.direccion || '';
  }
  if (minuto !== null) a.hora = aFecha(e, dia, minuto);
  guardar('actividades', a);
  avisoConAccion(`💡 «${i.texto}» al día ${dia}${minuto === null ? '' : ` a las ${textoHora(minuto)}`}`, 'Deshacer', () => borrar('actividades', a.id));
}

// ----- Arrastrar y soltar (con el ratón) --------------------------------------------------------
// Mientras se arrastra, la pantalla no se repinta (app.js) para no cortar el arrastre.

let arrastre = null;          // { tipo: 'plan' | 'idea', id, escapadaId, agarre (min) }
let zonaActual = null;
const indicador = document.createElement('div');
indicador.className = 'indicador-soltar';

function limpiarZona() {
  zonaActual?.classList.remove('soltar-aqui');
  zonaActual = null;
  indicador.remove();
}

/** El minuto del día bajo el ratón, redondeado al cuarto de hora. */
function minutoEn(zona, y, agarre = 0) {
  const r = zona.getBoundingClientRect();
  const desde = Number(zona.dataset.desde);
  const hasta = Number(zona.dataset.hasta);
  const minuto = Math.round((desde * 60 + ((y - r.top) / PX_HORA) * 60 - agarre) / PASO) * PASO;
  return Math.min(Math.max(minuto, desde * 60), hasta * 60 - PASO);
}

document.addEventListener('dragstart', (ev) => {
  const el = ev.target.closest?.('[data-arrastre]');
  if (!el) return;
  arrastre = { tipo: el.dataset.arrastre, id: el.dataset.id, escapadaId: el.dataset.escapada, agarre: 0 };
  // Si se coge un plan por la mitad, al soltarlo se coloca su principio, no donde está el ratón.
  if (el.classList.contains('bloque')) {
    arrastre.agarre = Math.max(0, ((ev.clientY - el.getBoundingClientRect().top) / PX_HORA) * 60);
  }
  ev.dataTransfer.effectAllowed = 'move';
  try { ev.dataTransfer.setData('text/plain', el.textContent.trim()); } catch { /* nada */ }
  document.body.dataset.arrastrando = '1';
  setTimeout(() => el.classList.add('arrastrado'), 0);
});

document.addEventListener('dragover', (ev) => {
  if (!arrastre) return;
  const zona = ev.target.closest?.('[data-soltar]');
  if (zona !== zonaActual) {
    limpiarZona();
    zonaActual = zona;
  }
  if (!zona) return;
  ev.preventDefault();
  ev.dataTransfer.dropEffect = 'move';
  if (zona.dataset.soltar === 'hora') {
    const minuto = minutoEn(zona, ev.clientY, arrastre.agarre);
    indicador.style.top = `${((minuto - Number(zona.dataset.desde) * 60) * PX_HORA) / 60}px`;
    indicador.style.height = `${(DURACION_PLAN * PX_HORA) / 60 - 3}px`;
    indicador.textContent = `Día ${zona.dataset.dia} · ${textoHora(minuto)}`;
    if (indicador.parentNode !== zona) zona.appendChild(indicador);
  } else {
    zona.classList.add('soltar-aqui');
  }
});

document.addEventListener('drop', (ev) => {
  if (!arrastre) return;
  const zona = ev.target.closest?.('[data-soltar]');
  if (!zona) return;
  ev.preventDefault();
  const datos = arrastre;
  const dia = Number(zona.dataset.dia);
  const minuto = zona.dataset.soltar === 'hora' ? minutoEn(zona, ev.clientY, datos.agarre) : null;
  limpiarZona();
  const e = buscarEscapada(datos.escapadaId);
  if (!e) return;
  if (datos.tipo === 'plan') {
    const a = nube.datos.actividades.find((x) => x.id === datos.id);
    if (a) moverPlan(e, a, dia, minuto);
  } else if (datos.tipo === 'idea') {
    const i = nube.datos.ideas.find((x) => x.id === datos.id);
    if (i) ideaAlHorario(e, i, dia, minuto);
  }
});

document.addEventListener('dragend', () => {
  document.querySelectorAll('.arrastrado').forEach((x) => x.classList.remove('arrastrado'));
  limpiarZona();
  arrastre = null;
  if (document.body.dataset.arrastrando) {
    delete document.body.dataset.arrastrando;
    window.dispatchEvent(new Event('escapadas:fin-arrastre'));
  }
});

// Doble clic en una hora libre: plan nuevo a esa hora.
document.addEventListener('dblclick', (ev) => {
  const zona = ev.target.closest?.('.hr-horas[data-soltar="hora"]');
  if (!zona || ev.target.closest('.bloque')) return;
  const e = buscarEscapada(zona.dataset.escapada);
  if (!e) return;
  const minuto = Math.floor(minutoEn(zona, ev.clientY) / 30) * 30;
  abrirNuevoPlan(e, Number(zona.dataset.dia), minuto);
});

// ----- Acciones ---------------------------------------------------------------------------------

export const acciones = {
  horarioIdeas(el) {
    const id = el.dataset.escapada;
    if (ideasAbiertas.has(id)) ideasAbiertas.delete(id);
    else ideasAbiertas.add(id);
    window.dispatchEvent(new Event('escapadas:repintar'));
  },
  horarioNuevo(el) {
    const e = buscarEscapada(el.dataset.escapada);
    if (e) abrirNuevoPlan(e, Number(el.dataset.dia), null);
  },
  /** Desde la línea de tiempo: lleva el horario a ese día. */
  irADia(el) {
    const cabecera = document.querySelector(`.hr-cab[data-dia="${el.dataset.dia}"]`);
    const contenedor = cabecera?.closest('.horario');
    if (!contenedor) return;
    contenedor.scrollTo({ left: cabecera.offsetLeft - ANCHO_HORAS, behavior: 'smooth' });
    contenedor.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};
