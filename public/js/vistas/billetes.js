// ============================================================================
// BILLETES (como VistaBilletes.swift): fotos o capturas de tarjetas de embarque,
// QR de entradas, confirmaciones… guardadas dentro de cada reserva. Se ven en
// grande para enseñarlas y se pueden descargar o imprimir.
// ============================================================================

import { nube, billetesDe, imagenBillete, cargarBillete, guardarBillete, borrarBillete } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc } from '../util.js';
import { confirmar, aviso } from '../ui.js';
import { comprimirImagen } from '../imagenes.js';

const estado = { reservaId: '', escapadaId: '', titulo: '', subiendo: false };
const modal = () => document.getElementById('modal');

/** Botón pequeño bajo cada reserva: "🎫 Billetes (2)". */
export function htmlBoton(reservaId, escapadaId, titulo) {
  const cuantos = billetesDe(reservaId).length;
  return `<button class="mini" data-accion="verBilletes" data-reserva="${esc(reservaId)}" data-escapada="${esc(escapadaId)}" data-titulo="${esc(titulo)}">
    🎫 ${cuantos ? `Billetes (${cuantos})` : 'Añadir billete o QR'}</button>`;
}

/** Los billetes guardados (se repinta solo esta parte al llegar datos nuevos). */
function guardados() {
  const lista = billetesDe(estado.reservaId);
  for (const b of lista) cargarBillete(b);
  const miniaturas = lista.map((b) => {
    const img = imagenBillete(b.id);
    return `<div class="billete" data-billete="${esc(b.id)}" title="${esc(b.titulo)}">
      ${img ? `<img src="${img}" alt="${esc(b.titulo)}">` : img === '' ? '🖼️' : '⏳'}</div>`;
  }).join('');
  return `
    ${estado.subiendo ? '<p class="nota">Guardando…</p>' : ''}
    <h2>Guardados (${lista.length})</h2>
    ${lista.length ? `<div class="miniaturas">${miniaturas}</div>
      <p class="nota">Toca uno para verlo en grande, descargarlo o borrarlo.</p>`
      : '<div class="lista"><div class="fila vacia">Todavía no hay billetes guardados en esta reserva.</div></div>'}`;
}

function contenido() {
  return `
    <div class="lista">
      <div class="fila">
        <label class="boton principal" style="cursor:pointer">📷 Elegir foto o captura
          <input type="file" accept="image/*" hidden data-subir-billete></label>
      </div>
    </div>
    <p class="nota">Consejo: haced una captura de la tarjeta de embarque o del QR y elegidla aquí. Se ve también en los iPhones.</p>
    <div data-guardados>${guardados()}</div>`;
}

function pintarVentana() {
  const caja = modal().querySelector('[data-contenido-billetes]');
  if (caja) caja.innerHTML = contenido();
}

function pintarGuardados() {
  const caja = modal().querySelector('[data-guardados]');
  if (caja) caja.innerHTML = guardados();
}

function abrir() {
  const m = modal();
  m.innerHTML = `
    <form method="dialog">
      <div class="cabeza"><span style="width:60px"></span><h3>🎫 ${esc(estado.titulo)}</h3><button type="button" class="enlace" data-cerrar>Listo</button></div>
      <div class="contenido" data-contenido-billetes></div>
    </form>`;
  pintarVentana();
  m.querySelector('[data-cerrar]').addEventListener('click', () => m.close());
  // Subir y abrir, dentro de la ventana.
  m.querySelector('[data-contenido-billetes]').addEventListener('change', async (ev) => {
    const input = ev.target.closest('[data-subir-billete]');
    const archivo = input?.files?.[0];
    if (!archivo) return;
    estado.subiendo = true;
    pintarGuardados();
    const r = await comprimirImagen(archivo);
    estado.subiendo = false;
    input.value = '';
    if (!r) {
      aviso('No se pudo usar esa imagen. Prueba con otra (en JPG o PNG).');
      pintarGuardados();
      return;
    }
    const numero = billetesDe(estado.reservaId).length + 1;
    guardarBillete(r.bytes, r.dataUrl, {
      reservaId: estado.reservaId, escapadaId: estado.escapadaId,
      titulo: `${estado.titulo} · ${numero}`, miId: sesion.miId
    });
    aviso('🎫 Billete guardado');
  });
  m.querySelector('[data-contenido-billetes]').addEventListener('click', (ev) => {
    const casilla = ev.target.closest('[data-billete]');
    if (!casilla) return;
    const b = nube.datos.billetes.find((x) => x.id === casilla.dataset.billete);
    if (b) verBillete(b);
  });
  m.addEventListener('close', () => { estado.reservaId = ''; }, { once: true });
  m.showModal();
}

function verBillete(b) {
  const img = imagenBillete(b.id);
  if (!img) {
    aviso('Descargando el billete…');
    return;
  }
  const caja = modal().querySelector('[data-contenido-billetes]');
  caja.innerHTML = `
    <div style="background:#fff;border-radius:12px;padding:8px;text-align:center">
      <img src="${img}" alt="${esc(b.titulo)}" style="max-width:100%;max-height:65vh">
    </div>
    <p class="nota" style="text-align:center">${esc(b.titulo)}</p>
    <div class="acciones" style="justify-content:center">
      <button type="button" data-volver>‹ Volver</button>
      <a class="boton" href="${img}" download="${esc(b.titulo.replace(/[^\p{L}\p{N} ._-]+/gu, '_'))}.jpg">⬇️ Descargar</a>
      <button type="button" class="peligro" data-borrar>Borrar</button>
    </div>`;
  caja.querySelector('[data-volver]').addEventListener('click', pintarVentana);
  caja.querySelector('[data-borrar]').addEventListener('click', () => {
    if (!confirmar('¿Borrar este billete para los dos?')) return;
    borrarBillete(b);
    pintarVentana();
  });
}

/** Si la ventana está abierta, se actualiza al llegar datos nuevos (billetes descargados…). */
export function refrescar() {
  if (estado.reservaId && modal().open && !modal().querySelector('[data-volver]')) pintarGuardados();
}

export const acciones = {
  verBilletes(el) {
    estado.reservaId = el.dataset.reserva;
    estado.escapadaId = el.dataset.escapada;
    estado.titulo = el.dataset.titulo;
    abrir();
  }
};
