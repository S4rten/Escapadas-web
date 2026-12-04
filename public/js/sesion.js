// ============================================================================
// SESIÓN: identidad de ESTE navegador (igual que Sesion.swift en el iPhone).
// ID único de la persona, su nombre y el código del espacio compartido.
// ============================================================================

import { nuevoId, recortado } from './util.js';

// Varios espacios (como en el iPhone): la lista va en `espacios`; el código del que está
// abierto sigue en `codigo` (así, el código que ya había es el primer espacio).
// `id` y `nombre` son el ID y el nombre BASE de este navegador: los que usan los espacios
// nuevos. Cada espacio guarda su propio miId y miNombre (en uno puedes ser «Soy X»).
const CLAVE = {
  id: 'escapadas_mi_id_v2',
  nombre: 'escapadas_mi_nombre_v2',
  codigo: 'escapadas_codigo_v2',
  espacios: 'escapadas_espacios_v1'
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

const idBase = leer(CLAVE.id) || (() => { const n = nuevoId(); escribir(CLAVE.id, n); return n; })();

/** Un espacio de la lista, con todo lo que hace falta y nada más. */
const limpiarEspacio = (e) => ({
  codigo: normalizar(e.codigo),
  miId: String(e.miId || idBase),
  miNombre: recortado(e.miNombre),
  titulo: recortado(e.titulo),
  emoji: recortado(e.emoji),
  tipo: e.tipo === 'grupo' || e.tipo === 'empresa' ? e.tipo : 'pareja'
});

/** La lista guardada; si aún no hay, el código que ya tenía este navegador (migración). */
function leerEspacios() {
  try {
    const guardados = JSON.parse(localStorage.getItem(CLAVE.espacios) || 'null');
    if (Array.isArray(guardados)) return guardados.map(limpiarEspacio).filter((e) => codigoValido(e.codigo));
  } catch { /* lista estropeada: se rehace */ }
  const viejo = leer(CLAVE.codigo);
  if (!codigoValido(viejo)) return [];
  const migrado = [limpiarEspacio({ codigo: viejo, miId: idBase, miNombre: leer(CLAVE.nombre) })];
  try { localStorage.setItem(CLAVE.espacios, JSON.stringify(migrado)); } catch { /* sin almacenamiento */ }
  return migrado;
}

function guardarEspacios(lista) {
  try { localStorage.setItem(CLAVE.espacios, JSON.stringify(lista)); } catch { /* sin almacenamiento */ }
}

const espaciosIniciales = leerEspacios();
const abiertoInicial = espaciosIniciales.find((e) => e.codigo === normalizar(leer(CLAVE.codigo))) || espaciosIniciales[0] || null;

export const sesion = {
  /** ID y nombre base del navegador (los de los espacios nuevos). */
  idBase,
  nombreBase: leer(CLAVE.nombre),
  /** Todos los espacios de este navegador, en el orden en que se añadieron. */
  espacios: espaciosIniciales,
  // Los del espacio abierto (todo el código lee estos tres).
  miId: abiertoInicial?.miId || idBase,
  miNombre: abiertoInicial ? (abiertoInicial.miNombre || leer(CLAVE.nombre)) : leer(CLAVE.nombre),
  codigo: abiertoInicial?.codigo || '',

  get estaConfigurada() {
    return recortado(this.miNombre) !== '' && codigoValido(this.codigo);
  },

  /** El espacio abierto (de la lista), o null. */
  get actual() {
    return this.espacios.find((e) => e.codigo === this.codigo) || null;
  },

  /**
   * Entra en un espacio (nuevo o de la lista) y lo deja abierto. Con `id`, en ESE
   * espacio usas ese ID (recuperar tu identidad con «Soy X»); si no, el ID base.
   * `datos`: { titulo, emoji, tipo } si se saben (al crear el espacio).
   */
  entrar(nombre, codigo, id, datos = {}) {
    const limpio = normalizar(codigo);
    const nombreLimpio = recortado(nombre);
    const ya = this.espacios.find((e) => e.codigo === limpio);
    const espacio = limpiarEspacio({ ...(ya || {}), ...datos, codigo: limpio, miId: id || ya?.miId || idBase, miNombre: nombreLimpio });
    this.espacios = ya ? this.espacios.map((e) => (e.codigo === limpio ? espacio : e)) : [...this.espacios, espacio];
    guardarEspacios(this.espacios);
    if (nombreLimpio) {
      this.nombreBase = nombreLimpio;
      escribir(CLAVE.nombre, nombreLimpio);
    }
    this.abrir(limpio);
  },

  /** Deja abierto un espacio de la lista (sin conectar: eso lo hace app.js). */
  abrir(codigo) {
    const e = this.espacios.find((x) => x.codigo === codigo);
    if (!e) return;
    this.codigo = e.codigo;
    this.miId = e.miId;
    this.miNombre = e.miNombre || this.nombreBase;
    escribir(CLAVE.codigo, e.codigo);
  },

  cambiarNombre(nuevo) {
    const limpio = recortado(nuevo);
    if (!limpio) return;
    this.miNombre = limpio;
    this.nombreBase = limpio;
    escribir(CLAVE.nombre, limpio);
    this.espacios = this.espacios.map((e) => (e.codigo === this.codigo ? { ...e, miNombre: limpio } : e));
    guardarEspacios(this.espacios);
  },

  /** Apunta el título, el emoji y el tipo de un espacio (para el selector de arriba). */
  recordarDatos(codigo, { titulo = '', emoji = '', tipo = 'pareja' }) {
    const e = this.espacios.find((x) => x.codigo === codigo);
    if (!e) return;
    const nuevo = limpiarEspacio({ ...e, titulo, emoji, tipo });
    if (nuevo.titulo === e.titulo && nuevo.emoji === e.emoji && nuevo.tipo === e.tipo) return;
    this.espacios = this.espacios.map((x) => (x.codigo === codigo ? nuevo : x));
    guardarEspacios(this.espacios);
  },

  /** Quita el espacio abierto de este navegador y abre el siguiente (si queda alguno). */
  salir() {
    const i = this.espacios.findIndex((e) => e.codigo === this.codigo);
    this.espacios = this.espacios.filter((e) => e.codigo !== this.codigo);
    guardarEspacios(this.espacios);
    const siguiente = this.espacios[Math.min(Math.max(i, 0), this.espacios.length - 1)];
    if (siguiente) {
      this.abrir(siguiente.codigo);
    } else {
      this.codigo = '';
      this.miId = idBase;
      this.miNombre = this.nombreBase;
      escribir(CLAVE.codigo, '');
    }
  }
};

/** Título y emoji de un espacio, con los de siempre si están vacíos. */
export const tituloEspacio = (e) => recortado(e?.titulo)
  || (e?.tipo === 'grupo' ? 'Escapadas con amigos' : e?.tipo === 'empresa' ? 'Viajes de empresa' : 'Nuestras escapadas');
export const emojiEspacio = (e) => recortado(e?.emoji) || (e?.tipo === 'grupo' ? '🍻' : e?.tipo === 'empresa' ? '💼' : '💑');

/**
 * Clave de localStorage separada por espacio (lo visto, avisos cerrados…). El primer
 * espacio (el que ya había antes de poder tener varios) sigue leyendo la clave vieja,
 * para no repetir lo que ya se vio.
 */
const codigoMigrado = espaciosIniciales[0]?.codigo || '';
export function leerDelEspacio(base) {
  try {
    const nueva = localStorage.getItem(`${base}__${sesion.codigo}`);
    if (nueva !== null) return nueva;
    return sesion.codigo && sesion.codigo === codigoMigrado ? localStorage.getItem(base) : null;
  } catch { return null; }
}
export function escribirDelEspacio(base, valor) {
  try { localStorage.setItem(`${base}__${sesion.codigo}`, valor); } catch { /* sin almacenamiento */ }
}

export function normalizar(texto) {
  return recortado(texto).toUpperCase().replace(/ /g, '-').replace(/[^A-Z0-9-]/g, '');
}

// (función, no const: la lista de espacios la usa al cargar el módulo)
export function codigoValido(codigo) { return (codigo || '').length >= 12; }

/** Código largo y aleatorio, por ejemplo "K7QM-X2PD-9TRW" (sin letras que se confunden). */
export function generarCodigo() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const azar = new Uint32Array(12);
  crypto.getRandomValues(azar);
  const letras = Array.from(azar, (n) => alfabeto[n % alfabeto.length]).join('');
  return `${letras.slice(0, 4)}-${letras.slice(4, 8)}-${letras.slice(8, 12)}`;
}
