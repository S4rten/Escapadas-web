// ============================================================================
// FECHAS ESPECIALES: aniversarios, cumpleaños… (como VistaFechasEspeciales.swift).
//  · #/fechas: lista y alta (se llega desde Ajustes)
//  · Tarjeta en Próximas cuando falta poco, con botón para planear una escapada
// ============================================================================

import { nube, guardar, borrar } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, recortado, desdeInputFecha, fechaMedia, inicioDelDia, sumarDias } from '../util.js';
import {
  EMOJIS_FECHA, nuevaFechaEspecial, proximaOcurrencia, diasHastaFecha, anosQueSeCumplen,
  fechasEspecialesOrdenadas, sorpresaOculta
} from '../modelos.js';
import { confirmar, borrarConDeshacer } from '../ui.js';
import { abrirFormularioEscapada } from './comunes.js';

/** Con cuántos días de antelación sale el aviso en Próximas. */
const DIAS_AVISO = 60;

function subtitulo(f) {
  const partes = [];
  const proxima = proximaOcurrencia(f);
  partes.push(proxima
    ? new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(proxima)
    : fechaMedia(f.fecha));
  const anos = anosQueSeCumplen(f);
  if (anos) partes.push(`cumplís ${anos} ${anos === 1 ? 'año' : 'años'}`);
  if (f.anual) partes.push('cada año');
  return partes.join(' · ');
}

export function pintar() {
  const lista = fechasEspecialesOrdenadas(nube.datos.fechasEspeciales);
  return `
    <p style="margin:0 0 8px"><a href="#/ajustes">‹ Ajustes</a></p>
    <h1>Fechas especiales</h1>

    <h2>Nueva fecha especial</h2>
    <div class="lista">
      <div class="fila">
        <div class="en-linea" style="flex:1">
          <select id="fe-emoji" data-conservar class="estrecho" title="Icono">
            ${EMOJIS_FECHA.map((e) => `<option value="${e}">${e}</option>`).join('')}
          </select>
          <input type="text" id="fe-titulo" data-conservar placeholder="Ej: Nuestro aniversario" data-enter="anadirFecha">
        </div>
      </div>
      <div class="fila">
        <div class="cuerpo">Fecha</div>
        <input type="date" id="fe-fecha" data-conservar style="width:auto">
      </div>
      <div class="fila">
        <div class="cuerpo"><label for="fe-anual">Se repite cada año</label></div>
        <input type="checkbox" id="fe-anual" checked>
      </div>
      <div class="fila"><button class="enlace" data-accion="anadirFecha">＋ Añadir fecha</button></div>
    </div>
    <p class="nota">Para aniversarios y cumpleaños, poned la fecha original (ej: el día que empezasteis): la web calcula los años que cumplís.</p>

    <h2>Vuestras fechas</h2>
    <div class="lista">
      ${lista.length ? lista.map((f) => {
        const dias = diasHastaFecha(f);
        const chip = dias === null ? '<span class="chip gris">Pasada</span>'
          : `<span class="chip ${dias <= 30 ? '' : 'gris'}">${dias === 0 ? '¡Hoy!' : `En ${dias} d`}</span>`;
        return `
          <div class="fila">
            <div class="icono">${esc(f.emoji)}</div>
            <div class="cuerpo"><div class="titulo">${esc(f.titulo)}</div><div class="sub">${esc(subtitulo(f))}</div></div>
            ${chip}
            <button class="mini peligro" data-accion="borrarFecha" data-id="${esc(f.id)}" title="Borrar">✕</button>
          </div>`;
      }).join('') : '<div class="fila vacia">Aún no hay ninguna.</div>'}
    </div>`;
}

/** Aviso en Próximas de la siguiente fecha especial (si falta poco). */
export function htmlTarjeta() {
  const f = fechasEspecialesOrdenadas(nube.datos.fechasEspeciales)[0];
  if (!f) return '';
  const dias = diasHastaFecha(f);
  const proxima = proximaOcurrencia(f);
  if (dias === null || dias > DIAS_AVISO || !proxima) return '';

  const plan = nube.datos.escapadas.find((e) =>
    !sorpresaOculta(e, sesion.miId)
    && inicioDelDia(e.fechaInicio) <= sumarDias(proxima, 3)
    && inicioDelDia(e.fechaFin) >= sumarDias(proxima, -3));

  let cuando = dias === 0 ? '¡Es hoy!' : dias === 1 ? 'Mañana' : `En ${dias} días`;
  cuando += ` · ${new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' }).format(proxima)}`;
  const anos = anosQueSeCumplen(f);
  if (anos) cuando += ` · cumplís ${anos} ${anos === 1 ? 'año' : 'años'}`;

  return `
    <div class="tarjeta" style="background:color-mix(in srgb, #ff2d55 12%, var(--tarjeta))">
      <div class="cabecera">
        <div class="emoji" style="font-size:32px">${esc(f.emoji)}</div>
        <div><h3>${esc(f.titulo)}</h3><div class="sub">${esc(cuando)}</div></div>
      </div>
      ${plan
        ? `<p style="margin:10px 0 0;color:var(--verde);font-weight:600">✅ Ya tenéis plan: ${esc(plan.icono)} ${esc(plan.titulo)}</p>`
        : dias > 0
          ? `<button class="principal" style="margin-top:12px;background:#ff2d55" data-accion="planearFecha" data-fecha="${proxima.getTime()}">✈️ Planear una escapada para esa fecha</button>`
          : ''}
    </div>`;
}

export const acciones = {
  anadirFecha() {
    const titulo = recortado(document.getElementById('fe-titulo')?.value);
    const dia = desdeInputFecha(document.getElementById('fe-fecha')?.value);
    if (!titulo) return document.getElementById('fe-titulo')?.focus();
    if (!dia) return document.getElementById('fe-fecha')?.focus();
    const f = nuevaFechaEspecial(sesion.miId);
    f.titulo = titulo;
    f.emoji = document.getElementById('fe-emoji')?.value || '💍';
    dia.setHours(12, 0, 0, 0);          // mediodía: evita saltos de día por la zona horaria
    f.fecha = dia;
    f.anual = !!document.getElementById('fe-anual')?.checked;
    guardar('fechasEspeciales', f);
    document.getElementById('fe-titulo').value = '';
  },
  borrarFecha(el) {
    const f = nube.datos.fechasEspeciales.find((x) => x.id === el.dataset.id);
    if (f && confirmar(`¿Borrar «${f.titulo}»?`)) borrarConDeshacer('fechasEspeciales', f.id, 'Fecha borrada');
  },
  planearFecha(el) {
    const fecha = new Date(Number(el.dataset.fecha));
    abrirFormularioEscapada(null, (id) => { location.hash = `#/e/${encodeURIComponent(id)}/plan`; }, { fechaInicio: fecha });
  }
};
