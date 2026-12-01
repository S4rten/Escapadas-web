// ============================================================================
// BIENVENIDA: tu nombre y crear un espacio nuevo o unirte con el código
// (igual que VistaBienvenida.swift).
// ============================================================================

import {
  nube, consultarMiembros, mensajeAcceso, esAccesoDenegado, reiniciarPeticion, pedirEntrada, cancelarPeticion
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
  continuadoTrasPermiso: false
};

const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));
const valor = (id) => document.getElementById(id)?.value ?? '';

export function pintar() {
  // Ya le han dejado entrar: se sigue como al pulsar «Unirme».
  if (nube.peticion.tipo === 'admitida' && estado.modo === 'unirme' && !estado.continuadoTrasPermiso) {
    estado.continuadoTrasPermiso = true;
    setTimeout(continuar, 0);
  }

  const crear = estado.modo === 'crear';
  return `
    <div class="bienvenida">
      <div class="emoji">✈️</div>
      <h1>Nuestras Escapadas</h1>
      <p class="nota">Vuestros viajes, planes y gastos, sincronizados con los iPhones.</p>
    </div>

    <h2>Tu nombre</h2>
    <div class="tarjeta">
      <input type="text" id="bv-nombre" data-conservar placeholder="Cómo te ve tu pareja (ej: Álex)" value="${esc(sesion.miNombre)}" autocomplete="given-name">
    </div>

    <h2>Espacio compartido</h2>
    <div class="tarjeta">
      <div class="segmentado">
        <button type="button" class="${!crear ? 'activa' : ''}" data-accion="bvModo" data-modo="unirme">Tengo un código</button>
        <button type="button" class="${crear ? 'activa' : ''}" data-accion="bvModo" data-modo="crear">Crear espacio nuevo</button>
      </div>
      ${crear ? `
        <div class="nota" style="margin:0 0 6px">Código de vuestro espacio</div>
        <div class="codigo">${esc(estado.codigoNuevo)}</div>
        <p class="nota">Tu pareja tendrá que escribir este código. Podrás volver a verlo en Ajustes.</p>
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
    sesion.entrar(nombre, codigo);
    window.dispatchEvent(new Event('escapadas:conectar'));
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
        sesion.entrar(nombre, codigo);
        window.dispatchEvent(new Event('escapadas:conectar'));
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
    if (quien === 'nuevo') sesion.entrar(nombre, codigo);
    else sesion.entrar(quien.nombre, codigo, quien.id);
    reiniciarPeticion();
    window.dispatchEvent(new Event('escapadas:conectar'));
  } catch (error) {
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
