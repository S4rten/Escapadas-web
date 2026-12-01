// ============================================================================
// RETOS DE FOTOS (como VistaRetos.swift). Los retos se pueden preparar antes de
// salir; las fotos se suben desde el primer día del viaje. Cada foto se comprime
// a menos de 750 KB y va en "fotos/{idDelReto}", como en el iPhone.
// ============================================================================

import { nube, retosDe, guardar, cargarFoto, fotoDe, guardarFoto, quitarFoto, borrarReto, nombreDe } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, recortado, fechaLarga } from '../util.js';
import { RETOS_SUGERIDOS, nuevoReto, claveFoto, haEmpezado, normalizarTexto } from '../modelos.js';
import { confirmar, aviso } from '../ui.js';

const BYTES_MAXIMOS = 750000;
const subiendo = new Set();          // retos con una foto subiéndose
const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));

// ----- Compresión: cada foto debe caber en un documento de Firestore (máx. 1 MB) ------------

async function comprimir(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((resolver, rechazar) => {
      const i = new Image();
      i.onload = () => resolver(i);
      i.onerror = rechazar;
      i.src = url;
    });
    for (let lado = 1600; lado >= 600; lado -= 400) {
      const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const ancho = Math.max(1, Math.floor(img.naturalWidth * escala));
      const alto = Math.max(1, Math.floor(img.naturalHeight * escala));
      const lienzo = document.createElement('canvas');
      lienzo.width = ancho;
      lienzo.height = alto;
      const ctx = lienzo.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, ancho, alto);
      ctx.drawImage(img, 0, 0, ancho, alto);
      for (const calidad of [0.75, 0.6, 0.45, 0.3]) {
        const blob = await new Promise((r) => lienzo.toBlob(r, 'image/jpeg', calidad));
        if (blob && blob.size <= BYTES_MAXIMOS) {
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const dataUrl = await new Promise((r) => {
            const lector = new FileReader();
            lector.onload = () => r(lector.result);
            lector.readAsDataURL(blob);
          });
          return { bytes, dataUrl };
        }
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ----- Pantalla ---------------------------------------------------------------------------

function miniatura(r) {
  if (!r.completado) return '<div class="icono" style="font-size:30px;width:48px">📷</div>';
  const clave = claveFoto(r);
  const foto = fotoDe(clave);
  if (foto === undefined) {
    cargarFoto(r, clave);
    return '<div class="icono" style="width:48px">⏳</div>';
  }
  if (!foto) return '<div class="icono" style="font-size:30px;width:48px">🖼️</div>';
  return `<img src="${foto}" alt="" class="miniatura-reto" data-accion="verFotoReto" data-id="${esc(r.id)}">`;
}

function fila(r, puedeFotografiar) {
  const quien = r.completadoPorId === sesion.miId ? sesion.miNombre : nombreDe(r.completadoPorId, sesion.miId);
  let derecha = '';
  if (!r.completado && puedeFotografiar) {
    derecha = subiendo.has(r.id)
      ? '<span class="sub">Subiendo…</span>'
      : `<label class="boton mini" style="padding:4px 10px;font-size:14px;cursor:pointer" title="Subir la foto">📷 Foto
          <input type="file" accept="image/*" hidden data-cambio="subirFotoReto" data-id="${esc(r.id)}"></label>`;
  }
  return `
    <div class="fila">
      ${miniatura(r)}
      <div class="cuerpo ${r.completado ? 'pulsable' : ''}" ${r.completado ? `data-accion="verFotoReto" data-id="${esc(r.id)}" style="cursor:pointer"` : ''}>
        <div class="titulo">${esc(r.texto)}</div>
        <div class="sub" style="${r.completado ? 'color:var(--verde)' : ''}">${r.completado ? `✅ Conseguido por ${esc(quien)}` : 'Pendiente'}</div>
      </div>
      ${derecha}
      <button class="mini peligro" data-accion="borrarReto" data-id="${esc(r.id)}" title="Borrar reto">✕</button>
    </div>`;
}

export function pintar(e) {
  const retos = retosDe(e.id);
  const hechos = retos.filter((r) => r.completado).length;
  const puede = haEmpezado(e);
  const yaAnadidos = new Set(retos.map((r) => normalizarTexto(r.texto)));
  const sugeridos = RETOS_SUGERIDOS.filter((s) => !yaAnadidos.has(normalizarTexto(s)));

  let html = `<h2>📸 Retos de fotos ${retos.length ? `<span style="float:right;text-transform:none">${hechos}/${retos.length}</span>` : ''}</h2>`;
  if (retos.length) {
    html += `<div class="tarjeta">
      <div class="barra-progreso"><div style="width:${(hechos / retos.length) * 100}%"></div></div>
      <div class="nota" style="margin:0;font-weight:600">${hechos === retos.length ? '¡Todos los retos conseguidos! 🏆' : `${hechos} de ${retos.length} retos conseguidos`}</div>
    </div>`;
  }
  html += `<div class="lista">
      <div class="fila"><div class="en-linea" style="flex:1">
        <input type="text" id="reto-nuevo" data-conservar placeholder="Nuevo reto (ej: selfie con un gato)" data-enter="anadirReto" data-escapada="${esc(e.id)}">
        <button class="mini" data-accion="anadirReto" data-escapada="${esc(e.id)}">Añadir</button>
      </div></div>
      ${retos.map((r) => fila(r, puede)).join('')}
    </div>
    <p class="nota">${puede
      ? 'Pulsa «📷 Foto» para subir una (en el móvil puedes hacerla con la cámara). Toca un reto conseguido para ver su foto.'
      : `Preparad los retos ahora: las fotos se podrán subir a partir del ${esc(fechaLarga(e.fechaInicio))}.`}</p>`;

  if (sugeridos.length) {
    html += `<h2>💡 Retos sugeridos</h2>
      <div class="acciones">${sugeridos.map((s) =>
        `<button class="mini" data-accion="anadirRetoSugerido" data-escapada="${esc(e.id)}" data-texto="${esc(s)}">＋ ${esc(s)}</button>`).join('')}</div>`;
  }
  return html;
}

// ----- Ver la foto en grande ------------------------------------------------------------------

function verFoto(r) {
  const foto = fotoDe(claveFoto(r));
  if (!foto) {
    cargarFoto(r, claveFoto(r));
    aviso('Descargando la foto…');
    return;
  }
  const m = document.getElementById('modal');
  m.innerHTML = `
    <form method="dialog">
      <div class="cabeza"><span style="width:70px"></span><h3>${esc(r.texto)}</h3><button type="button" class="enlace" data-cerrar>Cerrar</button></div>
      <div class="contenido" style="text-align:center">
        <img src="${foto}" alt="${esc(r.texto)}" style="max-width:100%;max-height:60vh;border-radius:12px">
        <div class="acciones" style="justify-content:center">
          <a class="boton" href="${foto}" download="reto-${esc(r.id.slice(0, 8))}.jpg">⬇️ Descargar</a>
          <button type="button" class="peligro" data-quitar>Quitar la foto</button>
        </div>
        <p class="nota">Al quitarla, el reto vuelve a quedar pendiente para los dos.</p>
      </div>
    </form>`;
  m.querySelector('[data-cerrar]').addEventListener('click', () => m.close());
  m.querySelector('[data-quitar]').addEventListener('click', () => {
    if (!confirmar('¿Quitar la foto? El reto volverá a quedar pendiente.')) return;
    quitarFoto(r);
    m.close();
  });
  m.showModal();
}

// ----- Acciones ----------------------------------------------------------------------------

function anadir(escapadaId, texto) {
  const t = recortado(texto);
  if (!t) return false;
  guardar('retos', nuevoReto(escapadaId, t, sesion.miId));
  return true;
}

export const acciones = {
  anadirReto(el) {
    const input = document.getElementById('reto-nuevo');
    if (!anadir(el.dataset.escapada, input?.value)) return input?.focus();
    input.value = '';
    input.focus();
  },
  anadirRetoSugerido(el) { anadir(el.dataset.escapada, el.dataset.texto); },
  async subirFotoReto(el) {
    const r = nube.datos.retos.find((x) => x.id === el.dataset.id);
    const archivo = el.files?.[0];
    if (!r || !archivo) return;
    subiendo.add(r.id);
    repintar();
    const resultado = await comprimir(archivo);
    subiendo.delete(r.id);
    if (!resultado) {
      aviso('No se pudo usar esa imagen. Prueba con otra (en JPG o PNG).');
      repintar();
      return;
    }
    guardarFoto(resultado.bytes, r, sesion.miId, resultado.dataUrl);
    aviso('📸 ¡Reto conseguido!');
  },
  verFotoReto(el) {
    const r = nube.datos.retos.find((x) => x.id === el.dataset.id);
    if (r) verFoto(r);
  },
  borrarReto(el) {
    const r = nube.datos.retos.find((x) => x.id === el.dataset.id);
    if (r && confirmar(`¿Borrar el reto «${r.texto}»${r.completado ? ' y su foto' : ''}?`)) borrarReto(r);
  }
};
