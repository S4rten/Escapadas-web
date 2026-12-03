// ============================================================================
// PIEZAS DE INTERFAZ: ventana de formularios, elegir entre opciones y avisos.
// ============================================================================

import { nube, borrar, guardar } from './nube.js';
import { esc, aInputFecha, aInputHora, aInputFechaHora, desdeInputFecha, desdeInputFechaHora, leerNumero, recortado } from './util.js';

const modal = () => document.getElementById('modal');

// ----- Aviso pequeño abajo ---------------------------------------------------------

let temporizador = null;
export function aviso(texto) {
  const caja = document.getElementById('aviso');
  caja.textContent = texto;
  caja.classList.remove('con-accion');
  caja.classList.add('visible');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => caja.classList.remove('visible'), 2600);
}

/** Aviso con un botón (por ejemplo «Deshacer»), que dura un poco más. */
export function avisoConAccion(texto, textoBoton, accion) {
  const caja = document.getElementById('aviso');
  caja.textContent = '';
  const span = document.createElement('span');
  span.textContent = texto;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.textContent = textoBoton;
  boton.addEventListener('click', () => {
    caja.classList.remove('visible', 'con-accion');
    accion();
  }, { once: true });
  caja.append(span, boton);
  caja.classList.add('visible', 'con-accion');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => caja.classList.remove('visible', 'con-accion'), 6000);
}

export const confirmar = (texto) => window.confirm(texto);

/**
 * Borra y deja 6 s un «Deshacer» abajo (como el iPhone): deshacer vuelve a crear el
 * documento con el MISMO id y los mismos datos (sin anotar otra novedad).
 */
export function borrarConDeshacer(coleccion, id, texto) {
  const copia = (nube.datos[coleccion] || []).find((x) => x.id === id);
  borrar(coleccion, id);
  if (!copia) return;
  const guardada = { ...copia };
  avisoConAccion(texto, 'Deshacer', () => guardar(coleccion, guardada, false));
}

// ----- Formulario en ventana ---------------------------------------------------------
// campos: [{ id, etiqueta, tipo, valor, opciones: [[valor, texto]], ayuda, placeholder,
//            si: (valores) => bool, alCambiar: (valores, poner) => void, zona, paso }]
// tipos: texto, area, numero, fecha, hora, fechahora, select, check, url

function htmlCampo(c) {
  const id = `f-${c.id}`;
  const ph = c.placeholder ? ` placeholder="${esc(c.placeholder)}"` : '';
  let ayuda = c.ayuda ? `<div class="ayuda">${esc(c.ayuda)}</div>` : '';
  // Ayuda que cambia según lo elegido (por ejemplo, el consejo del combustible).
  if (c.ayudaDe) ayuda += `<div class="ayuda" data-ayuda-de="${esc(c.id)}"></div>`;
  // Sugerencias al escribir (por ejemplo, las personas de otros viajes).
  const lista = c.sugerencias?.length
    ? ` list="dl-${esc(c.id)}"` : '';
  const datalist = c.sugerencias?.length
    ? `<datalist id="dl-${esc(c.id)}">${c.sugerencias.map((s) => `<option value="${esc(s)}"></option>`).join('')}</datalist>` : '';
  let control = '';
  switch (c.tipo) {
    case 'check':
      return `<div class="campo check" data-campo="${esc(c.id)}">
        <input type="checkbox" id="${id}" ${c.valor ? 'checked' : ''}>
        <label for="${id}">${esc(c.etiqueta)}</label>
      </div>${ayuda ? `<div class="campo" data-campo-ayuda="${esc(c.id)}">${ayuda}</div>` : ''}`;
    case 'area':
      control = `<textarea id="${id}"${ph}>${esc(c.valor ?? '')}</textarea>`;
      break;
    case 'select':
      control = `<select id="${id}">${(c.opciones || []).map(([v, t]) =>
        `<option value="${esc(v)}" ${String(v) === String(c.valor ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
      break;
    case 'numero':
      control = `<input type="text" inputmode="decimal" id="${id}" value="${c.valor ? esc(String(c.valor).replace('.', ',')) : ''}"${ph}>`;
      break;
    case 'fecha':
      control = `<input type="date" id="${id}" value="${aInputFecha(c.valor)}">`;
      break;
    case 'hora':
      control = `<input type="time" id="${id}" value="${c.valor instanceof Date ? aInputHora(c.valor) : esc(c.valor || '')}">`;
      break;
    case 'fechahora':
      control = `<input type="datetime-local" id="${id}" value="${aInputFechaHora(c.valor, c.zona)}">`;
      break;
    default:
      control = `<input type="${c.tipo === 'url' ? 'url' : 'text'}" id="${id}" value="${esc(c.valor ?? '')}"${ph}${lista}>${datalist}`;
  }
  return `<div class="campo" data-campo="${esc(c.id)}"><label for="${id}">${esc(c.etiqueta)}</label>${control}${ayuda}</div>`;
}

function leerCampo(c) {
  const el = document.getElementById(`f-${c.id}`);
  if (!el) return c.valor;
  switch (c.tipo) {
    case 'check': return el.checked;
    case 'numero': return leerNumero(el.value);
    case 'fecha': return desdeInputFecha(el.value);
    case 'hora': return el.value;                       // "HH:MM" o ""
    case 'fechahora': return desdeInputFechaHora(el.value, c.zona);
    case 'texto': case 'area': case 'url': return recortado(el.value);
    default: return el.value;
  }
}

function ponerCampo(c, valor) {
  const el = document.getElementById(`f-${c.id}`);
  if (!el) return;
  if (c.tipo === 'check') el.checked = !!valor;
  else if (c.tipo === 'numero') el.value = valor ? String(valor).replace('.', ',') : '';
  else if (c.tipo === 'fecha') el.value = aInputFecha(valor);
  else if (c.tipo === 'fechahora') el.value = aInputFechaHora(valor, c.zona);
  else el.value = valor ?? '';
}

export function abrirFormulario({ titulo, campos, textoGuardar = 'Guardar', alGuardar, alBorrar, textoBorrar = 'Eliminar', nota }) {
  const m = modal();
  m.innerHTML = `
    <form method="dialog" novalidate>
      <div class="cabeza">
        <button type="button" class="enlace" data-cerrar>Cancelar</button>
        <h3>${esc(titulo)}</h3>
        <button type="submit" class="enlace"><b>${esc(textoGuardar)}</b></button>
      </div>
      <div class="contenido">
        <div class="banner error" data-error hidden></div>
        ${campos.map(htmlCampo).join('')}
        ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
      </div>
      ${alBorrar ? `<div class="pie"><button type="button" class="peligro ancho" data-borrar>${esc(textoBorrar)}</button></div>` : ''}
    </form>`;

  const valores = () => Object.fromEntries(campos.map((c) => [c.id, leerCampo(c)]));
  const poner = (id, valor) => {
    const c = campos.find((x) => x.id === id);
    if (c) ponerCampo(c, valor);
  };
  const refrescar = () => {
    const v = valores();
    for (const c of campos) {
      if (c.ayudaDe) {
        const caja = m.querySelector(`[data-ayuda-de="${c.id}"]`);
        if (caja) caja.textContent = c.ayudaDe(v) || '';
      }
      if (!c.si) continue;
      const ver = c.si(v);
      m.querySelectorAll(`[data-campo="${c.id}"], [data-campo-ayuda="${c.id}"]`).forEach((el) => { el.hidden = !ver; });
    }
  };

  m.querySelector('form').addEventListener('input', (ev) => {
    const id = ev.target.id?.replace(/^f-/, '');
    const c = campos.find((x) => x.id === id);
    if (c?.alCambiar) c.alCambiar(valores(), poner);
    refrescar();
  });
  m.querySelector('form').addEventListener('change', refrescar);
  m.querySelector('[data-cerrar]').addEventListener('click', () => m.close());
  m.querySelector('[data-borrar]')?.addEventListener('click', () => {
    if (alBorrar() !== false) m.close();
  });
  m.querySelector('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = valores();
    for (const c of campos) {
      if (c.si && !c.si(v)) v[c.id] = undefined;
    }
    const resultado = alGuardar(v);
    if (typeof resultado === 'string') {
      const caja = m.querySelector('[data-error]');
      caja.textContent = resultado;
      caja.hidden = false;
      return;
    }
    m.close();
  });

  refrescar();
  for (const c of campos) c.alCambiar?.(valores(), poner);
  m.showModal();
  const primero = m.querySelector('.contenido input:not([type=checkbox]), .contenido textarea');
  if (primero && !primero.value) primero.focus();
}

// ----- Elegir una opción (por ejemplo «¿Quién eres?») ------------------------------------

export function elegir({ titulo, mensaje, opciones }) {
  return new Promise((resolver) => {
    const m = modal();
    m.innerHTML = `
      <form method="dialog">
        <div class="cabeza"><h3>${esc(titulo)}</h3></div>
        <div class="contenido">
          ${mensaje ? `<p class="nota">${esc(mensaje)}</p>` : ''}
          <div class="lista">
            ${opciones.map((o, i) => `<div class="fila pulsable" data-i="${i}"><div class="cuerpo titulo">${esc(o.texto)}</div></div>`).join('')}
          </div>
          <button type="button" class="ancho" data-cancelar>Cancelar</button>
        </div>
      </form>`;
    let elegido = null;
    m.querySelectorAll('[data-i]').forEach((el) => el.addEventListener('click', () => {
      elegido = opciones[Number(el.dataset.i)].valor;
      m.close();
    }));
    m.querySelector('[data-cancelar]').addEventListener('click', () => m.close());
    m.addEventListener('close', () => resolver(elegido), { once: true });
    m.showModal();
  });
}
