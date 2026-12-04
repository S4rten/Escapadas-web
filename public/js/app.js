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

import { nube, iniciar, conectar, alCambiar, esEmpresa } from './nube.js';
import { sesion, tituloEspacio, emojiEspacio } from './sesion.js';
import { esc } from './util.js';
import { elegir } from './ui.js';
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
import * as pasaporte from './vistas/pasaporte.js';
import * as planesSueltos from './vistas/planes.js';
import * as visados from './vistas/visados.js';

import { accionesComunes } from './vistas/comunes.js';

const vistas = [bienvenida, proximas, detalle, ajustes, deseos, hucha, fechas, mapa, estadisticas, billetes, calendario, pasaporte, planesSueltos, visados];

/** Pantallas lúdicas que un espacio de empresa no tiene (se va a Próximas). */
const LUDICAS_EMPRESA = ['deseos', 'huchas', 'hucha', 'pasaporte', 'anuario'];
const acciones = Object.assign({}, accionesComunes, ...vistas.map((v) => v.acciones || {}));

// ----- Varios espacios (como en el iPhone) ------------------------------------------------
// Arriba, junto a la marca: «💑 Nuestras escapadas ▾». Al tocarlo, la lista de espacios
// (✓ en el abierto) y «＋ Añadir otro espacio» (crear o unirse sin salir de este).

/** Cambia al espacio `codigo`: desconecta todo, vacía los datos, conecta el nuevo y va a Próximas. */
function cambiarAEspacio(codigo) {
  if (codigo === sesion.codigo) return;
  sesion.abrir(codigo);
  if (location.hash !== '#/' && location.hash !== '') location.hash = '#/';
  window.dispatchEvent(new Event('escapadas:conectar'));
}

acciones.elegirEspacio = async () => {
  const opciones = [
    ...sesion.espacios.map((e) => ({
      texto: `${e.codigo === sesion.codigo ? '✓ ' : ''}${emojiEspacio(e)} ${tituloEspacio(e)}${e.tipo === 'grupo' ? ' · grupo' : e.tipo === 'empresa' ? ' · empresa' : ''}`,
      valor: e.codigo
    })),
    { texto: '＋ Añadir otro espacio', valor: '__nuevo' }
  ];
  const elegido = await elegir({ titulo: 'Vuestros espacios', mensaje: 'Cada espacio tiene sus propios viajes, gastos y personas.', opciones });
  if (!elegido) return;
  if (elegido === '__nuevo') location.hash = '#/espacio-nuevo';
  else cambiarAEspacio(elegido);
};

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

/** Datos del espacio abierto: los de la nube si ya llegaron; si no, los apuntados. */
function espacioAbierto() {
  if (nube.espacioLeido && nube.codigo === sesion.codigo) return nube.espacio;
  return sesion.actual || { tipo: 'pareja' };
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
      <button type="button" class="selector-espacio" data-accion="elegirEspacio" aria-haspopup="dialog"
        title="Cambiar de espacio o añadir otro">${esc(emojiEspacio(espacioAbierto()))} <span class="texto-espacio">${esc(tituloEspacio(espacioAbierto()))}</span> ▾</button>
      <nav>
        <a href="#/" class="${['', 'e', 'huchas', 'hucha'].includes(seccion) ? 'activa' : ''}">Escapadas</a>
        <a href="#/calendario" class="${activa('calendario')}">Calendario</a>
        <a href="#/mapa" class="${activa('mapa')}">Mapa</a>
        <a href="#/recuerdos" class="${['recuerdos', 'estadisticas', 'pasaporte', 'anuario'].includes(seccion) ? 'activa' : ''}">Recuerdos</a>
        ${esEmpresa() ? '' : `<a href="#/deseos" class="${activa('deseos')}">Deseos</a>`}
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

// ----- El admin ha borrado el espacio (lápida `borrado: true`) -------------------------------
let avisandoBorrado = false;

function avisarEspacioBorrado() {
  if (avisandoBorrado || !nube.espacioBorrado || !sesion.estaConfigurada) return;
  avisandoBorrado = true;
  const titulo = tituloEspacio(espacioAbierto());
  // Después de pintar, para que la ventana no se cierre con el repintado.
  setTimeout(async () => {
    await elegir({
      titulo: 'El admin ha borrado este espacio',
      mensaje: `“${titulo}” ya no existe: sus viajes y datos se han borrado de la nube. Se quita de este dispositivo.`,
      opciones: [{ texto: 'Entendido', valor: 'ok' }]
    });
    avisandoBorrado = false;
    ajustes.quitarEspacioDeAqui();
  }, 0);
}

function pintar() {
  avisarEspacioBorrado();
  // Arrastrando un plan o eligiendo días: se repinta al soltar.
  if (document.body.dataset.arrastrando) {
    repintarAlSoltar = true;
    return;
  }
  const app = document.getElementById('app');
  const partes = rutaActual();
  // El título, el emoji y el tipo del espacio abierto se apuntan para el selector.
  if (nube.espacioLeido && nube.codigo && nube.codigo === sesion.codigo) sesion.recordarDatos(nube.codigo, nube.espacio);
  pintarBarra(partes);

  let html;
  if (!nube.lista) {
    html = `<div class="banner error" style="margin-top:24px">${esc(nube.errorConfig || 'Cargando…')}</div>`;
  } else if (!sesion.estaConfigurada) {
    html = bienvenida.pintar();
  } else if (partes[0] === 'espacio-nuevo') {
    // Añadir otro espacio (crear o unirse) sin salir del actual.
    html = bienvenida.pintar({ anadiendo: true });
  } else if (esEmpresa() && LUDICAS_EMPRESA.includes(partes[0])) {
    // Empresa: sin deseos, huchas, pasaporte ni anuario.
    html = proximas.pintar();
  } else if (partes[0] === 'visados') {
    html = visados.pintarPanel();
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
  } else if (partes[0] === 'pasaporte') {
    html = pasaporte.pintarPasaporte();
  } else if (partes[0] === 'anuario') {
    html = pasaporte.pintarAnuario(partes[1]);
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
  // ¡Sello conseguido!: si acaba de terminar una escapada, cae su sello (pasaporte.js).
  if (!esEmpresa()) pasaporte.revisarSellos();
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

// ----- Transición zoom (como en el iPhone con iOS 18) -----------------------------------
// Al abrir una escapada desde su tarjeta o su portada, la tarjeta crece hasta ser la
// portada de la ficha; al volver, se encoge a su sitio. Usa las «View Transitions» del
// navegador: donde no las hay (o si se pide menos movimiento), se cambia de pantalla sin más.

const NOMBRE_ZOOM = 'zoom-viaje';
const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
let ultimoClic = null;          // { href, el, en }: el enlace que se acaba de pulsar

/** Id de la escapada de una ruta (#/e/{id}/…) o null. */
function idDeRuta(h) {
  const p = String(h || '').replace(/^#\/?/, '').split('/');
  return p[0] === 'e' && p[1] ? decodeURIComponent(p[1]) : null;
}

/** La tarjeta (o la portada) de una escapada en la pantalla actual. */
function elementoDeViaje(id, preferido) {
  if (preferido && document.contains(preferido)) return preferido;
  for (const a of document.querySelectorAll('#app a[href^="#/e/"]')) {
    if (idDeRuta(a.getAttribute('href')) !== id) continue;
    const caja = a.closest('.tarjeta-viaje, .portada');
    if (caja) return caja;
  }
  return null;
}

document.addEventListener('click', (ev) => {
  const a = ev.target.closest('#app a[href^="#/e/"]');
  const caja = a?.closest('.tarjeta-viaje, .portada');
  ultimoClic = caja ? { href: a.getAttribute('href'), el: caja, en: Date.now() } : null;
}, true);

function conZoom(cambio, origen, buscarDestino) {
  if (!document.startViewTransition || menosMovimiento.matches || !origen) {
    cambio();
    return;
  }
  origen.style.viewTransitionName = NOMBRE_ZOOM;
  let destino = null;
  const transicion = document.startViewTransition(() => {
    origen.style.viewTransitionName = '';
    cambio();
    destino = buscarDestino();
    if (destino) destino.style.viewTransitionName = NOMBRE_ZOOM;
  });
  transicion.finished.finally(() => { if (destino) destino.style.viewTransitionName = ''; });
}

let rutaAnterior = location.hash;
window.addEventListener('hashchange', () => {
  // Al cambiar de pantalla se sube arriba; al cambiar de pestaña del viaje, no.
  // Las herramientas del viaje (revisión, ¿y ahora qué?, necesito, paradas, revista) son pantallas nuevas.
  const herramienta = (h) => ['revision', 'yahoraque', 'necesito', 'paradas', 'revista', 'visados', 'itinerario'].includes(h.split('/')[3]);
  const misma = rutaAnterior.split('/').slice(0, 3).join('/') === location.hash.split('/').slice(0, 3).join('/')
    && herramienta(rutaAnterior) === herramienta(location.hash);
  const anterior = rutaAnterior;
  rutaAnterior = location.hash;
  const modal = document.getElementById('modal');
  if (modal.open) modal.close();
  const cambiarPantalla = () => {
    pintar();
    if (!misma) window.scrollTo(0, 0);
  };

  const idAntes = idDeRuta(anterior);
  const idAhora = idDeRuta(location.hash);
  const portadaFicha = () => document.querySelector('#app > .portada');
  if (idAhora && !idAntes && !herramienta(location.hash)) {
    // Entrar en la ficha: desde la tarjeta pulsada (o la primera de ese viaje).
    const clic = ultimoClic && Date.now() - ultimoClic.en < 2000 && idDeRuta(ultimoClic.href) === idAhora ? ultimoClic.el : null;
    conZoom(cambiarPantalla, elementoDeViaje(idAhora, clic), portadaFicha);
  } else if (idAntes && !idAhora && !herramienta(anterior)) {
    // Volver: la portada se encoge hasta su tarjeta (si está en la pantalla nueva).
    conZoom(cambiarPantalla, portadaFicha(), () => elementoDeViaje(idAntes));
  } else {
    cambiarPantalla();
  }
  ultimoClic = null;
});
window.addEventListener('online', pintar);
window.addEventListener('offline', pintar);
window.addEventListener('escapadas:repintar', pintar);
alCambiar(pintar);

// ----- Arranque ----------------------------------------------------------------------

// Al entrar en un espacio (pantalla de bienvenida) se conecta.
// `detail.datosEspacio`: el tipo, el título y el emoji al crear un espacio.
window.addEventListener('escapadas:conectar', (ev) => {
  if (sesion.estaConfigurada && nube.lista) {
    conectar(sesion.codigo, sesion.miId, sesion.miNombre, ev.detail?.datosEspacio || null);
  }
  pintar();
});

(async () => {
  await iniciar();
  window.dispatchEvent(new Event('escapadas:conectar'));
  // Cada minuto: que la cuenta atrás y el «hoy» estén al día.
  setInterval(pintar, 60000);
})();
