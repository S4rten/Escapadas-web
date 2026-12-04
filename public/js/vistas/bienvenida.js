// ============================================================================
// BIENVENIDA: tu nombre y crear un espacio nuevo o unirte con el código
// (igual que VistaBienvenida.swift).
// ============================================================================

import {
  nube, consultarMiembros, mensajeAcceso, esAccesoDenegado, reiniciarPeticion, pedirEntrada, cancelarPeticion,
  espacioBorradoEnNube
} from '../nube.js';
import { sesion, normalizar, codigoValido, generarCodigo } from '../sesion.js';
import { esc, recortado } from '../util.js';
import { elegir, confirmar } from '../ui.js';
import { htmlPedirEntrada } from './comunes.js';

const estado = {
  modo: 'unirme',               // crear | unirme
  codigoNuevo: generarCodigo(),
  consultando: false,
  mensajeError: '',
  accesoDenegado: false,
  continuadoTrasPermiso: false,
  tipo: 'pareja',               // al crear: pareja | grupo | empresa
  anadiendo: false              // añadiendo otro espacio (ya hay alguno abierto)
};

/** Entra en el espacio y conecta; añadiendo otro, se va a sus Próximas. */
function entrarYConectar(nombre, codigo, id, datosEspacio = null) {
  sesion.entrar(nombre, codigo, id, datosEspacio || {});
  if (estado.anadiendo) location.hash = '#/';
  estado.codigoNuevo = generarCodigo();
  window.dispatchEvent(new CustomEvent('escapadas:conectar', { detail: { datosEspacio } }));
}

const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));
const valor = (id) => document.getElementById(id)?.value ?? '';

export function pintar({ anadiendo = false } = {}) {
  estado.anadiendo = anadiendo;
  // Ya le han dejado entrar: se sigue como al pulsar «Unirme».
  if (nube.peticion.tipo === 'admitida' && estado.modo === 'unirme' && !estado.continuadoTrasPermiso) {
    estado.continuadoTrasPermiso = true;
    setTimeout(continuar, 0);
  }

  const crear = estado.modo === 'crear';
  const grupo = estado.tipo === 'grupo';
  const empresa = estado.tipo === 'empresa';
  const pareja = !grupo && !empresa;
  // Lo que cambia según el tipo: emoji y título de siempre, la explicación y quién escribe el código.
  const porDefecto = empresa ? ['💼', 'Viajes de empresa'] : grupo ? ['🍻', 'Escapadas con amigos'] : ['💑', 'Nuestras escapadas'];
  const explicacion = empresa
    ? 'Para viajes de trabajo: los gastos se reparten entre varias personas y tú serás el primer gestor (decides quién viaja, sigues los visados y cierras el espacio).'
    : grupo
      ? 'En un grupo, los gastos se reparten entre varias personas y se calcula quién paga a quién.'
      : 'Para los dos: los gastos se reparten entre vosotros.';
  return `
    ${anadiendo ? '<a class="enlace" href="#/" style="display:inline-block;margin-top:16px">‹ Volver</a>' : ''}
    <div class="bienvenida">
      <div class="emoji">✈️</div>
      <h1>${anadiendo ? 'Añadir otro espacio' : 'Nuestras Escapadas'}</h1>
      <p class="nota">${anadiendo
        ? 'Crea uno nuevo (por ejemplo, para un grupo de amigos) o únete con su código. El que tienes abierto sigue en la lista de arriba.'
        : 'Vuestros viajes, planes y gastos, sincronizados con los iPhones.'}</p>
    </div>

    <h2>Tu nombre</h2>
    <div class="tarjeta">
      <input type="text" id="bv-nombre" data-conservar placeholder="Cómo te ven los demás (ej: Álex)" value="${esc(anadiendo ? sesion.nombreBase : sesion.miNombre)}" autocomplete="given-name">
    </div>

    <h2>Espacio compartido</h2>
    <div class="tarjeta">
      <div class="segmentado">
        <button type="button" class="${!crear ? 'activa' : ''}" data-accion="bvModo" data-modo="unirme">Tengo un código</button>
        <button type="button" class="${crear ? 'activa' : ''}" data-accion="bvModo" data-modo="crear">Crear espacio nuevo</button>
      </div>
      ${crear ? `
        <div class="segmentado" role="group" aria-label="Tipo de espacio">
          <button type="button" class="${pareja ? 'activa' : ''}" data-accion="bvTipo" data-tipo="pareja" aria-pressed="${pareja}">💑 En pareja</button>
          <button type="button" class="${grupo ? 'activa' : ''}" data-accion="bvTipo" data-tipo="grupo" aria-pressed="${grupo}">🍻 Grupo de amigos</button>
          <button type="button" class="${empresa ? 'activa' : ''}" data-accion="bvTipo" data-tipo="empresa" aria-pressed="${empresa}">💼 Empresa</button>
        </div>
        <div class="en-linea" style="margin-bottom:10px">
          <input type="text" id="bv-emoji" data-conservar placeholder="${porDefecto[0]}" maxlength="4" aria-label="Emoji (opcional)" style="width:64px;text-align:center">
          <input type="text" id="bv-titulo" data-conservar placeholder="${porDefecto[1]}" aria-label="Título (opcional)">
        </div>
        <p class="nota" style="margin-top:0">${explicacion} El título y el emoji son opcionales.</p>
        <div class="nota" style="margin:0 0 6px">Código del espacio</div>
        <div class="codigo">${esc(estado.codigoNuevo)}</div>
        <p class="nota">${pareja ? 'Tu pareja tendrá' : 'Los demás tendrán'} que escribir este código. Podrás volver a verlo en Ajustes.</p>
      ` : `
        <input type="text" id="bv-codigo" data-conservar placeholder="Código (ej: K7QM-X2PD-9TRW)" autocomplete="off" autocapitalize="characters" spellcheck="false" style="font-family:ui-monospace,monospace" data-enter="bvContinuar">
        <p class="nota">Es el mismo código que usáis en los iPhones: lo veis en Ajustes › Código del espacio.</p>
      `}
    </div>

    ${estado.mensajeError ? `<div class="banner error">${esc(estado.mensajeError)}</div>` : ''}

    ${estado.accesoDenegado && !crear ? htmlPedirEntrada('bvPedir', 'bvCancelarPeticion') : ''}

    <button class="principal ancho" data-accion="bvContinuar" ${estado.consultando ? 'disabled' : ''}>
      ${estado.consultando ? 'Comprobando…' : crear ? 'Crear y empezar' : 'Unirme'}
    </button>`;
}

function codigoActual() {
  return estado.modo === 'crear' ? estado.codigoNuevo : normalizar(valor('bv-codigo'));
}

async function continuar() {
  const nombre = recortado(valor('bv-nombre')) || sesion.miNombre;
  const codigo = codigoActual();
  estado.mensajeError = '';
  if (!nombre) {
    estado.mensajeError = 'Escribe tu nombre.';
    return repintar();
  }
  if (!codigoValido(codigo)) {
    estado.mensajeError = 'El código tiene al menos 12 caracteres (ej: K7QM-X2PD-9TRW).';
    return repintar();
  }
  if (estado.modo === 'crear') {
    const titulo = recortado(valor('bv-titulo'));
    const emoji = recortado(valor('bv-emoji'));
    // tipo siempre; título y emoji solo si se escribieron (vacíos = los de siempre).
    const datos = { tipo: estado.tipo, ...(titulo ? { titulo } : {}), ...(emoji ? { emoji } : {}) };
    entrarYConectar(nombre, codigo, undefined, datos);
    return;
  }
  estado.consultando = true;
  repintar();
  try {
    const encontrados = await consultarMiembros(codigo, sesion.miId, nombre);
    estado.consultando = false;
    estado.accesoDenegado = false;
    if (!encontrados.length) {
      repintar();
      if (confirmar('Ese código es nuevo: todavía no hay nadie con él. Si esperabas ver vuestros viajes, revisa que lo has escrito bien.\n\n¿Crear un espacio con este código?')) {
        entrarYConectar(nombre, codigo);
      }
      return;
    }
    repintar();
    const quien = await elegir({
      titulo: '¿Quién eres?',
      mensaje: 'Este espacio ya lo usan otras personas. Si ya estabas (por ejemplo, en tu iPhone), elige tu nombre para que tus gastos y tareas sean los mismos.',
      opciones: [
        ...encontrados.map((m) => ({ texto: `Soy ${m.nombre}`, valor: m })),
        { texto: 'Soy una persona nueva', valor: 'nuevo' }
      ]
    });
    if (!quien) {
      estado.continuadoTrasPermiso = false;
      return;
    }
    reiniciarPeticion();
    // «Soy X»: ese ID solo para ESTE espacio (los demás siguen con el suyo).
    if (quien === 'nuevo') entrarYConectar(nombre, codigo);
    else entrarYConectar(quien.nombre, codigo, quien.id);
  } catch (error) {
    // Sin permiso: ¿es que el admin lo ha borrado? Entonces no se pide permiso para entrar.
    if (esAccesoDenegado(error) && await espacioBorradoEnNube(codigo)) {
      estado.consultando = false;
      estado.mensajeError = 'El admin ha borrado este espacio: sus viajes y datos se han borrado de la nube. Ya no se puede entrar con este código.';
      estado.accesoDenegado = false;
      estado.continuadoTrasPermiso = false;
      repintar();
      return;
    }
    estado.consultando = false;
    estado.mensajeError = mensajeAcceso(error);
    estado.accesoDenegado = esAccesoDenegado(error);
    estado.continuadoTrasPermiso = false;
    repintar();
  }
}

export const acciones = {
  bvModo(el) {
    estado.modo = el.dataset.modo;
    estado.mensajeError = '';
    repintar();
  },
  bvTipo(el) {
    estado.tipo = ['grupo', 'empresa'].includes(el.dataset.tipo) ? el.dataset.tipo : 'pareja';
    repintar();
  },
  bvContinuar: continuar,
  bvPedir() {
    const nombre = recortado(valor('bv-nombre'));
    const codigo = normalizar(valor('bv-codigo'));
    if (!nombre || !codigoValido(codigo)) return;
    estado.continuadoTrasPermiso = false;
    pedirEntrada(codigo, sesion.miId, nombre, false);
  },
  bvCancelarPeticion() {
    cancelarPeticion(normalizar(valor('bv-codigo')));
  }
};
