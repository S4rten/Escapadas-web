// ============================================================================
// CALENDARIO (rediseño, 1ª tanda): el mes entero con todas las escapadas en barras
// de colores (cada viaje con su color) y las fechas especiales (aniversarios,
// cumpleaños…). Al lado, lo de este mes.
//  · Tocar una barra abre la escapada.
//  · ARRASTRAR con el ratón sobre los días (o tocar uno) crea una escapada nueva con
//    esas fechas: se abre el formulario con las fechas ya puestas.
//  · #/calendario/2026-12 es diciembre de 2026 (las flechas cambian de mes).
// Las sorpresas que aún son secretas salen como «Sorpresa», sin destino.
// ============================================================================

import { nube } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, inicioDelDia, sumarDias, diasEntre, fechaMedia } from '../util.js';
import { sorpresaOculta, yaVivida, totalDias, anosQueSeCumplen, textoCuandoPlan } from '../modelos.js';
import { abrirFormularioEscapada } from './comunes.js';
import { colorViaje, estadoViaje } from './revista.js';
import { ordenarLinea, vistaPlan } from './planes.js';

// Los planes de un día (teatro, cine, cena…) también salen: una barra de un día con su
// emoji y su hora. Tocarla abre el plan (planes.js).
// Los planes sorpresa que aún no tocan salen tapados («🎁 Plan sorpresa», sin sitio).
const planesEntre = (desde, hasta) => (nube.datos.planes || [])
  .filter((p) => p.fecha instanceof Date && inicioDelDia(p.fecha) >= desde && inicioDelDia(p.fecha) <= hasta)
  .map(vistaPlan)
  .sort((a, b) => a.fecha - b.fecha);
const planPasado = (p) => new Date() >= sumarDias(inicioDelDia(p.fecha), 1);
const horaPlan = (p) => (p.conHora ? `${dos(p.fecha.getHours())}:${dos(p.fecha.getMinutes())} ` : '');

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const dos = (n) => String(n).padStart(2, '0');
const claveDia = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const leerDia = (t) => {
  const [a, m, d] = t.split('-').map(Number);
  return new Date(a, m - 1, d);
};
const nombreMes = (a, m) => new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(new Date(a, m, 1));
const textoMes = (a, m) => `${a}-${dos(m + 1)}`;

/** Las fechas especiales que caen entre `desde` y `hasta` (las anuales, el año que toque). */
function fechasEnRango(desde, hasta) {
  const lista = [];
  for (const f of nube.datos.fechasEspeciales) {
    if (!f.fecha) continue;
    const candidatas = f.anual
      ? [desde.getFullYear(), hasta.getFullYear()].map((a) => new Date(a, f.fecha.getMonth(), f.fecha.getDate()))
      : [inicioDelDia(f.fecha)];
    for (const c of candidatas) {
      if (c >= desde && c <= hasta && !lista.some((x) => x.f.id === f.id && x.dia.getTime() === c.getTime())) {
        const anos = f.anual ? c.getFullYear() - f.fecha.getFullYear() : 0;
        lista.push({ f, dia: c, anos: anos > 0 ? anos : 0 });
      }
    }
  }
  return lista;
}

export function pintar(parametro) {
  const hoy = inicioDelDia(new Date());
  let ano = hoy.getFullYear();
  let mes = hoy.getMonth();
  const m = /^(\d{4})-(\d{2})$/.exec(parametro || '');
  if (m) {
    ano = Number(m[1]);
    mes = Math.min(11, Math.max(0, Number(m[2]) - 1));
  }
  const primero = new Date(ano, mes, 1);
  const ultimo = new Date(ano, mes + 1, 0);
  const inicioRejilla = sumarDias(primero, -((primero.getDay() + 6) % 7));
  const semanas = Math.ceil((diasEntre(inicioRejilla, ultimo) + 1) / 7);
  const finRejilla = sumarDias(inicioRejilla, semanas * 7 - 1);

  const escapadas = nube.datos.escapadas.filter((e) =>
    inicioDelDia(e.fechaFin) >= inicioRejilla && inicioDelDia(e.fechaInicio) <= finRejilla);
  const especiales = fechasEnRango(inicioRejilla, finRejilla);
  const planes = planesEntre(inicioRejilla, finRejilla);

  let rejilla = '';
  for (let s = 0; s < semanas; s++) {
    const inicioSemana = sumarDias(inicioRejilla, s * 7);
    const finSemana = sumarDias(inicioSemana, 6);
    // Tramos de cada escapada en esta semana, repartidos en carriles (filas).
    const tramos = escapadas
      .filter((e) => inicioDelDia(e.fechaFin) >= inicioSemana && inicioDelDia(e.fechaInicio) <= finSemana)
      .map((e) => {
        const ini = inicioDelDia(e.fechaInicio);
        const fin = inicioDelDia(e.fechaFin);
        const desde = ini < inicioSemana ? inicioSemana : ini;
        const hasta = fin > finSemana ? finSemana : fin;
        return { e, col: diasEntre(inicioSemana, desde) + 1, largo: diasEntre(desde, hasta) + 1, sigueIzq: ini < inicioSemana, sigueDer: fin > finSemana };
      })
      // Los planes de un día de esta semana: tramos de un solo día.
      .concat(planes
        .filter((p) => inicioDelDia(p.fecha) >= inicioSemana && inicioDelDia(p.fecha) <= finSemana)
        .map((p) => ({ p, col: diasEntre(inicioSemana, p.fecha) + 1, largo: 1 })))
      .sort((a, b) => a.col - b.col || b.largo - a.largo);
    const finales = [];
    for (const t of tramos) {
      let c = finales.findIndex((f) => f < t.col);
      if (c === -1) {
        c = finales.length;
        finales.push(0);
      }
      finales[c] = t.col + t.largo - 1;
      t.carril = c;
    }

    let celdas = '';
    for (let i = 0; i < 7; i++) {
      const dia = sumarDias(inicioSemana, i);
      const marcas = especiales.filter((x) => x.dia.getTime() === dia.getTime());
      const clases = [
        'cal-dia',
        dia.getMonth() !== mes ? 'fuera' : '',
        dia.getTime() === hoy.getTime() ? 'hoy' : '',
        i >= 5 ? 'finde' : ''
      ].filter(Boolean).join(' ');
      celdas += `<div class="${clases}" style="grid-column:${i + 1}" data-cal-fecha="${claveDia(dia)}">
        <span class="num">${dia.getDate()}</span>
        ${marcas.length ? `<span class="marcas">${marcas.map((x) => `<span title="${esc(`${x.f.titulo}${x.anos ? ` · ${x.anos} ${x.anos === 1 ? 'año' : 'años'}` : ''}`)}">${esc(x.f.emoji)}</span>`).join('')}</span>` : ''}
      </div>`;
    }
    const barras = tramos.map((t) => {
      if (t.p) {
        const p = t.p;
        return `<a class="cal-barra cal-plan ${planPasado(p) ? 'pasada' : ''}" href="#" data-accion="abrirPlan" data-id="${esc(p.id)}"
          style="grid-column:${t.col} / span 1;grid-row:${t.carril + 2}"
          title="${esc(`${p.titulo} · ${textoCuandoPlan(p)}${p.lugar ? ` · ${p.lugar}` : ''}`)}">${esc(`${p.emoji || '🎭'} ${horaPlan(p)}${p.titulo}`)}</a>`;
      }
      const oculta = sorpresaOculta(t.e, sesion.miId);
      const texto = oculta ? '🎁 Sorpresa' : `${t.e.icono} ${t.e.titulo}`;
      return `<a class="cal-barra ${t.sigueIzq ? 'sigue-izq' : ''} ${t.sigueDer ? 'sigue-der' : ''} ${yaVivida(t.e) ? 'pasada' : ''}"
        href="#/e/${encodeURIComponent(t.e.id)}/plan" style="grid-column:${t.col} / span ${t.largo};grid-row:${t.carril + 2};--color:${oculta ? '#8d6e63' : colorViaje(t.e)}"
        title="${esc(`${oculta ? 'Plan sorpresa' : `${t.e.titulo}${t.e.destino ? ` · ${t.e.destino}` : ''}`} · ${fechaMedia(t.e.fechaInicio)} – ${fechaMedia(t.e.fechaFin)}`)}">${t.sigueIzq ? '… ' : ''}${esc(texto)}</a>`;
    }).join('');
    rejilla += `<div class="cal-semana" style="--carriles:${Math.max(1, finales.length)}">${celdas}${barras}</div>`;
  }

  const anterior = new Date(ano, mes - 1, 1);
  const siguiente = new Date(ano, mes + 1, 1);
  const esteMes = hoy.getFullYear() === ano && hoy.getMonth() === mes;

  let html = `
    <div class="cal-cabeza">
      <div>
        <div class="kicker">Calendario</div>
        <h1>${esc(nombreMes(ano, mes))} <span>${ano}</span></h1>
      </div>
      <div class="cal-nav">
        <a class="boton" href="#/calendario/${textoMes(anterior.getFullYear(), anterior.getMonth())}" title="Mes anterior">‹</a>
        <a class="boton ${esteMes ? 'principal' : ''}" href="#/calendario">Hoy</a>
        <a class="boton" href="#/calendario/${textoMes(siguiente.getFullYear(), siguiente.getMonth())}" title="Mes siguiente">›</a>
      </div>
    </div>
    <div class="cal-diseno">
      <div>
        <div class="calendario">
          <div class="cal-dias-semana">${DIAS_SEMANA.map((d) => `<div>${d}</div>`).join('')}</div>
          ${rejilla}
        </div>
        <div class="cal-aviso-seleccion" id="cal-seleccion"></div>
        <p class="nota">✋ Arrastrad con el ratón sobre los días (o tocad uno) para crear una escapada con esas fechas. Tocad una barra para abrir su escapada o su plan de un día.</p>
      </div>
      ${lateral(ano, mes, primero, ultimo)}
    </div>`;
  return html;
}

/** Al lado: las escapadas y las fechas especiales de este mes. */
function lateral(ano, mes, primero, ultimo) {
  const delMes = nube.datos.escapadas
    .filter((e) => inicioDelDia(e.fechaFin) >= primero && inicioDelDia(e.fechaInicio) <= ultimo)
    .sort((a, b) => a.fechaInicio - b.fechaInicio);
  const especiales = fechasEnRango(primero, ultimo).sort((a, b) => a.dia - b.dia);
  const planes = planesEntre(primero, ultimo);
  let html = '<aside class="cal-lateral">';
  html += '<button class="principal ancho" data-accion="nuevaEscapada">＋ Nueva escapada</button>';
  html += '<button class="ancho" style="margin-top:8px" data-accion="nuevoPlan">＋ Nuevo plan de un día</button>';
  html += `<div class="titulo-lateral" style="font:700 12px/1.3 var(--sans);letter-spacing:.14em;text-transform:uppercase;color:var(--secundario);margin:22px 4px 8px">Este mes</div>`;
  html += '<div class="lista">';
  if (!delMes.length && !especiales.length && !planes.length) html += '<div class="fila vacia">Nada apuntado este mes.</div>';
  // Escapadas y planes de un día juntos, por fecha (el mismo día, primero el plan).
  html += ordenarLinea(delMes, planes).map(({ escapada: e, plan: p }) => {
    if (p) {
      return `
    <div class="fila pulsable ${planPasado(p) ? 'planes-pasados' : ''}" data-accion="abrirPlan" data-enter="abrirPlan" data-id="${esc(p.id)}" role="button" tabindex="0">
      <div class="icono">${esc(p.emoji || '🎭')}</div>
      <div class="cuerpo">
        <div class="titulo" style="font-weight:600">${esc(p.titulo)}</div>
        <div class="sub">${esc(textoCuandoPlan(p))}${p.lugar ? ` · ${esc(p.lugar)}` : ''} · Plan de un día</div>
      </div>
    </div>`;
    }
    const oculta = sorpresaOculta(e, sesion.miId);
    const n = totalDias(e);
    return `<a class="fila pulsable" href="#/e/${encodeURIComponent(e.id)}/plan" style="color:inherit;text-decoration:none">
      <span class="punto-color" style="background:${oculta ? '#8d6e63' : colorViaje(e)}"></span>
      <div class="cuerpo">
        <div class="titulo" style="font-weight:600">${oculta ? '🎁 Plan sorpresa' : `${esc(e.icono)} ${esc(e.titulo)}`}</div>
        <div class="sub">${esc(fechaMedia(e.fechaInicio))} – ${esc(fechaMedia(e.fechaFin))} · ${n} ${n === 1 ? 'día' : 'días'} · ${esc(estadoViaje(e).texto)}</div>
      </div>
    </a>`;
  }).join('');
  html += especiales.map((x) => {
    const anos = anosQueSeCumplen(x.f, x.dia) || x.anos;
    return `<div class="fila"><div class="icono">${esc(x.f.emoji)}</div><div class="cuerpo">
      <div class="titulo">${esc(x.f.titulo)}</div>
      <div class="sub">${esc(new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(x.dia))}${anos ? ` · ${anos} ${anos === 1 ? 'año' : 'años'}` : ''}</div>
    </div></div>`;
  }).join('');
  html += '</div>';
  html += '<p class="nota"><a href="#/fechas">Fechas especiales ›</a></p>';
  html += '</aside>';
  return html;
}

// ----- Elegir días arrastrando ------------------------------------------------------------------
// Mientras se elige, la pantalla no se repinta (app.js), y se marcan los días a mano.

let seleccion = null;           // { desde: 'AAAA-MM-DD', hasta: 'AAAA-MM-DD' }

function ordenada() {
  const a = leerDia(seleccion.desde);
  const b = leerDia(seleccion.hasta);
  return a <= b ? [a, b] : [b, a];
}

function marcar() {
  const [a, b] = ordenada();
  document.querySelectorAll('[data-cal-fecha]').forEach((el) => {
    const d = leerDia(el.dataset.calFecha);
    el.classList.toggle('seleccion', d >= a && d <= b);
  });
  const caja = document.getElementById('cal-seleccion');
  const n = diasEntre(a, b) + 1;
  if (caja) caja.textContent = `${fechaMedia(a)}${n > 1 ? ` – ${fechaMedia(b)}` : ''} · ${n} ${n === 1 ? 'día' : 'días'}: al soltar, nueva escapada`;
}

document.addEventListener('mousedown', (ev) => {
  if (ev.button !== 0) return;
  const dia = ev.target.closest?.('[data-cal-fecha]');
  if (!dia || ev.target.closest('a, button')) return;
  ev.preventDefault();
  seleccion = { desde: dia.dataset.calFecha, hasta: dia.dataset.calFecha };
  document.body.dataset.arrastrando = '1';
  marcar();
});

document.addEventListener('mouseover', (ev) => {
  if (!seleccion) return;
  const dia = ev.target.closest?.('[data-cal-fecha]');
  if (dia && dia.dataset.calFecha !== seleccion.hasta) {
    seleccion.hasta = dia.dataset.calFecha;
    marcar();
  }
});

// Si la ventana pierde el foco a mitad (otra app, otra pestaña), se cancela.
window.addEventListener('blur', () => {
  if (!seleccion) return;
  seleccion = null;
  delete document.body.dataset.arrastrando;
  document.querySelectorAll('.cal-dia.seleccion').forEach((el) => el.classList.remove('seleccion'));
  window.dispatchEvent(new Event('escapadas:fin-arrastre'));
});

document.addEventListener('mouseup', () => {
  if (!seleccion) return;
  const [a, b] = ordenada();
  seleccion = null;
  delete document.body.dataset.arrastrando;
  document.querySelectorAll('.cal-dia.seleccion').forEach((el) => el.classList.remove('seleccion'));
  const caja = document.getElementById('cal-seleccion');
  if (caja) caja.textContent = '';
  window.dispatchEvent(new Event('escapadas:fin-arrastre'));
  abrirFormularioEscapada(null, (id) => { location.hash = `#/e/${encodeURIComponent(id)}/plan`; }, { fechaInicio: a, fechaFin: b });
});

export const acciones = {};
