// ============================================================================
// APP: arranque, barra de arriba, rutas (#/…) y repintado cuando cambian los datos.
//   #/                 Próximas
//   #/recuerdos        Escapadas ya vividas
//   #/ajustes          Ajustes
//   #/e/{id}/{pestaña} Detalle de una escapada (plan, reservas, opciones, lista, gastos, retos, recuerdo)
//                      y sus herramientas (revision, yahoraque, necesito/{cosa}, paradas)
//   #/deseos           Wishlist
//   #/huchas           Huchas · #/hucha/{id} una hucha
//   #/fechas           Fechas especiales
//   #/calendario       Calendario del mes · #/calendario/2026-12 otro mes
// Mientras se arrastra algo (un plan en el horario, días en el calendario) no se
// repinta: se repinta al soltar, para no cortar el arrastre.
// ============================================================================

import { nube, iniciar, conectar, alCambiar } from './nube.js';
import { sesion } from './sesion.js';
import { esc } from './util.js';
import * as bienvenida from './vistas/bienvenida.js';
import * as proximas from './vistas/proximas.js';
import * as detalle from './vistas/detalle.js';
import * as ajustes from './vistas/ajustes.js';
import * as deseos from './vistas/deseos.js';
import * as hucha from './vistas/hucha.js';
import * as fechas from './vistas/fechas.js';
import * as mapa from './vistas/mapa.js';
import * as estadisticas from './vistas/estadisticas.js';
import { montarMapas } from './mapas.js';
import * as billetes from './vistas/billetes.js';
import * as calendario from './vistas/calendario.js';

import { accionesComunes } from './vistas/comunes.js';

const vistas = [bienvenida, proximas, detalle, ajustes, deseos, hucha, fechas, mapa, estadisticas, billetes, calendario];
const acciones = Object.assign({}, accionesComunes, ...vistas.map((v) => v.acciones || {}));

function rutaActual() {
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  return partes;
}

// ----- Barra de arriba ------------------------------------------------------------

function colorEstado() {
  if (!navigator.onLine) return ['var(--naranja)', 'Sin conexión: los cambios se suben al volver'];
  if (nube.estado === 'error') return ['var(--rojo)', nube.mensajeError];
  if (nube.estado === 'enVivo' && !nube.pendientes) return ['var(--verde)', 'Sincronizado'];
  if (nube.pendientes) return ['var(--naranja)', 'Subiendo cambios…'];
  return ['var(--naranja)', 'Conectando…'];
}

function pintarBarra(partes) {
  const barra = document.getElementById('barra');
  if (!sesion.estaConfigurada || !nube.lista) {
    barra.hidden = true;
    return;
  }
  barra.hidden = false;
  const [color, texto] = colorEstado();
  const seccion = partes[0] || '';
  const activa = (s) => (seccion === s ? 'activa' : '');
  barra.innerHTML = `
    <div class="dentro">
      <a class="marca" href="#/" title="${esc(texto)}">
        <span class="punto" style="background:${color}"></span>
        <span>✈️ <span class="texto-marca">Nuestras <em>Escapadas</em></span></span>
      </a>
      <nav>
        <a href="#/" class="${['', 'e', 'huchas', 'hucha'].includes(seccion) ? 'activa' : ''}">Escapadas</a>
        <a href="#/calendario" class="${activa('calendario')}">Calendario</a>
        <a href="#/mapa" class="${activa('mapa')}">Mapa</a>
        <a href="#/recuerdos" class="${['recuerdos', 'estadisticas'].includes(seccion) ? 'activa' : ''}">Recuerdos</a>
        <a href="#/deseos" class="${activa('deseos')}">Deseos</a>
        <a href="#/ajustes" class="${['ajustes', 'fechas'].includes(seccion) ? 'activa' : ''}" title="Ajustes">⚙️</a>
      </nav>
    </div>`;
}

/** Ancho de la página: las de la «revista» a todo lo ancho; las de leer y rellenar, más estrechas. */
function anchoDe(partes) {
  if (!sesion.estaConfigurada || !nube.lista) return 'lectura';
  return ['', 'e', 'recuerdos', 'calendario', 'mapa'].includes(partes[0] || '') ? '' : 'lectura';
}

let repintarAlSoltar = false;
window.addEventListener('escapadas:fin-arrastre', () => {
  if (repintarAlSoltar) {
    repintarAlSoltar = false;
    pintar();
  }
});

// ----- Repintado (conserva el campo en el que se está escribiendo) ---------------------

function pintar() {
  // Arrastrando un plan o eligiendo días: se repinta al soltar.
  if (document.body.dataset.arrastrando) {
    repintarAlSoltar = true;
    return;
  }
  const app = document.getElementById('app');
  const partes = rutaActual();
  pintarBarra(partes);

  let html;
  if (!nube.lista) {
    html = `<div class="banner error" style="margin-top:24px">${esc(nube.errorConfig || 'Cargando…')}</div>`;
  } else if (!sesion.estaConfigurada) {
    html = bienvenida.pintar();
  } else if (partes[0] === 'e' && partes[1]) {
    html = detalle.pintar(partes[1], partes[2] || 'plan', partes[3]);
  } else if (partes[0] === 'ajustes') {
    html = ajustes.pintar();
  } else if (partes[0] === 'recuerdos') {
    html = proximas.pintarRecuerdos();
  } else if (partes[0] === 'deseos') {
    html = deseos.pintar();
  } else if (partes[0] === 'huchas') {
    html = hucha.pintarLista();
  } else if (partes[0] === 'hucha' && partes[1]) {
    html = hucha.pintarDetalle(partes[1]);
  } else if (partes[0] === 'fechas') {
    html = fechas.pintar();
  } else if (partes[0] === 'mapa') {
    html = mapa.pintar();
  } else if (partes[0] === 'estadisticas') {
    html = estadisticas.pintar();
  } else if (partes[0] === 'calendario') {
    html = calendario.pintar(partes[1]);
  } else {
    html = proximas.pintar();
  }

  // Lo que se está escribiendo no se pierde al llegar datos nuevos.
  const activo = document.activeElement;
  const idActivo = activo && app.contains(activo) && activo.id ? activo.id : null;
  const guardados = {};
  app.querySelectorAll('input[id], textarea[id], select[id]').forEach((el) => {
    if (el.type !== 'checkbox') guardados[el.id] = el.value;
  });
  const inicioSel = idActivo && 'selectionStart' in activo ? activo.selectionStart : null;
  // Tampoco se pierde hasta dónde se había desplazado el horario o la línea de tiempo.
  const desplazados = {};
  app.querySelectorAll('[data-scroll-id]').forEach((el) => { desplazados[el.dataset.scrollId] = el.scrollLeft; });

  app.className = anchoDe(partes);
  app.innerHTML = html;

  app.querySelectorAll('[data-scroll-id]').forEach((el) => {
    const id = el.dataset.scrollId;
    if (id in desplazados) {
      el.scrollLeft = desplazados[id];
    } else {
      // La primera vez, el horario se abre en el día de hoy (si el viaje está en curso).
      const hoy = el.querySelector('[data-scroll-a]');
      if (hoy) el.scrollLeft = Math.max(0, hoy.offsetLeft - 58);
    }
  });

  for (const [id, valor] of Object.entries(guardados)) {
    const el = document.getElementById(id);
    if (el && el.dataset.conservar !== undefined) el.value = valor;
  }
  if (idActivo) {
    const el = document.getElementById(idActivo);
    if (el) {
      el.focus();
      try { if (inicioSel !== null) el.setSelectionRange(inicioSel, inicioSel); } catch { /* select */ }
    }
  }
  // Los mapas de esta pantalla (mapas.js).
  montarMapas();
  // La ventana de billetes, si está abierta (billetes.js).
  billetes.refrescar();
}

// ----- Acciones: cualquier elemento con data-accion="nombre" ---------------------------

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-accion]');
  if (!el) return;
  // Un enlace dentro de una fila pulsable (🔗, 📍) se abre normal.
  const enlace = ev.target.closest('a[href]');
  if (enlace && enlace !== el && el.contains(enlace)) return;
  const fn = acciones[el.dataset.accion];
  if (!fn) return;
  ev.preventDefault();
  fn(el, ev);
});

document.addEventListener('change', (ev) => {
  const el = ev.target.closest('[data-cambio]');
  if (!el) return;
  acciones[el.dataset.cambio]?.(el, ev);
});

// Enter en los campos de «añadir rápido».
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing) return;
  const el = ev.target.closest('[data-enter]');
  if (!el) return;
  ev.preventDefault();
  acciones[el.dataset.enter]?.(el, ev);
});

let rutaAnterior = location.hash;
window.addEventListener('hashchange', () => {
  // Al cambiar de pantalla se sube arriba; al cambiar de pestaña del viaje, no.
  // Las herramientas del viaje (revisión, ¿y ahora qué?, necesito, paradas) son pantallas nuevas.
  const herramienta = (h) => ['revision', 'yahoraque', 'necesito', 'paradas'].includes(h.split('/')[3]);
  const misma = rutaAnterior.split('/').slice(0, 3).join('/') === location.hash.split('/').slice(0, 3).join('/')
    && herramienta(rutaAnterior) === herramienta(location.hash);
  rutaAnterior = location.hash;
  const modal = document.getElementById('modal');
  if (modal.open) modal.close();
  pintar();
  if (!misma) window.scrollTo(0, 0);
});
window.addEventListener('online', pintar);
window.addEventListener('offline', pintar);
window.addEventListener('escapadas:repintar', pintar);
alCambiar(pintar);

// ----- Arranque ----------------------------------------------------------------------

// Al entrar en un espacio (pantalla de bienvenida) se conecta.
window.addEventListener('escapadas:conectar', () => {
  if (sesion.estaConfigurada && nube.lista) {
    conectar(sesion.codigo, sesion.miId, sesion.miNombre);
  }
  pintar();
});

(async () => {
  await iniciar();
  window.dispatchEvent(new Event('escapadas:conectar'));
  // Cada minuto: que la cuenta atrás y el «hoy» estén al día.
  setInterval(pintar, 60000);
})();
