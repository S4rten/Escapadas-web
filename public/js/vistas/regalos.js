// ============================================================================
// REGALOS Y ENCARGOS (pestaña Lista): a quién queréis traer algo y lo que os han
// pedido. Se marca al comprarlo; los encargos que os van a pagar recuerdan cuánto
// os deben hasta que os lo paguen (como Regalos.swift).
// ============================================================================

import { nube, regalosDe, guardar, cambiar, borrar, nombreDe, anotarNovedad } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, dinero } from '../util.js';
import { nuevoRegalo, pendienteDeCobro, personasDeRegalos, textoPersonas, normalizarTexto, yaVivida } from '../modelos.js';
import { abrirFormulario, confirmar, elegir, borrarConDeshacer } from '../ui.js';
import { sugerenciasRegalos, lugarRegalos } from '../regalosTipicos.js';
import { guiaDe } from '../wikivoyage.js';

/** Personas a las que soléis traer algo (de todos los viajes), las más repetidas primero. */
function personasHabituales() {
  const cuenta = new Map();
  for (const r of nube.datos.regalos) {
    const nombre = (r.paraQuien || '').trim();
    const clave = normalizarTexto(nombre);
    if (!clave) continue;
    const actual = cuenta.get(clave);
    cuenta.set(clave, { nombre: actual?.nombre || nombre, veces: (actual?.veces || 0) + 1 });
  }
  return [...cuenta.values()]
    .sort((a, b) => (a.veces !== b.veces ? b.veces - a.veces : a.nombre.localeCompare(b.nombre)))
    .map((x) => x.nombre);
}

/** Las personas del último viaje anterior a este en el que apuntasteis regalos. */
function personasDelUltimoViaje(e) {
  const conRegalos = new Set(nube.datos.regalos.map((r) => r.escapadaId));
  const anteriores = nube.datos.escapadas.filter((x) => x.id !== e.id && conRegalos.has(x.id) && x.fechaInicio <= e.fechaInicio);
  if (!anteriores.length) return [];
  const anterior = anteriores.reduce((a, b) => (a.fechaInicio > b.fechaInicio ? a : b));
  return personasDeRegalos(regalosDe(anterior.id));
}

function detalle(r) {
  const partes = [`Para ${r.paraQuien}`];
  if (r.esEncargo) partes.push(r.loPagan ? (r.pagado ? '📦 encargo · ya pagado' : '📦 encargo · os lo paga') : '📦 encargo');
  if (r.comprado && r.compradoPorId) partes.push(`lo compró ${nombreDe(r.compradoPorId, sesion.miId)}`);
  if ((r.notas || '').trim()) partes.push(r.notas.trim());
  return partes.join(' · ');
}

function resumen(lista) {
  // Lo vuestro (los encargos que os pagan no cuentan como gasto vuestro).
  const propios = lista.filter((r) => !(r.esEncargo && r.loPagan));
  const gastado = propios.filter((r) => r.comprado).reduce((t, r) => t + (r.precio || 0), 0);
  const previsto = propios.reduce((t, r) => t + (r.presupuesto || 0), 0);
  const deben = lista.filter(pendienteDeCobro);
  const debenTotal = deben.reduce((t, r) => t + (r.precio || 0), 0);
  const faltan = lista.filter((r) => !r.comprado);
  return `
    <div class="fila"><div class="cuerpo">
      ${faltan.length
        ? `<div style="font-weight:600">🛍️ Faltan ${faltan.length} de ${lista.length}: ${esc(textoPersonas(faltan))}</div>`
        : '<div style="font-weight:600;color:var(--verde)">✅ ¡Todo comprado!</div>'}
      ${gastado > 0 || previsto > 0
        ? `<div class="sub" style="${previsto > 0 && gastado > previsto ? 'color:var(--rojo)' : ''}">Gastado en regalos: ${esc(dinero(gastado))}${previsto > 0 ? ` de ${esc(dinero(previsto))} previstos` : ''}</div>`
        : ''}
      ${debenTotal > 0 ? `<div class="sub" style="color:var(--naranja);font-weight:600">💶 Os deben ${esc(dinero(debenTotal))} de encargos: ${esc(textoPersonas(deben))}</div>` : ''}
    </div></div>`;
}

function fila(r) {
  let derecha = '';
  if (r.comprado && r.precio > 0) derecha = `<div class="derecha" style="color:var(--texto)">${esc(dinero(r.precio))}</div>`;
  else if (!r.comprado && r.presupuesto > 0) derecha = `<div class="derecha">≤ ${esc(dinero(r.presupuesto))}</div>`;
  let cobro = '';
  if (pendienteDeCobro(r)) {
    cobro = r.precio > 0
      ? `<button class="mini" style="margin-top:6px;color:var(--naranja)" data-accion="regaloPagado" data-id="${esc(r.id)}">💶 Ya nos ha pagado ${esc(dinero(r.precio))}</button>`
      : '<div class="sub" style="color:var(--naranja)">Apuntad el precio para saber cuánto os debe</div>';
  }
  return `
    <div class="fila ${r.comprado ? 'hecha' : ''}" style="align-items:flex-start">
      <input type="checkbox" ${r.comprado ? 'checked' : ''} data-cambio="regaloComprado" data-id="${esc(r.id)}" title="Comprado">
      <div class="cuerpo">
        <div class="titulo pulsable" style="cursor:pointer" data-accion="editarRegalo" data-id="${esc(r.id)}">${esc((r.que || '').trim() || `Algo para ${r.paraQuien}`)}</div>
        <div class="sub">${esc(detalle(r))}</div>
        ${cobro}
      </div>
      ${derecha}
    </div>`;
}

/** «💡 Típico de Lisboa: …» (regalosTipicos.js). */
function htmlTipicos(e, lista) {
  if (yaVivida(e)) return '';
  const cosas = sugerenciasRegalos(e, guiaDe(e.destino));
  if (!cosas.length) return '';
  const sinDecidir = lista.some((r) => !r.comprado && !(r.que || '').trim());
  return `
    <div class="fila" style="display:block">
      <div class="sub" style="font-weight:600;margin-bottom:6px">💡 Típico de ${esc(lugarRegalos(e))}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${cosas.map((c) =>
        `<button class="mini" style="background:var(--acento-suave);color:var(--acento)" data-accion="regaloTipico" data-escapada="${esc(e.id)}" data-que="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="sub" style="margin-top:6px">${sinDecidir ? 'Toca uno para dárselo a quien aún no tiene regalo decidido.' : 'Toca uno para apuntarlo como regalo.'}</div>
    </div>`;
}

export function pintar(e) {
  const lista = regalosDe(e.id);
  // Primero lo que falta por comprar, agrupado por persona.
  const ordenados = [...lista].sort((a, b) => {
    if (a.comprado !== b.comprado) return a.comprado ? 1 : -1;
    const pa = normalizarTexto(a.paraQuien), pb = normalizarTexto(b.paraQuien);
    if (pa !== pb) return pa < pb ? -1 : 1;
    return a.creadoEn - b.creadoEn;
  });
  const comprados = lista.filter((r) => r.comprado).length;
  let cuerpo = htmlTipicos(e, lista);
  if (!lista.length) {
    cuerpo += '<div class="fila vacia">Apuntad a quién queréis traer algo y los encargos que os hagan (y si os los van a pagar).</div>';
    const anteriores = personasDelUltimoViaje(e);
    if (anteriores.length) {
      cuerpo += `<div class="fila"><button class="enlace" style="text-align:left" data-accion="copiarRegalos" data-escapada="${esc(e.id)}">
        🔁 Los mismos que la última vez: ${esc(anteriores.slice(0, 4).join(', '))}${anteriores.length > 4 ? '…' : ''}</button></div>`;
    }
  } else {
    cuerpo += resumen(lista) + ordenados.map(fila).join('');
  }
  return `
    <h2>🎁 Regalos y encargos ${lista.length ? `<span style="float:right;text-transform:none">${comprados}/${lista.length}</span>` : ''}</h2>
    <div class="lista">
      ${cuerpo}
      <div class="fila"><button class="enlace" data-accion="nuevoRegalo" data-escapada="${esc(e.id)}">＋ Añadir regalo o encargo</button></div>
    </div>`;
}

// ----- Formulario ----------------------------------------------------------------------

function abrirRegalo(r, nuevo) {
  abrirFormulario({
    titulo: nuevo ? 'Nuevo regalo' : (r.esEncargo ? 'Encargo' : 'Regalo'),
    campos: [
      { id: 'paraQuien', etiqueta: '¿Para quién?', tipo: 'texto', valor: r.paraQuien, placeholder: 'Ej: Mamá', sugerencias: personasHabituales().slice(0, 20) },
      { id: 'que', etiqueta: '¿Qué? (opcional)', tipo: 'texto', valor: r.que, placeholder: 'Imán, turrón, una camiseta…' },
      { id: 'esEncargo', etiqueta: '📦 Es un encargo (os lo han pedido)', tipo: 'check', valor: r.esEncargo },
      {
        id: 'loPagan', etiqueta: 'Os lo va a pagar', tipo: 'check', valor: r.loPagan, si: (v) => v.esEncargo,
        ayuda: 'La lista os recuerda cuánto os debe hasta que marquéis que ya os lo ha pagado.'
      },
      { id: 'presupuesto', etiqueta: 'Presupuesto en € (opcional)', tipo: 'numero', valor: r.presupuesto },
      { id: 'comprado', etiqueta: 'Ya está comprado', tipo: 'check', valor: r.comprado },
      { id: 'precio', etiqueta: 'Precio en €', tipo: 'numero', valor: r.precio, si: (v) => v.comprado },
      { id: 'pagado', etiqueta: 'Ya os lo ha pagado', tipo: 'check', valor: r.pagado, si: (v) => v.esEncargo && v.loPagan && v.comprado },
      { id: 'notas', etiqueta: 'Notas', tipo: 'area', valor: r.notas, placeholder: 'Talla, color, dónde comprarlo…' }
    ],
    alGuardar(v) {
      if (!v.paraQuien) return 'Escribe para quién es.';
      const loPagan = !!v.esEncargo && !!v.loPagan;
      const campos = {
        paraQuien: v.paraQuien, que: v.que, esEncargo: !!v.esEncargo, loPagan,
        presupuesto: Math.max(0, v.presupuesto || 0), notas: v.notas, comprado: !!v.comprado
      };
      if (v.comprado) {
        if (!r.comprado) campos.compradoPorId = sesion.miId;
        campos.precio = Math.max(0, v.precio || 0);
        campos.pagado = loPagan && !!v.pagado;
      } else {
        campos.compradoPorId = '';
        campos.precio = 0;
        campos.pagado = false;
      }
      if (nuevo) guardar('regalos', { ...r, ...campos, creadoEn: new Date() });
      else cambiar('regalos', r.id, campos);
    },
    alBorrar: nuevo ? null : () => {
      if (!confirmar('¿Borrar este regalo?')) return false;
      borrarConDeshacer('regalos', r.id, 'Regalo borrado');
    },
    textoBorrar: 'Borrar'
  });
}

export const acciones = {
  nuevoRegalo(el) { abrirRegalo(nuevoRegalo(el.dataset.escapada, sesion.miId), true); },
  async regaloTipico(el) {
    const que = el.dataset.que;
    const escapadaId = el.dataset.escapada;
    const sinDecidir = regalosDe(escapadaId).filter((r) => !r.comprado && !(r.que || '').trim());
    if (sinDecidir.length) {
      const elegido = await elegir({
        titulo: `${que}: ¿para quién?`,
        opciones: [...sinDecidir.map((r) => ({ texto: r.paraQuien, valor: r.id })), { texto: '＋ Regalo nuevo…', valor: 'nuevo' }]
      });
      if (!elegido) return;
      if (elegido !== 'nuevo') {
        cambiar('regalos', elegido, { que });
        return;
      }
    }
    abrirRegalo({ ...nuevoRegalo(escapadaId, sesion.miId), que }, true);
  },
  editarRegalo(el) {
    const r = nube.datos.regalos.find((x) => x.id === el.dataset.id);
    if (r) abrirRegalo(r, false);
  },
  regaloComprado(el) {
    const r = nube.datos.regalos.find((x) => x.id === el.dataset.id);
    if (!r) return;
    const comprado = el.checked;
    const campos = { comprado, compradoPorId: comprado ? sesion.miId : '' };
    if (!comprado) campos.pagado = false;
    cambiar('regalos', r.id, campos);
    if (comprado) {
      const que = (r.que || '').trim() || 'el regalo';
      anotarNovedad('🎁', `compró ${que} para ${r.paraQuien}`, r.escapadaId);
    }
  },
  regaloPagado(el) { cambiar('regalos', el.dataset.id, { pagado: true }); },
  copiarRegalos(el) {
    const e = nube.datos.escapadas.find((x) => x.id === el.dataset.escapada);
    if (!e) return;
    const personas = personasDelUltimoViaje(e);
    const ahora = Date.now();
    personas.forEach((p, i) => {
      // Mismo orden que la última vez, sin decidir aún qué regalo.
      guardar('regalos', { ...nuevoRegalo(e.id, sesion.miId), paraQuien: p, creadoEn: new Date(ahora + i * 10) }, false);
    });
    anotarNovedad('🎁', `apuntó regalos para ${personas.length} personas`, e.id);
  }
};
