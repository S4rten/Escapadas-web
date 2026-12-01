// ============================================================================
// PRÓXIMAS (cuenta atrás, viaje en curso y el resto) y RECUERDOS (ya vividas).
// ============================================================================

import { nube, actividadesDe } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, fechaLarga, hora, diasEntre } from '../util.js';
import {
  yaVivida, sorpresaOculta, diasHastaInicio, diaDelViaje, totalDias, mediaValoracion, fechaRevelacion
} from '../modelos.js';
import { htmlPedirEntrada, htmlSolicitudes, abrirFormularioEscapada, textoFechas } from './comunes.js';
import { pedirEntrada, cancelarPeticion } from '../nube.js';
import * as fechas from './fechas.js';
import * as hucha from './hucha.js';

const enlace = (e) => `#/e/${encodeURIComponent(e.id)}/plan`;

function proximas() {
  return nube.datos.escapadas.filter((e) => !yaVivida(e)).sort((a, b) => a.fechaInicio - b.fechaInicio);
}

function avisos() {
  let html = '';
  if (nube.estado === 'error' && nube.mensajeError) html += `<div class="banner error">${esc(nube.mensajeError)}</div>`;
  if (!navigator.onLine) html += '<div class="banner info">📴 Sin conexión. Podéis seguir usando la web: los cambios se suben al volver la conexión.</div>';
  html += htmlSolicitudes();
  if (nube.accesoDenegado) html += htmlPedirEntrada('pxPedir', 'pxCancelarPeticion');
  return html;
}

function tarjetaHoy(e) {
  const dia = diaDelViaje(e, new Date());
  const planes = actividadesDe(e.id).filter((a) => a.dia === dia).sort(ordenPlan);
  return `
    <div class="tarjeta hoy" data-accion="abrir" data-href="${enlace(e)}">
      <div class="sub">¡Ya estáis de escapada! · Día ${dia} de ${totalDias(e)}</div>
      <h3 style="font-size:22px;margin:4px 0 10px">${esc(e.icono)} ${esc(e.titulo)}</h3>
      ${planes.length ? planes.slice(0, 5).map((a) => `
        <div style="display:flex;gap:8px;padding:3px 0;${a.completada ? 'opacity:.6;text-decoration:line-through' : ''}">
          <span style="width:48px">${a.todoElDia ? 'Todo' : a.hora ? hora(a.hora) : '·'}</span>
          <span>${esc(a.nombreSitio)}</span>
        </div>`).join('') : '<div class="sub">No hay planes para hoy. ¡Día libre!</div>'}
    </div>`;
}

export function ordenPlan(a, b) {
  if (!!a.todoElDia !== !!b.todoElDia) return a.todoElDia ? -1 : 1;
  const ha = a.hora ? a.hora.getHours() * 60 + a.hora.getMinutes() : null;
  const hb = b.hora ? b.hora.getHours() * 60 + b.hora.getMinutes() : null;
  if (ha !== null && hb !== null) return ha - hb;
  if (ha !== null) return -1;
  if (hb !== null) return 1;
  return (a.creadaEn || 0) - (b.creadaEn || 0);
}

function tarjetaCuentaAtras(e) {
  const oculta = sorpresaOculta(e, sesion.miId);
  const dias = diasHastaInicio(e);
  const titulo = oculta ? '🎁 Plan sorpresa' : `${esc(e.icono)} ${esc(e.titulo)}`;
  const sub = oculta
    ? `Destino secreto hasta el ${esc(fechaLarga(fechaRevelacion(e)))}${e.pistaSorpresa ? ` · Pista: ${esc(e.pistaSorpresa)}` : ''}`
    : `${esc(e.destino || '')}${e.destino ? ' · ' : ''}${esc(textoFechas(e))}`;
  return `
    <div class="tarjeta cuenta-atras" data-accion="abrir" data-href="${enlace(e)}">
      <div class="sub">PRÓXIMA ESCAPADA</div>
      <h3 style="font-size:22px;margin:4px 0">${titulo}</h3>
      <div class="sub">${sub}</div>
      <div class="cajas">
        <div class="caja"><b>${dias}</b>${dias === 1 ? 'día' : 'días'}</div>
        <div class="caja"><b>${totalDias(e)}</b>${totalDias(e) === 1 ? 'día de viaje' : 'días de viaje'}</div>
      </div>
    </div>`;
}

function fila(e, conValoracion = false) {
  const oculta = sorpresaOculta(e, sesion.miId);
  const media = conValoracion ? mediaValoracion(e.valoracion) : null;
  let derecha = '';
  if (conValoracion) derecha = media ? `⭐️ ${media.toFixed(1).replace('.', ',')}` : '';
  else {
    const d = diasHastaInicio(e);
    derecha = d === 0 ? 'Hoy' : `en ${d} ${d === 1 ? 'día' : 'días'}`;
  }
  return `
    <div class="fila pulsable" data-accion="abrir" data-href="${enlace(e)}">
      <div class="icono">${oculta ? '🎁' : esc(e.icono)}</div>
      <div class="cuerpo">
        <div class="titulo">${oculta ? 'Plan sorpresa' : esc(e.titulo)}</div>
        <div class="sub">${oculta ? 'Destino secreto · ' : (e.destino ? `${esc(e.destino)} · ` : '')}${esc(textoFechas(e))}</div>
      </div>
      <div class="derecha">${esc(derecha)}</div>
    </div>`;
}

export function pintar() {
  const lista = proximas();
  const enCurso = lista.find((e) => diaDelViaje(e, new Date()) !== null && !sorpresaOculta(e, sesion.miId));
  const restantes = lista.filter((e) => e.id !== enCurso?.id);
  let html = `<div style="display:flex;align-items:center;justify-content:space-between">
      <h1>Escapadas</h1>
      <button class="principal" data-accion="nuevaEscapada">＋ Nueva</button>
    </div>`;
  html += avisos();
  if (enCurso) html += tarjetaHoy(enCurso);
  // Aniversario o cumpleaños cerca (fechas.js).
  html += fechas.htmlTarjeta();

  if (restantes.length) {
    html += tarjetaCuentaAtras(restantes[0]);
    if (restantes.length > 1) {
      html += `<h2>En el horizonte</h2><div class="lista">${restantes.slice(1).map((e) => fila(e)).join('')}</div>`;
    }
  } else if (!nube.escapadasCargadas && !nube.accesoDenegado) {
    html += '<div class="cargando">Conectando…</div>';
  } else if (!enCurso && nube.escapadasCargadas) {
    html += `<div class="tarjeta" style="text-align:center;padding:40px 16px">
        <div style="font-size:44px">✈️</div>
        <h3>Sin escapadas próximas</h3>
        <p class="nota">Añadid vuestro próximo viaje o plan de fin de semana.</p>
        <button class="principal" data-accion="nuevaEscapada">Crear primer plan</button>
      </div>`;
  }
  // Hucha común para la próxima escapada (hucha.js).
  if (nube.escapadasCargadas) html += hucha.htmlTarjeta();
  html += novedades();
  return html;
}

/** Lo último que ha hecho cada uno (Actividad reciente). */
function novedades() {
  const lista = [...nube.datos.novedades].sort((a, b) => (b.fecha || 0) - (a.fecha || 0)).slice(0, 8);
  if (!lista.length) return '';
  const hace = (f) => {
    const d = diasEntre(f, new Date());
    if (d === 0) return `hoy ${hora(f)}`;
    if (d === 1) return 'ayer';
    return `hace ${d} días`;
  };
  return `<h2>Actividad reciente</h2><div class="lista">${lista.map((n) => {
    const quien = n.autorId === sesion.miId ? 'Tú' : (nube.miembros.find((m) => m.id === n.autorId)?.nombre || 'Tu pareja');
    return `<div class="fila"><div class="icono">${esc(n.icono)}</div>
      <div class="cuerpo"><div class="titulo">${esc(quien)} ${esc(n.texto)}</div><div class="sub">${esc(hace(n.fecha))}</div></div></div>`;
  }).join('')}</div>`;
}

export function pintarRecuerdos() {
  const vividas = nube.datos.escapadas.filter(yaVivida).sort((a, b) => b.fechaInicio - a.fechaInicio);
  let html = `<div style="display:flex;align-items:center;justify-content:space-between">
      <h1>Recuerdos</h1><button data-accion="abrir" data-href="#/estadisticas">📊 Estadísticas</button>
    </div>`;
  if (!nube.escapadasCargadas) return html + '<div class="cargando">Conectando…</div>';
  if (!vividas.length) {
    return html + '<div class="tarjeta" style="text-align:center"><p class="nota">Cuando terminéis vuestra primera escapada, aparecerá aquí.</p></div>';
  }
  const porAno = {};
  for (const e of vividas) (porAno[e.fechaInicio.getFullYear()] ||= []).push(e);
  for (const ano of Object.keys(porAno).sort((a, b) => b - a)) {
    html += `<h2>${ano} · ${porAno[ano].length} ${porAno[ano].length === 1 ? 'escapada' : 'escapadas'}</h2>
      <div class="lista">${porAno[ano].map((e) => fila(e, true)).join('')}</div>`;
  }
  return html;
}

export const acciones = {
  abrir(el) { location.hash = el.dataset.href; },
  nuevaEscapada() {
    abrirFormularioEscapada(null, (id) => { location.hash = `#/e/${encodeURIComponent(id)}/plan`; });
  },
  pxPedir() { pedirEntrada(sesion.codigo, sesion.miId, sesion.miNombre, true); },
  pxCancelarPeticion() { cancelarPeticion(sesion.codigo); }
};
