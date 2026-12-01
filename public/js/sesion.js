// ============================================================================
// SESIÓN: identidad de ESTE navegador (igual que Sesion.swift en el iPhone).
// ID único de la persona, su nombre y el código del espacio compartido.
// ============================================================================

import { nuevoId, recortado } from './util.js';

const CLAVE = {
  id: 'escapadas_mi_id_v2',
  nombre: 'escapadas_mi_nombre_v2',
  codigo: 'escapadas_codigo_v2'
};

function leer(clave) {
  try { return localStorage.getItem(clave) || ''; } catch { return ''; }
}

function escribir(clave, valor) {
  try {
    if (valor) localStorage.setItem(clave, valor);
    else localStorage.removeItem(clave);
  } catch { /* navegador sin almacenamiento */ }
}

export const sesion = {
  miId: leer(CLAVE.id) || (() => { const n = nuevoId(); escribir(CLAVE.id, n); return n; })(),
  miNombre: leer(CLAVE.nombre),
  codigo: leer(CLAVE.codigo),

  get estaConfigurada() {
    return recortado(this.miNombre) !== '' && codigoValido(this.codigo);
  },

  /** Entra en un espacio. Con `id`, este navegador adopta ese ID (recuperar tu identidad). */
  entrar(nombre, codigo, id) {
    if (id) {
      this.miId = id;
      escribir(CLAVE.id, id);
    }
    this.miNombre = recortado(nombre);
    this.codigo = normalizar(codigo);
    escribir(CLAVE.nombre, this.miNombre);
    escribir(CLAVE.codigo, this.codigo);
  },

  cambiarNombre(nuevo) {
    const limpio = recortado(nuevo);
    if (!limpio) return;
    this.miNombre = limpio;
    escribir(CLAVE.nombre, limpio);
  },

  /** Sale del espacio (mantiene el ID y el nombre). */
  salir() {
    this.codigo = '';
    escribir(CLAVE.codigo, '');
  }
};

export function normalizar(texto) {
  return recortado(texto).toUpperCase().replace(/ /g, '-').replace(/[^A-Z0-9-]/g, '');
}

export const codigoValido = (codigo) => (codigo || '').length >= 12;

/** Código largo y aleatorio, por ejemplo "K7QM-X2PD-9TRW" (sin letras que se confunden). */
export function generarCodigo() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const azar = new Uint32Array(12);
  crypto.getRandomValues(azar);
  const letras = Array.from(azar, (n) => alfabeto[n % alfabeto.length]).join('');
  return `${letras.slice(0, 4)}-${letras.slice(4, 8)}-${letras.slice(8, 12)}`;
}
