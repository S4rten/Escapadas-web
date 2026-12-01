// ============================================================================
// ESTADÍSTICAS Y PAÍSES VISITADOS (como VistaEstadisticas.swift). Se abre desde
// Recuerdos. Nunca cuenta sorpresas que aún están ocultas para ti.
// ============================================================================

import { nube, gastosDe } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, dinero } from '../util.js';
import { sorpresaOculta, yaVivida, haEmpezado, totalDias, mediaValoracion } from '../modelos.js';

/** Países reconocidos por la ONU (193) + Vaticano y Palestina. */
const TOTAL_MUNDO = 195;

let nombresPaises = null;
export function nombrePais(iso) {
  try {
    nombresPaises ||= new Intl.DisplayNames(['es'], { type: 'region' });
    return nombresPaises.of(iso.toUpperCase()) || iso;
  } catch {
    return iso;
  }
}

/** Bandera con emoji (en Windows se ve como dos letras). */
export function bandera(iso) {
  return String(iso || '').toUpperCase().replace(/[A-Z]/g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}

const gasto = (e) => gastosDe(e.id).reduce((t, g) => t + (g.importe || 0), 0);
const fila = (titulo, valor) => `<div class="fila"><div class="cuerpo">${esc(titulo)}</div><b>${esc(valor)}</b></div>`;
const filaRecord = (titulo, e, valor) => `
  <div class="fila pulsable" data-accion="abrir" data-href="#/e/${encodeURIComponent(e.id)}/plan">
    <div class="cuerpo"><div class="sub" style="font-weight:600">${esc(titulo)}</div><div class="titulo">${esc(e.icono)} ${esc(e.titulo)}</div></div>
    <b>${esc(valor)}</b>
  </div>`;

export function pintar() {
  const visibles = nube.datos.escapadas.filter((e) => !sorpresaOculta(e, sesion.miId));
  const vividas = visibles.filter(yaVivida);
  // Para los países también cuenta el viaje en curso.
  const visitadas = visibles.filter(haEmpezado);

  let html = '<p style="margin:0 0 8px"><a href="#/recuerdos">‹ Recuerdos</a></p><h1>Estadísticas</h1>';
  if (!nube.escapadasCargadas) return html + '<div class="cargando">Conectando…</div>';
  if (!vividas.length && !visitadas.length) {
    return html + '<div class="tarjeta" style="text-align:center"><h3>Aún no hay estadísticas</h3><p class="nota">Aparecerán cuando hayáis hecho vuestra primera escapada.</p></div>';
  }

  // En números
  const totalGasto = vividas.reduce((t, e) => t + gasto(e), 0);
  const dias = vividas.reduce((t, e) => t + totalDias(e), 0);
  const conGasto = vividas.filter((e) => gasto(e) > 0);
  const diasConGasto = conGasto.reduce((t, e) => t + totalDias(e), 0);
  const gastoConGasto = conGasto.reduce((t, e) => t + gasto(e), 0);
  html += `<h2>En números</h2><div class="lista">
    ${fila('Escapadas vividas', String(vividas.length))}
    ${fila('Días de viaje', String(dias))}
    ${fila('Total gastado', dinero(totalGasto))}
    ${conGasto.length ? fila('Gasto medio por viaje', dinero(gastoConGasto / conGasto.length)) : ''}
    ${conGasto.length ? fila('Coste medio por día', dinero(diasConGasto > 0 ? gastoConGasto / diasConGasto : 0)) : ''}
  </div>`;

  // Récords
  const masCaro = conGasto.reduce((a, b) => (!a || gasto(b) > gasto(a) ? b : a), null);
  const masBarato = conGasto.reduce((a, b) => (!a || gasto(b) < gasto(a) ? b : a), null);
  const masLargo = vividas.reduce((a, b) => (!a || totalDias(b) > totalDias(a) ? b : a), null);
  const conNota = vividas.filter((e) => mediaValoracion(e.valoracion) != null);
  const mejorNota = conNota.reduce((a, b) => (!a || mediaValoracion(b.valoracion) > mediaValoracion(a.valoracion) ? b : a), null);
  if (masCaro || masLargo || mejorNota) {
    html += '<h2>Récords</h2><div class="lista">';
    if (masCaro) html += filaRecord('💸 El más caro', masCaro, dinero(gasto(masCaro)));
    if (masBarato && conGasto.length > 1) html += filaRecord('🪙 El más barato', masBarato, dinero(gasto(masBarato)));
    if (masLargo) html += filaRecord('🗓️ El más largo', masLargo, `${totalDias(masLargo)} ${totalDias(masLargo) === 1 ? 'día' : 'días'}`);
    if (mejorNota) html += filaRecord('⭐️ Mejor nota', mejorNota, mediaValoracion(mejorNota.valoracion).toFixed(1).replace('.', ','));
    html += '</div>';
  }

  // Por año
  const porAno = {};
  for (const e of vividas) (porAno[e.fechaInicio.getFullYear()] ||= []).push(e);
  const anos = Object.keys(porAno).sort((a, b) => b - a);
  if (anos.length) {
    html += `<h2>Por año</h2><div class="lista">${anos.map((ano) => {
      const viajes = porAno[ano];
      const d = viajes.reduce((t, e) => t + totalDias(e), 0);
      const total = viajes.reduce((t, e) => t + gasto(e), 0);
      return `<div class="fila"><div class="cuerpo"><div class="titulo" style="font-weight:700">${ano}</div>
        <div class="sub">${viajes.length} ${viajes.length === 1 ? 'escapada' : 'escapadas'} · ${d} ${d === 1 ? 'día' : 'días'}</div></div>
        <b>${esc(dinero(total))}</b></div>`;
    }).join('')}</div>`;
  }

  // Países visitados
  const conteo = {};
  for (const e of visitadas) {
    const iso = (e.paisCodigo || '').toUpperCase();
    if (iso) conteo[iso] = (conteo[iso] || 0) + 1;
  }
  const paises = Object.entries(conteo).sort((a, b) => (a[1] !== b[1] ? b[1] - a[1] : nombrePais(a[0]).localeCompare(nombrePais(b[0]))));
  const ciudades = new Set(visitadas.map((e) => (e.destino || '').trim().toLowerCase())).size;
  const sinPais = visitadas.filter((e) => !e.paisCodigo).length;
  const porcentaje = ((paises.length / TOTAL_MUNDO) * 100).toFixed(1).replace('.', ',');
  html += `<h2>Países visitados</h2><div class="tarjeta">
      <div style="display:flex">
        <div class="dato-grande"><b>${paises.length}</b><span>${paises.length === 1 ? 'país' : 'países'}</span></div>
        <div class="dato-grande"><b>${ciudades}</b><span>${ciudades === 1 ? 'ciudad' : 'ciudades'}</span></div>
        <div class="dato-grande"><b>${porcentaje} %</b><span>del mundo</span></div>
      </div>
      <div class="barra-progreso"><div style="width:${(paises.length / TOTAL_MUNDO) * 100}%"></div></div>
    </div>`;
  if (paises.length) {
    html += `<div class="lista">${paises.map(([iso, n]) => `
      <div class="fila"><div class="icono">${bandera(iso)}</div><div class="cuerpo">${esc(nombrePais(iso))}</div>
        <span class="sub">${n} ${n === 1 ? 'viaje' : 'viajes'}</span></div>`).join('')}</div>`;
  }
  if (sinPais) {
    html += `<p class="nota">${sinPais} ${sinPais === 1 ? 'escapada no tiene' : 'escapadas no tienen'} país porque no se localizó el destino. Editadlas y revisad el destino (ej: «Oporto, Portugal»).</p>`;
  }
  return html;
}

export const acciones = {};
