// ============================================================================
// RETOS DE FOTOS (como VistaRetos.swift). Los retos se pueden preparar antes de
// salir; las fotos se suben desde el primer día del viaje. Cada foto se comprime
// a menos de 750 KB y va en "fotos/{idDelReto}", como en el iPhone.
// ============================================================================

import { nube, retosDe, guardar, cargarFoto, fotoDe, guardarFoto, quitarFoto, borrarReto, nombreDe } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, recortado, fechaLarga } from '../util.js';
import { nuevoReto, claveFoto, haEmpezado, yaVivida, diaDelViaje, totalDias } from '../modelos.js';
import { sugerirRetos, retoDelDia } from '../generadorRetos.js';
import { confirmar, aviso } from '../ui.js';
import { comprimirImagen } from '../imagenes.js';

const subiendo = new Set();          // retos con una foto subiéndose
const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));

// ----- Pantalla ---------------------------------------------------------------------------

function miniatura(r) {
  if (!r.completado) return '<div class="icono" style="font-size:30px;width:48px">📷</div>';
  const clave = claveFoto(r);
  const foto = fotoDe(clave);
  if (foto === undefined) {
    cargarFoto(r, clave);
    return '<div class="icono" style="width:48px">⏳</div>';
  }
  // Sin foto: se liberó espacio desde el iPhone (está en una copia en Archivos).
  if (!foto) return '<div class="icono" style="font-size:30px;width:48px" title="La foto ya no está en la nube">🖼️</div>';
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
        ${r.completado && fotoDe(claveFoto(r)) === '' ? '<div class="sub">La foto ya no está en la nube</div>' : ''}
      </div>
      ${derecha}
      <button class="mini peligro" data-accion="borrarReto" data-id="${esc(r.id)}" title="Borrar reto">✕</button>
    </div>`;
}

/** Reto sorpresa del día (generadorRetos.js): el mismo que ven los iPhones. */
function htmlRetoDelDia(e, retos) {
  const hoy = yaVivida(e) ? null : diaDelViaje(e, new Date());
  let cuerpo;
  if (hoy) {
    const texto = retoDelDia(e.id, hoy);
    const aceptado = retos.some((r) => r.texto === texto);
    cuerpo = `<div class="fila" style="display:block">
        <div class="titulo" style="font-weight:700;font-size:17px">${esc(texto)}</div>
        ${aceptado
          ? '<div class="sub" style="color:var(--verde);font-weight:600;margin-top:6px">✅ Aceptado: ya está en vuestra lista de retos</div>'
          : `<button class="principal mini" style="margin-top:8px" data-accion="anadirRetoSugerido" data-escapada="${esc(e.id)}" data-texto="${esc(texto)}">✋ ¡Aceptamos el reto!</button>`}
      </div>`;
    // Retos de días anteriores que no se aceptaron (por si queréis recuperarlos).
    for (let d = 1; d < hoy; d++) {
      const anterior = retoDelDia(e.id, d);
      if (retos.some((r) => r.texto === anterior)) continue;
      cuerpo += `<div class="fila"><div class="cuerpo sub">${esc(anterior)}</div>
        <button class="mini" data-accion="anadirRetoSugerido" data-escapada="${esc(e.id)}" data-texto="${esc(anterior)}">Recuperar</button></div>`;
    }
    if (hoy < totalDias(e)) cuerpo += '<div class="fila vacia">🔒 Mañana se desbloquea otro reto sorpresa.</div>';
  } else if (yaVivida(e)) {
    cuerpo = '<div class="fila vacia">El viaje ha terminado. Los retos sorpresa que aceptasteis están en la lista de abajo.</div>';
  } else {
    cuerpo = '<div class="fila vacia">🔒 Cada día del viaje se desbloqueará un reto sorpresa. ¡No se puede ver antes!</div>';
  }
  return `<h2>🎲 Reto sorpresa del día</h2><div class="lista">${cuerpo}</div>`;
}

export function pintar(e) {
  const retos = retosDe(e.id);
  const hechos = retos.filter((r) => r.completado).length;
  const puede = haEmpezado(e);

  let html = htmlRetoDelDia(e, retos);
  html += `<h2>📸 Retos de fotos ${retos.length ? `<span style="float:right;text-transform:none">${hechos}/${retos.length}</span>` : ''}</h2>`;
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
      <div class="fila"><button class="enlace" data-accion="retosSugeridos" data-escapada="${esc(e.id)}">💡 Retos sugeridos (10 nuevos cada vez)</button></div>
      ${retos.map((r) => fila(r, puede)).join('')}
    </div>
    <p class="nota">${puede
      ? 'Pulsa «📷 Foto» para subir una (en el móvil puedes hacerla con la cámara). Toca un reto conseguido para ver su foto.'
      : `Preparad los retos ahora: las fotos se podrán subir a partir del ${esc(fechaLarga(e.fechaInicio))}.`}</p>`;
  return html;
}

// ----- Ventana con los 10 retos sugeridos -------------------------------------------------

async function abrirSugeridos(e) {
  const m = document.getElementById('modal');
  let sugerencias = [];
  let cargando = true;
  const actuales = () => retosDe(e.id).map((r) => r.texto);
  const dibujar = () => {
    const ya = actuales();
    m.querySelector('[data-cuerpo]').innerHTML = `
      ${cargando && !sugerencias.length ? '<p class="nota">Pensando retos…</p>' : ''}
      <div class="lista">${sugerencias.map((s, i) => `
        <div class="fila">
          <div class="cuerpo">${esc(s)}</div>
          ${ya.includes(s) ? '<span style="color:var(--verde)">✓</span>' : `<button class="mini" type="button" data-sugerido="${i}">＋</button>`}
        </div>`).join('')}</div>
      ${sugerencias.length ? '<p class="nota">Toca ＋ para añadirlo. Cada vez salen otros distintos; los de sitios reales son de cerca de vuestro destino.</p>' : ''}
      <div class="acciones">
        <button type="button" data-todos ${!sugerencias.length || sugerencias.every((s) => ya.includes(s)) ? 'disabled' : ''}>✨ Añadir todos</button>
        <button type="button" data-otros ${cargando ? 'disabled' : ''}>🔄 Otros 10 distintos</button>
      </div>`;
  };
  const generar = async () => {
    cargando = true;
    dibujar();
    sugerencias = await sugerirRetos(e, actuales());
    cargando = false;
    if (m.open) dibujar();
  };
  m.innerHTML = `
    <form method="dialog">
      <div class="cabeza"><span style="width:50px"></span><h3>💡 Retos sugeridos</h3><button type="button" class="enlace" data-cerrar>Listo</button></div>
      <div class="contenido" data-cuerpo></div>
    </form>`;
  m.querySelector('[data-cerrar]').addEventListener('click', () => m.close());
  m.querySelector('[data-cuerpo]').addEventListener('click', (ev) => {
    const uno = ev.target.closest('[data-sugerido]');
    if (uno) {
      anadir(e.id, sugerencias[Number(uno.dataset.sugerido)]);
      setTimeout(dibujar, 50);
    } else if (ev.target.closest('[data-todos]')) {
      const ya = actuales();
      for (const s of sugerencias) if (!ya.includes(s)) anadir(e.id, s);
      setTimeout(dibujar, 50);
    } else if (ev.target.closest('[data-otros]')) {
      generar();
    }
  });
  m.showModal();
  generar();
}

// ----- Ver la foto en grande ------------------------------------------------------------------

function verFoto(r) {
  const foto = fotoDe(claveFoto(r));
  if (foto === '') {
    // Se liberó espacio desde el iPhone: la foto está en una copia en Archivos.
    aviso('La foto ya no está en la nube (se guardó en una copia desde el iPhone).');
    return;
  }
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
  // Sin repetir un reto que ya está en la lista.
  if (retosDe(escapadaId).some((r) => r.texto === t)) return true;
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
  retosSugeridos(el) {
    const e = nube.datos.escapadas.find((x) => x.id === el.dataset.escapada);
    if (e) abrirSugeridos(e);
  },
  async subirFotoReto(el) {
    const r = nube.datos.retos.find((x) => x.id === el.dataset.id);
    const archivo = el.files?.[0];
    if (!r || !archivo) return;
    subiendo.add(r.id);
    repintar();
    const resultado = await comprimirImagen(archivo);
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
