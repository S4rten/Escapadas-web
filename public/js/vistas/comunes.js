// ============================================================================
// PIEZAS COMPARTIDAS ENTRE PANTALLAS: pedir permiso para entrar, peticiones de
// otros dispositivos y el formulario de escapada.
// ============================================================================

import {
  nube, solicitudesPendientes, aceptarSolicitud, rechazarSolicitud, guardar, cambiar, votar, quitarCampos,
  esEmpresa, soyGestor
} from '../nube.js';
import { localizarDestino, monedaDePais } from '../geo.js';
import { sesion } from '../sesion.js';
import { esc, recortado, fechaMedia, inicioDelDia } from '../util.js';
import { nuevaEscapada, haEmpezado } from '../modelos.js';
import { abrirFormulario, confirmar } from '../ui.js';

// ----- Pedir permiso para entrar (espacio cerrado) -------------------------------------

export function htmlPedirEntrada(accionPedir, accionCancelar) {
  const p = nube.peticion;
  let cuerpo = '';
  switch (p.tipo) {
    case 'enviando':
      cuerpo = '<p>Enviando la petición…</p>';
      break;
    case 'esperando':
      cuerpo = `
        <p>Petición enviada. En el iPhone de tu pareja saldrá «Un iPhone quiere entrar» con este número:</p>
        <div class="numero-grande">${esc(p.numero)}</div>
        <p class="nota">Que solo te deje entrar si ve el mismo número. En cuanto lo acepte, entrarás solo.</p>
        <button class="ancho" data-accion="${accionCancelar}">Cancelar la petición</button>`;
      break;
    case 'rechazada':
      cuerpo = `<p>Tu pareja no te ha dejado entrar.</p>
        <button class="ancho" data-accion="${accionPedir}">Volver a pedir permiso</button>`;
      break;
    case 'admitida':
      cuerpo = '<p>✅ ¡Te han dejado entrar! Entrando…</p>';
      break;
    case 'error':
      cuerpo = `<div class="banner error">${esc(p.mensaje)}</div>
        <button class="ancho" data-accion="${accionPedir}">Intentarlo otra vez</button>`;
      break;
    default:
      cuerpo = `<p>El espacio está cerrado a dispositivos nuevos. Puedes pedir permiso: a tu pareja le saldrá la petición en su iPhone (en Próximas y en Ajustes › Seguridad).</p>
        <button class="principal ancho" data-accion="${accionPedir}">🔑 Pedir permiso para entrar</button>`;
  }
  return `<div class="tarjeta"><h3 style="margin-bottom:8px">Pedir permiso</h3>${cuerpo}</div>`;
}

// ----- Peticiones de otros dispositivos (para los que ya están dentro) -----------------

export function htmlSolicitudes() {
  const lista = solicitudesPendientes();
  // En empresa solo un gestor contesta las peticiones.
  if (!lista.length || !soyGestor()) return '';
  return lista.map((s) => `
    <div class="tarjeta">
      <h3>📱 Un dispositivo quiere entrar</h3>
      <p><b>${esc(s.nombre || 'Sin nombre')}</b> pide entrar en vuestro espacio. Su número es:</p>
      <div class="numero-grande">${esc(s.numero)}</div>
      <p class="nota">Déjale entrar solo si en su pantalla sale el número ${esc(s.numero)}. Si no sabéis quién es, rechazadlo.</p>
      <div class="acciones">
        <button class="principal" data-accion="aceptarSolicitud" data-id="${esc(s.id)}">Dejar entrar</button>
        <button class="peligro" data-accion="rechazarSolicitud" data-id="${esc(s.id)}">Rechazar</button>
      </div>
    </div>`).join('');
}

// ----- Formulario de escapada (nueva o editar) -------------------------------------------

const ICONOS = ['✈️', '🏖️', '🏔️', '🏙️', '🚗', '🚂', '🏕️', '🎿', '🌴', '🍷', '🎡', '💞'];

/** `sugerido`: datos para una escapada nueva que viene de un deseo, una hucha o una fecha especial. */
export function abrirFormularioEscapada(existente, alCrear, sugerido = {}) {
  const e = existente || { ...nuevaEscapada(sesion.miId), ...sugerido };
  if (!existente && sugerido.fechaInicio && !sugerido.fechaFin) e.fechaFin = e.fechaInicio;
  const presupuestoEditable = !existente || !haEmpezado(existente);
  const campos = [
    { id: 'titulo', etiqueta: 'Título', tipo: 'texto', valor: e.titulo, placeholder: 'Ej: Escapada a Roma' },
    { id: 'destino', etiqueta: 'Destino', tipo: 'texto', valor: e.destino, placeholder: 'Ej: Roma, Italia' },
    { id: 'icono', etiqueta: 'Icono', tipo: 'select', valor: e.icono, opciones: [...new Set([e.icono, ...ICONOS])].map((i) => [i, i]) },
    { id: 'fechaInicio', etiqueta: 'Desde', tipo: 'fecha', valor: e.fechaInicio },
    { id: 'fechaFin', etiqueta: 'Hasta', tipo: 'fecha', valor: e.fechaFin },
    {
      id: 'presupuesto', etiqueta: 'Presupuesto (€, opcional)', tipo: 'numero', valor: e.presupuesto,
      ayuda: presupuestoEditable ? 'Se puede cambiar hasta el día antes del viaje.' : 'El viaje ya ha empezado: el presupuesto ya no se puede cambiar.'
    },
    { id: 'esSorpresa', etiqueta: '🎁 Es una sorpresa para mi pareja', tipo: 'check', valor: e.esSorpresa },
    { id: 'pistaSorpresa', etiqueta: 'Pista para tu pareja', tipo: 'texto', valor: e.pistaSorpresa, si: (v) => v.esSorpresa },
    {
      id: 'diasRevelarAntes', etiqueta: 'Revelar el destino', tipo: 'select', valor: String(e.diasRevelarAntes || 0),
      opciones: [['0', 'El mismo día'], ['1', '1 día antes'], ['2', '2 días antes'], ['3', '3 días antes'], ['7', '1 semana antes']],
      si: (v) => v.esSorpresa
    }
  ];
  if (!presupuestoEditable) campos.splice(5, 1);

  // ----- Espacio de empresa: sin sorpresa y con «Quién viaja» (solo lo cambia un gestor) -----
  const empresa = esEmpresa();
  const conSorpresa = !empresa || !!e.esSorpresa;
  if (!conSorpresa) {
    for (const id of ['esSorpresa', 'pistaSorpresa', 'diasRevelarAntes']) campos.splice(campos.findIndex((c) => c.id === id), 1);
  }
  const editaViajeros = empresa && soyGestor();
  const miembrosIds = nube.miembros.map((m) => m.id);
  const viajerosAntes = Array.isArray(e.viajeros) ? e.viajeros.filter(Boolean) : [];
  // Las personas: el equipo y, si alguien ya no está pero viajaba, también.
  const personas = [...new Set([...miembrosIds, ...viajerosAntes])];
  const nombrePersona = (id) => {
    const n = nube.miembros.find((m) => m.id === id)?.nombre || 'Sin nombre';
    return id === sesion.miId ? `${n} (tú)` : n;
  };
  const idViaja = (i) => `viaja${i}`;
  if (editaViajeros) {
    campos.push({ id: 'todoEquipo', etiqueta: 'Todo el equipo', tipo: 'check', valor: !viajerosAntes.length });
    personas.forEach((id, i) => campos.push({
      id: idViaja(i), etiqueta: nombrePersona(id), tipo: 'check', valor: viajerosAntes.includes(id), si: (v) => !v.todoEquipo
    }));
  }

  abrirFormulario({
    titulo: empresa ? (existente ? 'Editar viaje' : 'Nuevo viaje') : (existente ? 'Editar escapada' : 'Nueva escapada'),
    campos,
    textoGuardar: existente ? 'Guardar' : 'Crear',
    alGuardar(v) {
      if (!v.titulo) return 'Ponle un título.';
      if (!v.fechaInicio || !v.fechaFin) return 'Elige las fechas.';
      if (v.fechaFin < v.fechaInicio) return 'La fecha de vuelta es anterior a la de ida.';
      const campos = {
        titulo: v.titulo,
        destino: v.destino,
        icono: v.icono,
        fechaInicio: inicioDelDia(v.fechaInicio),
        fechaFin: inicioDelDia(v.fechaFin)
      };
      if (conSorpresa) {
        campos.esSorpresa = v.esSorpresa;
        campos.pistaSorpresa = v.esSorpresa ? (v.pistaSorpresa || '') : '';
        campos.diasRevelarAntes = v.esSorpresa ? Number(v.diasRevelarAntes || 0) : 0;
      }
      if (editaViajeros) {
        const elegidos = v.todoEquipo ? [] : personas.filter((_, i) => v[idViaja(i)]).sort();
        if (!v.todoEquipo && !elegidos.length) return 'Marca quién viaja (o «Todo el equipo»).';
        campos.viajeros = elegidos;
      } else if (empresa && !existente) {
        campos.viajeros = [];      // un viaje creado por quien no es gestor: todo el equipo
      }
      if (presupuestoEditable) campos.presupuesto = Math.max(0, v.presupuesto || 0);
      if (existente) {
        cambiar('escapadas', e.id, campos);
      } else {
        guardar('escapadas', { ...e, ...campos });
        alCrear?.(e.id);
      }
      // Destino nuevo o cambiado: se localiza (mapa, país, moneda), como en el iPhone.
      const destinoCambiado = recortado(v.destino) !== recortado(existente?.destino);
      if (v.destino && (destinoCambiado || existente?.latitud == null)) localizarYGuardar(e.id, v.destino, destinoCambiado);
      else if (!v.destino && existente?.latitud != null) quitarCampos('escapadas', e.id, ['latitud', 'longitud']);
    }
  });

  // «Quién viaja»: el título encima del interruptor (gestor) o, si no eres gestor, quién va.
  if (!empresa) return;
  const m = document.getElementById('modal');
  const cabeza = document.createElement('div');
  cabeza.className = 'campo entre-quienes';
  if (editaViajeros) {
    cabeza.innerHTML = '<span class="etiqueta-entre">Quién viaja</span>';
    m.querySelector('[data-campo="todoEquipo"]')?.before(cabeza);
  } else {
    const quien = viajerosAntes.length ? viajerosAntes.map(nombrePersona).join(', ') : 'Todo el equipo';
    cabeza.innerHTML = `<span class="etiqueta-entre">Quién viaja</span><span class="nota" style="margin:0">${esc(quien)} · solo lo cambia un gestor</span>`;
    const ultimo = [...m.querySelectorAll('[data-campo]')].pop();
    ultimo?.after(cabeza);
  }
}

/** Localiza el destino y guarda coordenadas, país y moneda (si no se encuentra, quita lo antiguo). */
async function localizarYGuardar(id, destino, cambiado) {
  const r = await localizarDestino(destino);
  if (r) {
    const campos = { latitud: r.latitud, longitud: r.longitud, paisCodigo: r.paisCodigo };
    const moneda = monedaDePais(r.paisCodigo);
    if (moneda) campos.divisaDestino = moneda;
    cambiar('escapadas', id, campos);
  } else if (cambiado) {
    // Destino nuevo sin localizar: no dejar la posición ni el país del destino anterior.
    cambiar('escapadas', id, { paisCodigo: '' });
    quitarCampos('escapadas', id, ['latitud', 'longitud']);
  }
}

// ----- Votos 👍 / 👎 (deseos y opciones) ---------------------------------------------------

export function htmlVotos(coleccion, item) {
  const votos = item.votos || {};
  const mio = votos[sesion.miId];
  const positivos = Object.values(votos).filter((v) => v > 0).length;
  const negativos = Object.values(votos).filter((v) => v < 0).length;
  return `
    <button class="voto ${mio === 1 ? 'mio' : ''}" data-accion="votar" data-coleccion="${coleccion}" data-id="${esc(item.id)}" data-valor="1" title="Me apetece">👍 ${positivos || ''}</button>
    <button class="voto ${mio === -1 ? 'mio' : ''}" data-accion="votar" data-coleccion="${coleccion}" data-id="${esc(item.id)}" data-valor="-1" title="No me convence">👎 ${negativos || ''}</button>`;
}

// ----- Acciones compartidas ----------------------------------------------------------------

export const accionesComunes = {
  votar(el) {
    const coleccion = el.dataset.coleccion;
    const item = (nube.datos[coleccion] || []).find((x) => x.id === el.dataset.id);
    if (!item) return;
    const valor = Number(el.dataset.valor);
    votar(coleccion, item.id, sesion.miId, (item.votos || {})[sesion.miId] === valor ? null : valor);
  },
  aceptarSolicitud(el) {
    const s = nube.solicitudes.find((x) => x.id === el.dataset.id);
    if (s && soyGestor() && confirmar(`¿Dejar entrar a «${s.nombre}»?\n\nSí, solo si en su pantalla sale el ${s.numero}.`)) aceptarSolicitud(s);
  },
  rechazarSolicitud(el) {
    const s = nube.solicitudes.find((x) => x.id === el.dataset.id);
    if (s && soyGestor()) rechazarSolicitud(s);
  }
};

export function textoFechas(e) {
  return `${fechaMedia(e.fechaInicio)} – ${fechaMedia(e.fechaFin)}`;
}

export const vacio = (texto) => `<div class="fila vacia">${esc(texto)}</div>`;
export const nombreCorto = (t) => recortado(t);
