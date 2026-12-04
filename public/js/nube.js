// ============================================================================
// NUBE: conexión con Firestore (lo mismo que Almacen.swift en el iPhone).
// Inicio de sesión anónimo, registro en "accesos", escucha en vivo de cada
// colección y escritura. Las reglas de seguridad son las mismas que para los iPhones.
// ============================================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth, signInAnonymously, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, query, where, setDoc, updateDoc, deleteDoc, getDocs, getDoc,
  onSnapshot, writeBatch, deleteField, FieldPath, Timestamp, Bytes, arrayUnion, arrayRemove, getDocsFromServer
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { firebaseConfig } from './config.js';
import { describir, claveFoto } from './modelos.js';
import { dinero, sumarDias } from './util.js';

/** Colecciones que la web escucha en vivo. */
const COLECCIONES = [
  'escapadas', 'vuelos', 'trenes', 'alojamientos', 'gastos', 'checklist',
  'actividades', 'ideas', 'pagos', 'accesos', 'novedades', 'entradas', 'coches', 'billetes',
  // 2ª tanda
  'retos', 'fechasEspeciales', 'deseos', 'opciones', 'huchas', 'aportaciones', 'regalos',
  // Planes de un día (teatro, cine, cena…), como en el iPhone
  'planes',
  // Espacios de empresa: el estado del visado de cada viajero (solo el estado, nada personal)
  'visados',
  // Espacios de empresa: anticipos, reembolsos y devoluciones de cada viajero
  'anticipos'
];

/** Todo lo que cuelga de una escapada (para borrarla entera, como en el iPhone). */
const COLECCIONES_DE_ESCAPADA = [
  'vuelos', 'trenes', 'alojamientos', 'gastos', 'checklist', 'actividades', 'ideas',
  'retos', 'pagos', 'billetes', 'opciones', 'entradas', 'regalos', 'coches', 'visados', 'anticipos'
];

let app = null;
let auth = null;
let db = null;
let escuchas = [];
let escuchasPeticion = [];
let pendientesPor = {};

function datosVacios() {
  const d = {};
  for (const c of COLECCIONES) d[c] = [];
  return d;
}

export const nube = {
  lista: false,              // Firebase configurado
  errorConfig: '',
  estado: 'desconectado',    // desconectado | conectando | enVivo | error
  mensajeError: '',
  codigo: '',
  miId: '',
  uid: '',
  datos: datosVacios(),
  cargadas: new Set(),       // colecciones que ya han llegado
  miembros: [],
  solicitudes: [],
  espacioCerrado: false,
  cierreAutomatico: false,   // ya se cerró solo una vez (al estar los dos dentro)
  // Datos del espacio (parejas/{codigo}): tipo "pareja" | "grupo" | "empresa", título, emoji
  // y, en empresa, `gestores` (los uid de los accesos que mandan).
  // Política de gastos de la empresa: dietaDiaria y hotelNoche en euros (0 = sin límite).
  // `admin`: el uid de quien creó el espacio (el único que puede borrarlo entero).
  espacio: { tipo: 'pareja', titulo: '', emoji: '', gestores: [], dietaDiaria: 0, hotelNoche: 0, admin: '' },
  // El admin ha borrado el espacio (lápida `borrado: true`): se avisa y se quita de aquí.
  espacioBorrado: false,
  borrandoEspacio: false,    // este navegador lo está borrando ahora mismo
  espacioLeido: false,       // ya llegó el documento del espacio
  accesoDenegado: false,
  pendientes: false,         // hay cambios sin subir
  peticion: { tipo: 'ninguna' }, // ninguna | enviando | esperando(numero) | rechazada | admitida | error(mensaje)

  get escapadasCargadas() { return this.cargadas.has('escapadas'); }
};

// ----- Avisar a la interfaz de que algo ha cambiado ---------------------------

const oyentes = new Set();
let avisoPendiente = false;

export function alCambiar(fn) {
  oyentes.add(fn);
}

function cambiado() {
  if (avisoPendiente) return;
  avisoPendiente = true;
  requestAnimationFrame(() => {
    avisoPendiente = false;
    for (const fn of oyentes) fn();
  });
}

// ----- Arranque ---------------------------------------------------------------

/** Configura Firebase. En Firebase Hosting coge la configuración sola. */
export async function iniciar() {
  let config = null;
  try {
    const r = await fetch('/__/firebase/init.json', { cache: 'no-store' });
    if (r.ok) config = await r.json();
  } catch { /* no está en Firebase Hosting */ }
  if (!config || !config.apiKey) {
    config = firebaseConfig.apiKey ? firebaseConfig : null;
  }
  if (!config) {
    nube.errorConfig = 'Falta la configuración de Firebase. Publicad la web en Firebase Hosting (después de crear la «app web» en la consola) o rellenad js/config.js.';
    return false;
  }
  app = initializeApp(config);
  auth = getAuth(app);
  try {
    // Copia local para que abra al momento y funcione sin conexión (como en el iPhone).
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      ignoreUndefinedProperties: true
    });
  } catch {
    db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  }
  nube.lista = true;
  return true;
}

// ----- Lectura: Timestamp -> Date ---------------------------------------------

function convertir(valor) {
  if (valor instanceof Timestamp) return valor.toDate();
  if (valor instanceof Bytes) return valor;
  if (Array.isArray(valor)) return valor.map(convertir);
  if (valor && typeof valor === 'object') {
    const o = {};
    for (const k of Object.keys(valor)) o[k] = convertir(valor[k]);
    return o;
  }
  return valor;
}

function leerDoc(snap) {
  const d = convertir(snap.data() || {});
  if (!d.id) d.id = snap.id;
  return d;
}

// ----- Seguridad (inicio de sesión anónimo) -------------------------------------

function esperarUsuario() {
  return new Promise((resolver) => {
    const parar = onAuthStateChanged(auth, (u) => { parar(); resolver(u); });
  });
}

async function usuarioAnonimo() {
  const actual = auth.currentUser || await esperarUsuario();
  if (actual) {
    nube.uid = actual.uid;
    return actual.uid;
  }
  const r = await signInAnonymously(auth);
  nube.uid = r.user.uid;
  return r.user.uid;
}

const base = (codigo = nube.codigo) => doc(db, 'parejas', codigo);
const ref = (coleccion, id) => doc(db, 'parejas', nube.codigo, coleccion, id);

/** Nombre con el que sale este navegador en Ajustes › Seguridad. */
const nombreAcceso = (nombre) => `${nombre} (navegador)`.slice(0, 60);

/** Registra este navegador en "accesos". Si ya se confirmó otra vez, no espera a la red. */
async function asegurarAcceso(codigo, miId, nombre) {
  const uid = await usuarioAnonimo();
  const referencia = doc(db, 'parejas', codigo, 'accesos', uid);
  const clave = `escapadas_acceso_${codigo}_${uid}`;
  let confirmado = false;
  try { confirmado = localStorage.getItem(clave) === '1'; } catch { /* sin almacenamiento */ }
  if (confirmado) {
    setDoc(referencia, { miId, nombre: nombreAcceso(nombre) }, { merge: true }).catch(() => {});
    return;
  }
  await setDoc(referencia, { id: uid, miId, nombre: nombreAcceso(nombre), creadoEn: new Date() });
  try { localStorage.setItem(clave, '1'); } catch { /* sin almacenamiento */ }
}

export const esAccesoDenegado = (error) => error?.code === 'permission-denied';

/** Mensaje claro cuando Firebase rechaza la entrada. */
export function mensajeAcceso(error) {
  const codigo = error?.code || '';
  if (codigo === 'permission-denied') {
    return 'Este espacio está cerrado a dispositivos nuevos. Pide permiso para entrar (aquí debajo) o que tu pareja lo abra en Ajustes › Seguridad del iPhone.';
  }
  if (codigo === 'auth/operation-not-allowed' || codigo === 'auth/admin-restricted-operation') {
    return 'Falta activar el inicio de sesión anónimo en la consola de Firebase (Authentication › Método de acceso › Anónimo).';
  }
  if (codigo.startsWith('auth/requests-from-referer') || codigo === 'auth/api-key-not-valid' || codigo === 'auth/unauthorized-domain') {
    return 'Firebase no deja entrar desde esta dirección. Revisad que la clave de la app web permite esta web y que el dominio está en Authentication › Configuración › Dominios autorizados.';
  }
  if (codigo === 'auth/network-request-failed' || codigo === 'unavailable') {
    return 'No hay conexión con la nube. Revisad la conexión a internet.';
  }
  return `No se pudo entrar en el espacio: ${error?.message || error}`;
}

function fallo(error, accion) {
  console.error(error);
  nube.estado = 'error';
  nube.mensajeError = `No se pudo ${accion}: ${error?.message || error}`;
  cambiado();
}

// ----- Conexión -------------------------------------------------------------------

/** ¿El espacio abierto es un grupo de amigos? (sin campo `tipo`, es de pareja) */
export const esGrupo = () => nube.espacio.tipo === 'grupo';

// ----- Espacios de empresa (como en el iPhone) ---------------------------------------------
// Gestor = su uid (el de `accesos/{uid}`) está en `gestores`. Fuera de empresa todos mandan igual.

/** ¿El espacio abierto es de empresa? */
export const esEmpresa = () => nube.espacio.tipo === 'empresa';

/** ¿Los gastos se reparten entre varias personas? (grupo de amigos o empresa) */
export const repartoEntreVarios = () => esGrupo() || esEmpresa();

/** ¿Un acceso (uid) es gestor? */
export const esGestorUid = (uid) => nube.espacio.gestores.includes(uid);

/** ¿Este navegador manda? En pareja y grupo, siempre. En empresa, los gestores y el admin. */
export const soyGestor = () => !esEmpresa() || esGestorUid(nube.uid) || soyAdmin();

// ----- Admin del espacio (como en el iPhone) ------------------------------------------------
// `admin` es el uid de quien creó el espacio: el único que puede borrarlo entero.

/** ¿Este navegador es el admin? */
export const soyAdmin = () => !!nube.uid && nube.espacio.admin === nube.uid;

/** Accesos en orden de antigüedad (empate: uid menor). */
const porAntiguedad = (a, b) => (new Date(a.creadoEn || 0) - new Date(b.creadoEn || 0)) || String(a.id).localeCompare(String(b.id));

/**
 * Espacio antiguo sin admin (o cuyo admin ya no tiene acceso): «Hacerme admin» solo lo ve
 * el acceso más antiguo y, en empresa, si es gestor.
 */
export function puedoHacermeAdmin() {
  if (!nube.uid || !nube.espacioLeido || !nube.cargadas.has('accesos')) return false;
  const admin = nube.espacio.admin;
  if (admin && nube.datos.accesos.some((a) => a.id === admin)) return false;
  const masAntiguo = [...nube.datos.accesos].sort(porAntiguedad)[0];
  if (masAntiguo?.id !== nube.uid) return false;
  return !esEmpresa() || esGestorUid(nube.uid);
}

export function hacermeAdmin() {
  if (!puedoHacermeAdmin()) return;
  if (nube.modoPrueba) {
    nube.espacio = { ...nube.espacio, admin: nube.uid };
    return cambiado();
  }
  updateDoc(base(), { admin: nube.uid }).catch((e) => fallo(e, 'hacerte admin'));
}

/** El admin pasa el admin a otro acceso (en empresa, además, lo hace gestor). */
export function pasarAdmin(uid) {
  if (!soyAdmin() || !uid || uid === nube.uid) return;
  if (nube.modoPrueba) {
    const gestores = esEmpresa() && !esGestorUid(uid) ? [...nube.espacio.gestores, uid] : nube.espacio.gestores;
    nube.espacio = { ...nube.espacio, admin: uid, gestores };
    return cambiado();
  }
  const campos = { admin: uid };
  if (esEmpresa()) campos.gestores = arrayUnion(uid);
  updateDoc(base(), campos).catch((e) => fallo(e, 'pasar el admin'));
}

/** ¿El doc del espacio es una lápida (`borrado: true`)? */
export async function espacioBorradoEnNube(codigo) {
  try {
    const snap = await getDoc(base(codigo));
    return snap.data()?.borrado === true;
  } catch {
    return false;
  }
}

/** Códigos que este navegador está borrando (para no avisarse a sí mismo de la lápida). */
const borrandoAqui = new Set();

/** Todo lo que cuelga del espacio (lo que borra «Borrar el espacio entero»). */
const SUBCOLECCIONES_ESPACIO = [
  'escapadas', 'vuelos', 'trenes', 'alojamientos', 'gastos', 'checklist', 'actividades', 'ideas', 'retos',
  'fotos', 'pagos', 'fechasEspeciales', 'deseos', 'novedades', 'billetes', 'billetesDatos', 'opciones',
  'huchas', 'aportaciones', 'entradas', 'regalos', 'coches', 'planes', 'visados', 'anticipos', 'miembros', 'solicitudes'
];

/**
 * Borra el espacio entero (solo el admin, con conexión). Orden como en el iPhone:
 * a) lápida con merge; b) todas las subcolecciones (del servidor, en lotes de ≤ 400);
 * c) los accesos de los demás; d) lápida sin merge (sin datos); e) mi acceso.
 * Si falla a medias, se puede volver a intentar (retoma). Devuelve true si terminó.
 */
export async function borrarEspacioEntero() {
  if (!soyAdmin() || !nube.codigo) return false;
  const codigo = nube.codigo;
  const miUid = nube.uid;
  borrandoAqui.add(codigo);
  nube.borrandoEspacio = true;
  cambiado();
  try {
    if (!nube.modoPrueba) {
      const espacio = base(codigo);
      const borrarEnLotes = async (refs) => {
        for (let i = 0; i < refs.length; i += 400) {
          const lote = writeBatch(db);
          for (const r of refs.slice(i, i + 400)) lote.delete(r);
          await lote.commit();
        }
      };
      await setDoc(espacio, { borrado: true }, { merge: true });                                      // a
      for (const c of SUBCOLECCIONES_ESPACIO) {                                                         // b
        const snap = await getDocsFromServer(collection(db, 'parejas', codigo, c));
        await borrarEnLotes(snap.docs.map((d) => d.ref));
      }
      const accesos = await getDocsFromServer(collection(db, 'parejas', codigo, 'accesos'));            // c
      await borrarEnLotes(accesos.docs.filter((d) => d.id !== miUid).map((d) => d.ref));
      await setDoc(espacio, { borrado: true, borradoEn: new Date() });                                  // d
      await deleteDoc(doc(db, 'parejas', codigo, 'accesos', miUid));                                    // e
    }
    try { localStorage.removeItem(`escapadas_acceso_${codigo}_${miUid}`); } catch { /* sin almacenamiento */ }
    return true;
  } catch (e) {
    console.error(e);
    nube.borrandoEspacio = false;
    nube.estado = 'error';
    nube.mensajeError = `No se pudo borrar el espacio entero: ${e?.message || e}. Podéis volver a intentarlo: seguirá donde se quedó.`;
    cambiado();
    return false;
  }
}

/** Hace o deja de hacer gestor a un acceso. Nunca deja la empresa sin gestores. */
export function cambiarGestor(uid, gestor) {
  if (!nube.codigo || !esEmpresa() || !soyGestor()) return false;
  const ya = esGestorUid(uid);
  if (gestor === ya) return true;
  if (!gestor && nube.espacio.gestores.length <= 1) return false;
  if (nube.modoPrueba) {
    nube.espacio = {
      ...nube.espacio,
      gestores: gestor ? [...nube.espacio.gestores, uid] : nube.espacio.gestores.filter((x) => x !== uid)
    };
    cambiado();
    return true;
  }
  updateDoc(base(), { gestores: gestor ? arrayUnion(uid) : arrayRemove(uid) })
    .catch((e) => fallo(e, 'cambiar los gestores'));
  return true;
}

/**
 * Estado del visado de un viajero en un viaje. Doc `visados/<escapadaId>_<personaId>`
 * con EXACTAMENTE estos 6 campos (las reglas no admiten más): nunca datos personales.
 */
export function guardarVisado(escapadaId, personaId, estado) {
  const id = `${escapadaId}_${personaId}`;
  const valor = { id, escapadaId, personaId, estado, actualizadoEn: new Date(), actualizadoPorId: nube.miId };
  if (nube.modoPrueba) return simular('visados', id, () => ({ ...valor }));
  if (!nube.codigo) return;
  setDoc(ref('visados', id), valor).catch((e) => fallo(e, 'guardar el visado'));
}

/**
 * Borra un gasto con sus justificantes (billetes con reservaId = id del gasto y sus datos),
 * todo en un lote. En modo de prueba, solo en memoria.
 */
export function borrarGastoConJustificantes(id) {
  const justificantes = nube.datos.billetes.filter((b) => b.reservaId === id);
  if (nube.modoPrueba) {
    for (const b of justificantes) simular('billetes', b.id, null);
    return simular('gastos', id, null);
  }
  if (!nube.codigo) return;
  const lote = writeBatch(db);
  for (const b of justificantes) {
    lote.delete(ref('billetes', b.id));
    lote.delete(ref('billetesDatos', b.id));
  }
  lote.delete(ref('gastos', id));
  lote.commit().catch((e) => fallo(e, 'borrar el gasto'));
}

/** Guarda título, emoji o tipo del espacio (setDoc merge, como el iPhone). */
export function guardarDatosEspacio(campos) {
  if (!nube.codigo) return;
  if (nube.modoPrueba) {
    nube.espacio = { ...nube.espacio, ...campos };
    cambiado();
    return;
  }
  setDoc(base(), campos, { merge: true }).catch((e) => fallo(e, 'guardar los datos del espacio'));
}

/**
 * `datosEspacio`: { tipo, titulo, emoji } al CREAR un espacio; se escriben en cuanto
 * este navegador tiene acceso.
 */
export async function conectar(codigo, miId, miNombre, datosEspacio = null) {
  if (nube.codigo === codigo && escuchas.length) {
    registrarMiembro(miId, miNombre);
    return;
  }
  desconectar();
  nube.codigo = codigo;
  nube.miId = miId;
  nube.estado = 'conectando';
  cambiado();

  try {
    await asegurarAcceso(codigo, miId, miNombre);
  } catch (error) {
    if (nube.codigo === codigo) {
      nube.estado = 'error';
      nube.mensajeError = mensajeAcceso(error);
      nube.accesoDenegado = esAccesoDenegado(error);
      cambiado();
      // Sin permiso: ¿es que el admin lo ha borrado? (la lápida la puede leer cualquiera)
      if (nube.accesoDenegado && await espacioBorradoEnNube(codigo) && nube.codigo === codigo) {
        nube.espacioBorrado = true;
        cambiado();
      }
    }
    return;
  }
  cancelarEscuchaPeticion();
  nube.peticion = { tipo: 'ninguna' };
  nube.accesoDenegado = false;
  if (nube.codigo !== codigo || escuchas.length) return;

  registrarMiembro(miId, miNombre);
  if (datosEspacio) {
    // Quien crea el espacio es su admin; en una empresa, además, el primer gestor
    // (todo en el mismo setDoc que el tipo).
    const datos = { ...datosEspacio, admin: nube.uid };
    if (datosEspacio.tipo === 'empresa') datos.gestores = [nube.uid];
    setDoc(base(codigo), datos, { merge: true }).catch((e) => fallo(e, 'guardar los datos del espacio'));
  }

  // El documento del propio espacio: el candado "cerrado" (y si ya se cerró solo),
  // y el tipo, el título y el emoji.
  escuchas.push(onSnapshot(base(codigo), { includeMetadataChanges: true }, (snap) => {
    nube.espacioCerrado = snap.data()?.cerrado === true;
    nube.cierreAutomatico = snap.data()?.cierreAutomatico === true;
    const tipo = snap.data()?.tipo;
    nube.espacio = {
      tipo: tipo === 'grupo' || tipo === 'empresa' ? tipo : 'pareja',
      titulo: String(snap.data()?.titulo || ''),
      emoji: String(snap.data()?.emoji || ''),
      gestores: Array.isArray(snap.data()?.gestores) ? snap.data().gestores.map(String) : [],
      dietaDiaria: Math.max(0, Number(snap.data()?.dietaDiaria) || 0),
      hotelNoche: Math.max(0, Number(snap.data()?.hotelNoche) || 0),
      admin: String(snap.data()?.admin || '')
    };
    // Lápida: el admin lo ha borrado (si no es este navegador el que lo está borrando).
    if (snap.data()?.borrado === true && !borrandoAqui.has(codigo)) nube.espacioBorrado = true;
    nube.espacioLeido = true;
    espacioDelServidor = !snap.metadata.fromCache;
    revisarCierreAutomatico();
    cambiado();
  }, () => {}));

  for (const c of COLECCIONES) escuchar(c, codigo);

  escuchas.push(onSnapshot(collection(db, 'parejas', codigo, 'miembros'), { includeMetadataChanges: true }, (snap) => {
    nube.miembros = snap.docs
      .map((d) => ({ id: d.id, nombre: d.data().nombre || 'Sin nombre' }))
      .sort((a, b) => a.nombre.toLowerCase().localeCompare(b.nombre.toLowerCase()));
    miembrosDelServidor = !snap.metadata.fromCache;
    revisarCierreAutomatico();
    cambiado();
  }, () => {}));

  escuchas.push(onSnapshot(collection(db, 'parejas', codigo, 'solicitudes'), (snap) => {
    const limite = sumarDias(new Date(), -2);
    const lista = [];
    for (const d of snap.docs) {
      const s = leerDoc(d);
      // Las rechazadas hace más de 2 días se borran solas.
      if (s.estado !== 'pendiente' && s.creadaEn && s.creadaEn < limite) {
        deleteDoc(d.ref).catch(() => {});
        continue;
      }
      lista.push(s);
    }
    nube.solicitudes = lista;
    cambiado();
  }, () => {}));
}

function escuchar(coleccion, codigo) {
  const parar = onSnapshot(
    collection(db, 'parejas', codigo, coleccion),
    { includeMetadataChanges: true },
    (snap) => {
      nube.datos[coleccion] = snap.docs.map(leerDoc);
      invalidarGrupos(coleccion);
      nube.cargadas.add(coleccion);
      pendientesPor[coleccion] = snap.metadata.hasPendingWrites;
      nube.pendientes = Object.values(pendientesPor).some(Boolean);
      if (nube.estado !== 'error') nube.estado = 'enVivo';
      if (coleccion === 'novedades') limpiarNovedadesAntiguas();
      cambiado();
    },
    (error) => {
      nube.estado = 'error';
      nube.mensajeError = `Error de sincronización: ${error.message}`;
      cambiado();
    }
  );
  escuchas.push(parar);
}

// ----- Cierre automático (como en el iPhone) ------------------------------------------
// En cuanto estáis los dos dentro, el espacio se cierra solo a dispositivos nuevos, UNA
// vez: queda `cierreAutomatico: true`, y si luego lo abrís a mano no se vuelve a cerrar.
// Solo con datos del servidor (no de la caché), para no decidir con algo viejo.

let espacioDelServidor = false;
let miembrosDelServidor = false;
let cerrandoSolo = false;

function revisarCierreAutomatico() {
  if (nube.modoPrueba || !nube.codigo || cerrandoSolo) return;
  if (!espacioDelServidor || !miembrosDelServidor) return;
  if (nube.espacioCerrado || nube.cierreAutomatico) return;
  if (esGrupo() || esEmpresa()) return;      // un grupo o una empresa no se cierran solos
  if (new Set(nube.miembros.map((m) => m.id)).size < 2) return;
  cerrandoSolo = true;
  setDoc(base(), { cerrado: true, cierreAutomatico: true }, { merge: true })
    .then(() => anotarNovedad('🔒', 'cerró el espacio a iPhones nuevos: ya estáis los dos', ''))
    .catch(() => { cerrandoSolo = false; });   // se vuelve a intentar con el siguiente cambio
}

export function desconectar() {
  for (const parar of escuchas) parar();
  escuchas = [];
  nube.codigo = '';
  nube.datos = datosVacios();
  nube.cargadas = new Set();
  nube.miembros = [];
  nube.solicitudes = [];
  nube.espacioCerrado = false;
  nube.cierreAutomatico = false;
  nube.espacio = { tipo: 'pareja', titulo: '', emoji: '', gestores: [], dietaDiaria: 0, hotelNoche: 0, admin: '' };
  nube.espacioLeido = false;
  nube.espacioBorrado = false;
  nube.borrandoEspacio = false;
  espacioDelServidor = false;
  miembrosDelServidor = false;
  cerrandoSolo = false;
  nube.accesoDenegado = false;
  nube.pendientes = false;
  nube.estado = 'desconectado';
  nube.mensajeError = '';
  pendientesPor = {};
  novedadesLimpiadas = false;
  fotos.clear();
  fotosOcupan = 0;
  fotosFallidas.clear();
  grupos.clear();
  cambiado();
}

/** Quién está ya en un espacio (al unirse con un código). Antes registra este navegador. */
export async function consultarMiembros(codigo, miId, nombre) {
  await asegurarAcceso(codigo, miId, nombre);
  const snap = await getDocs(collection(db, 'parejas', codigo, 'miembros'));
  return snap.docs
    .map((d) => ({ id: d.id, nombre: d.data().nombre || 'Sin nombre' }))
    .sort((a, b) => a.nombre.toLowerCase().localeCompare(b.nombre.toLowerCase()));
}

export function registrarMiembro(id, nombre) {
  if (!nube.codigo) return;
  setDoc(doc(db, 'parejas', nube.codigo, 'miembros', id), { id, nombre }, { merge: true })
    .catch((e) => fallo(e, 'registrar tu nombre'));
}

// ----- Personas -------------------------------------------------------------------

export function nombreDe(id, miId) {
  const m = nube.miembros.find((x) => x.id === id);
  if (id === miId) return m?.nombre || 'Tú';
  return m?.nombre || 'Tu pareja';
}

export const nombreDePareja = (miId) => nube.miembros.find((m) => m.id !== miId)?.nombre || 'Tu pareja';
export const hayPareja = (miId) => nube.miembros.some((m) => m.id !== miId);

// ----- Escritura -------------------------------------------------------------------

export function anotarNovedad(icono, texto, escapadaId) {
  if (!nube.codigo || !nube.miId) return;
  const id = crypto.randomUUID ? crypto.randomUUID().toUpperCase() : String(Date.now());
  setDoc(ref('novedades', id), { id, autorId: nube.miId, icono, texto, escapadaId, fecha: new Date() })
    .catch(() => {});
}

let novedadesLimpiadas = false;
/** Las novedades de hace más de 7 días se borran solas (una vez por sesión). */
function limpiarNovedadesAntiguas() {
  if (novedadesLimpiadas || !nube.codigo) return;
  novedadesLimpiadas = true;
  const limite = sumarDias(new Date(), -7);
  const viejas = nube.datos.novedades.filter((n) => n.fecha && n.fecha < limite).slice(0, 400);
  if (!viejas.length) return;
  const lote = writeBatch(db);
  for (const n of viejas) lote.delete(ref('novedades', n.id));
  lote.commit().catch(() => {});
}

/**
 * MODO DE PRUEBA (solo para probar la web en el ordenador con datos inventados, sin la nube):
 * si `nube.modoPrueba` es true, los cambios se aplican solo en memoria. En la web publicada
 * nunca está activado.
 */
function simular(coleccion, id, cambio) {
  const lista = nube.datos[coleccion] || (nube.datos[coleccion] = []);
  const i = lista.findIndex((x) => x.id === id);
  if (cambio === null) {
    if (i >= 0) lista.splice(i, 1);
  } else if (i >= 0) {
    lista[i] = cambio(lista[i]);
  } else {
    lista.push(cambio({ id }));
  }
  invalidarGrupos(coleccion);
  cambiado();
}

/** Crea o reemplaza un documento completo (elementos nuevos). Anota la novedad si es nuevo. */
export function guardar(coleccion, valor, anotar = true) {
  if (nube.modoPrueba) return simular(coleccion, valor.id, () => ({ ...valor }));
  if (!nube.codigo) return;
  const yaExiste = (nube.datos[coleccion] || []).some((x) => x.id === valor.id);
  if (anotar && !yaExiste) {
    const n = describir(coleccion, valor, (x) => dinero(x));
    if (n) anotarNovedad(n[0], n[1], n[2]);
  }
  setDoc(ref(coleccion, valor.id), valor).catch((e) => fallo(e, 'guardar'));
}

/** Cambia solo algunos campos (no pisa lo que la web no conoce, como las fotos o el mapa). */
export function cambiar(coleccion, id, campos) {
  if (nube.modoPrueba) return simular(coleccion, id, (x) => ({ ...x, ...campos }));
  if (!nube.codigo) return;
  setDoc(ref(coleccion, id), campos, { merge: true }).catch((e) => fallo(e, 'guardar'));
}

/**
 * Cambia campos que son un mapa ENTERO (por ejemplo, el reparto del presupuesto):
 * con `cambiar` se mezclarían las claves viejas con las nuevas y no se podría quitar
 * ninguna. Así se sustituye el mapa completo, como hace el iPhone.
 */
export function reemplazarCampos(coleccion, id, campos) {
  if (nube.modoPrueba) return simular(coleccion, id, (x) => ({ ...x, ...campos }));
  if (!nube.codigo) return;
  updateDoc(ref(coleccion, id), campos).catch((e) => fallo(e, 'guardar'));
}

/** Quita campos opcionales (por ejemplo, la hora de un plan). */
export function quitarCampos(coleccion, id, nombres) {
  if (nube.modoPrueba) {
    return simular(coleccion, id, (x) => {
      const y = { ...x };
      for (const n of nombres) delete y[n];
      return y;
    });
  }
  if (!nube.codigo) return;
  const campos = {};
  for (const n of nombres) campos[n] = deleteField();
  updateDoc(ref(coleccion, id), campos).catch((e) => fallo(e, 'guardar'));
}

/** Voto de una persona (1 = 👍, -1 = 👎, null = quitarlo) sin tocar el del otro. */
export function votar(coleccion, id, miId, valor) {
  if (!nube.codigo) return;
  updateDoc(ref(coleccion, id), new FieldPath('votos', miId), valor === null ? deleteField() : valor)
    .catch((e) => fallo(e, 'votar'));
}

export function borrar(coleccion, id) {
  if (nube.modoPrueba) return simular(coleccion, id, null);
  if (!nube.codigo) return;
  deleteDoc(ref(coleccion, id)).catch((e) => fallo(e, 'borrar'));
}

/** Borra un vuelo, tren, alojamiento, entrada o coche con sus billetes y su precio en Gastos. */
export function borrarReserva(coleccion, id) {
  if (!nube.codigo) return;
  const lote = writeBatch(db);
  for (const b of nube.datos.billetes.filter((x) => x.reservaId === id)) {
    lote.delete(ref('billetes', b.id));
    lote.delete(ref('billetesDatos', b.id));
  }
  for (const g of nube.datos.gastos.filter((x) => x.reservaId === id)) {
    lote.delete(ref('gastos', g.id));
  }
  lote.delete(ref(coleccion, id));
  lote.commit().catch((e) => fallo(e, 'borrar la reserva'));
}

/** Borra la escapada y todo lo que cuelga de ella (también lo que la web no enseña). */
export async function borrarEscapada(escapada) {
  if (!nube.codigo) return;
  try {
    const refs = [];
    for (const c of COLECCIONES_DE_ESCAPADA) {
      const snap = await getDocs(query(collection(db, 'parejas', nube.codigo, c), where('escapadaId', '==', escapada.id)));
      for (const d of snap.docs) {
        refs.push(d.ref);
        if (c === 'retos') refs.push(ref('fotos', d.id));
        if (c === 'billetes') refs.push(ref('billetesDatos', d.id));
      }
    }
    refs.push(ref('escapadas', escapada.id));
    // Firestore admite como mucho 500 operaciones por lote.
    for (let i = 0; i < refs.length; i += 450) {
      const lote = writeBatch(db);
      for (const r of refs.slice(i, i + 450)) lote.delete(r);
      await lote.commit();
    }
  } catch (e) {
    fallo(e, 'borrar la escapada');
  }
}

// ----- Seguridad: cerrar el espacio, accesos y peticiones ------------------------------

export function cambiarCierre(cerrado) {
  if (!nube.codigo) return;
  setDoc(base(), { cerrado }, { merge: true }).catch((e) => fallo(e, 'cambiar la seguridad'));
}

export function revocarAcceso(acceso) {
  // Nadie puede quitarle el acceso al admin.
  if (acceso.id === nube.uid || acceso.id === nube.espacio.admin) return;
  borrar('accesos', acceso.id);
}

export const solicitudesPendientes = () =>
  nube.solicitudes.filter((s) => s.estado === 'pendiente').sort((a, b) => (b.creadaEn || 0) - (a.creadaEn || 0));

export function aceptarSolicitud(s) {
  if (!nube.codigo || !s.id) return;
  setDoc(ref('accesos', s.id), { id: s.id, miId: s.miId, nombre: s.nombre, creadoEn: new Date() })
    .then(() => {
      deleteDoc(doc(db, 'parejas', nube.codigo, 'solicitudes', s.id)).catch(() => {});
      anotarNovedad('📱', `dejó entrar a un iPhone nuevo (${s.nombre})`, '');
    })
    .catch((e) => fallo(e, 'dejar entrar al dispositivo nuevo'));
}

export function rechazarSolicitud(s) {
  if (!nube.codigo || !s.id) return;
  updateDoc(doc(db, 'parejas', nube.codigo, 'solicitudes', s.id), { estado: 'rechazada' })
    .catch((e) => fallo(e, 'rechazar la petición'));
}

function cancelarEscuchaPeticion() {
  for (const parar of escuchasPeticion) parar();
  escuchasPeticion = [];
}

/** Pide entrar con el espacio cerrado. Con `reconectar`, al dejarle entrar se conecta solo. */
export async function pedirEntrada(codigo, miId, nombre, reconectar) {
  cancelarEscuchaPeticion();
  nube.peticion = { tipo: 'enviando' };
  cambiado();
  let uid;
  try {
    uid = await usuarioAnonimo();
  } catch (e) {
    nube.peticion = { tipo: 'error', mensaje: mensajeAcceso(e) };
    cambiado();
    return;
  }
  const numero = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  const solicitud = doc(db, 'parejas', codigo, 'solicitudes', uid);
  try {
    await setDoc(solicitud, {
      id: uid, miId, nombre: nombreAcceso(nombre), numero, creadaEn: new Date(), estado: 'pendiente'
    });
  } catch (e) {
    nube.peticion = {
      tipo: 'error',
      mensaje: esAccesoDenegado(e)
        ? 'La nube no deja enviar la petición: faltan las reglas nuevas (firestore.rules) en la consola de Firebase.'
        : `No se pudo enviar la petición: ${e.message}`
    };
    cambiado();
    return;
  }
  nube.peticion = { tipo: 'esperando', numero };
  cambiado();

  // Le dejan entrar = aparece su acceso.
  escuchasPeticion.push(onSnapshot(doc(db, 'parejas', codigo, 'accesos', uid), async (snap) => {
    if (!snap.exists() || nube.peticion.tipo !== 'esperando') return;
    cancelarEscuchaPeticion();
    nube.peticion = { tipo: 'admitida' };
    deleteDoc(solicitud).catch(() => {});
    try { localStorage.setItem(`escapadas_acceso_${codigo}_${uid}`, '1'); } catch { /* nada */ }
    cambiado();
    if (reconectar) {
      nube.codigo = '';
      await conectar(codigo, miId, nombre);
    }
  }, () => {}));
  // Se la rechazan = su petición pasa a "rechazada".
  escuchasPeticion.push(onSnapshot(solicitud, (snap) => {
    if (snap.data()?.estado === 'rechazada' && nube.peticion.tipo === 'esperando') {
      cancelarEscuchaPeticion();
      nube.peticion = { tipo: 'rechazada' };
      cambiado();
    }
  }, () => {}));
}

export function cancelarPeticion(codigo) {
  cancelarEscuchaPeticion();
  if (nube.uid && codigo) {
    deleteDoc(doc(db, 'parejas', codigo, 'solicitudes', nube.uid)).catch(() => {});
  }
  nube.peticion = { tipo: 'ninguna' };
  cambiado();
}

export function reiniciarPeticion() {
  nube.peticion = { tipo: 'ninguna' };
  cambiado();
}

// ----- Consultas por escapada ----------------------------------------------------------

const t = (d) => (d ? d.getTime() : 0);

// Las listas de cada escapada (o reserva, o hucha) se agrupan y ordenan UNA vez por cada
// cambio de esa colección, en vez de filtrar y ordenar todo en cada repintado.
// Se rehace solo cuando cambia la colección: el listener pone una lista nueva (y se
// invalida), `simular` la cambia en el sitio (y se invalida) y `desconectar` lo vacía todo.
const grupos = new Map();            // "coleccion|clave" -> { fuente, porId: Map(id -> lista ordenada) }
const SIN_DATOS = Object.freeze([]);

function agrupado(coleccion, lista, clave, orden) {
  const k = `${coleccion}|${clave}`;
  let g = grupos.get(k);
  if (!g || g.fuente !== lista) {
    const porId = new Map();
    for (const x of lista) {
      const id = x[clave];
      let l = porId.get(id);
      if (!l) porId.set(id, (l = []));
      l.push(x);
    }
    // sort es estable y el agrupado conserva el orden: sale igual que filter + sort.
    for (const l of porId.values()) l.sort(orden);
    g = { fuente: lista, porId };
    grupos.set(k, g);
  }
  return g.porId;
}

/** Copia de la lista ya ordenada (copia: hay vistas que la reordenan en el sitio). */
const grupo = (coleccion, clave, orden, id) =>
  (agrupado(coleccion, nube.datos[coleccion] || SIN_DATOS, clave, orden).get(id) || SIN_DATOS).slice();

function invalidarGrupos(coleccion) {
  for (const k of grupos.keys()) if (k.startsWith(`${coleccion}|`)) grupos.delete(k);
}

const de = (coleccion, orden) => (id) => grupo(coleccion, 'escapadaId', orden, id);
const porSalida = (a, b) => t(a.fechaHoraSalida) - t(b.fechaHoraSalida);
const porCreado = (a, b) => t(a.creadoEn) - t(b.creadoEn);
const porCreada = (a, b) => t(a.creadaEn) - t(b.creadaEn);
const porFechaDesc = (a, b) => t(b.fecha) - t(a.fecha);

export const escapada = (id) => nube.datos.escapadas.find((e) => e.id === id);
export const vuelosDe = de('vuelos', porSalida);
export const trenesDe = de('trenes', porSalida);
export const alojamientosDe = de('alojamientos', (a, b) => t(a.entrada) - t(b.entrada));
export const cochesDe = de('coches', (a, b) => t(a.recogida) - t(b.recogida));
export const gastosDe = de('gastos', porFechaDesc);
export const checklistDe = de('checklist', porCreado);
export const actividadesDe = de('actividades', porCreada);
export const ideasDe = de('ideas', porCreada);
export const pagosDe = de('pagos', porFechaDesc);
export const anticiposDe = de('anticipos', porFechaDesc);
export const gastoDeReserva = (reservaId) => nube.datos.gastos.find((g) => g.reservaId === reservaId);

/** Entradas: primero las que tienen día (por fecha); al final, las de fecha abierta. */
export const entradasDe = de('entradas', (a, b) => {
  if (!!a.conFecha !== !!b.conFecha) return a.conFecha ? -1 : 1;
  return a.conFecha ? t(a.fecha) - t(b.fecha) : t(a.creadoEn) - t(b.creadoEn);
});

// ============================================================================
// 2ª TANDA: opciones, hucha, retos con fotos y regalos
// ============================================================================

export const retosDe = de('retos', porCreado);
export const opcionesDe = de('opciones', porCreado);
export const regalosDe = de('regalos', porCreado);
export const aportacionesDe = (huchaId) => grupo('aportaciones', 'huchaId', porFechaDesc, huchaId);
export const huchasActivas = () =>
  nube.datos.huchas.filter((h) => !h.cerrada).sort((a, b) => t(a.creadaEn) - t(b.creadaEn));

/** Marca una opción como la elegida de su tipo (y quita la marca a las demás de ese tipo). */
export function elegirOpcion(opcion, elegida) {
  if (!nube.codigo) return;
  const lote = writeBatch(db);
  if (elegida) {
    for (const o of nube.datos.opciones) {
      if (o.escapadaId === opcion.escapadaId && o.tipo === opcion.tipo && o.id !== opcion.id && o.elegida) {
        lote.update(ref('opciones', o.id), { elegida: false });
      }
    }
    anotarNovedad('✅', `eligió la opción ${opcion.titulo}`, opcion.escapadaId);
  }
  lote.update(ref('opciones', opcion.id), { elegida });
  lote.commit().catch((e) => fallo(e, 'elegir la opción'));
}

/** Borra la hucha y todas sus aportaciones. */
export function borrarHucha(hucha) {
  if (!nube.codigo) return;
  const lote = writeBatch(db);
  for (const a of nube.datos.aportaciones.filter((x) => x.huchaId === hucha.id)) lote.delete(ref('aportaciones', a.id));
  lote.delete(ref('huchas', hucha.id));
  lote.commit().catch((e) => fallo(e, 'borrar la hucha'));
}

// ----- Fotos de los retos ------------------------------------------------------------
// Como en el iPhone: la foto (JPEG de menos de 750 KB) va en "fotos/{idDelReto}" y
// cada una se descarga solo cuando hace falta verla.

const fotos = new Map();         // claveFoto -> "data:image/jpeg;base64,…" (o '' si no hay)
const fotosEnDescarga = new Set();
const fotosFallidas = new Map(); // claveFoto -> hora del fallo (sin conexión, etc.): se reintenta luego

// Tope de memoria: unos 40 MB de texto. El Map va de la menos vista a la más vista
// (al usar una se saca y se vuelve a meter), así que se sueltan primero las primeras.
const TOPE_FOTOS = 40 * 1024 * 1024;
const REINTENTO_FOTO = 30000;
let fotosOcupan = 0;

function ponerFoto(clave, dataUrl) {
  const vieja = fotos.get(clave);
  if (vieja !== undefined) {
    fotosOcupan -= vieja.length;
    fotos.delete(clave);
  }
  fotos.set(clave, dataUrl);
  fotosOcupan += dataUrl.length;
  for (const [k, v] of fotos) {
    if (fotosOcupan <= TOPE_FOTOS) break;
    if (k === clave || !v) continue;     // nunca la recién puesta; las vacías no ocupan
    fotos.delete(k);
    fotosOcupan -= v.length;
  }
}

export function fotoDe(clave) {
  const foto = fotos.get(clave);
  if (foto) {
    // Pasa a ser la más reciente.
    fotos.delete(clave);
    fotos.set(clave, foto);
  }
  return foto;
}

export async function cargarFoto(reto, clave) {
  if (!nube.codigo || !reto.completado || fotos.has(clave) || fotosEnDescarga.has(clave)) return;
  const falloEn = fotosFallidas.get(clave);
  if (falloEn && Date.now() - falloEn < REINTENTO_FOTO) return;
  fotosEnDescarga.add(clave);
  try {
    const snap = await getDoc(ref('fotos', reto.id));
    const datos = snap.data()?.datos;
    // '' solo si la nube dice que no está (o no tiene datos).
    ponerFoto(clave, datos instanceof Bytes ? `data:image/jpeg;base64,${datos.toBase64()}` : '');
    fotosFallidas.delete(clave);
  } catch {
    // Sin conexión u otro fallo: no se guarda nada, y se vuelve a probar pasado un rato.
    fotosFallidas.set(clave, Date.now());
    setTimeout(cambiado, REINTENTO_FOTO + 100);   // el repintado lo vuelve a pedir
  } finally {
    fotosEnDescarga.delete(clave);
    cambiado();
  }
}

/** Sube la foto y marca el reto como completado, todo en una sola operación. */
export function guardarFoto(bytes, reto, miId, dataUrl) {
  if (!nube.codigo) return;
  const ahora = new Date();
  // Así se ve al momento, sin tener que volver a descargarla.
  ponerFoto(claveFoto({ ...reto, fotoEn: ahora }), dataUrl);
  const lote = writeBatch(db);
  lote.set(ref('fotos', reto.id), { id: reto.id, escapadaId: reto.escapadaId, datos: Bytes.fromUint8Array(bytes) });
  lote.update(ref('retos', reto.id), { completado: true, completadoPorId: miId, fotoEn: ahora });
  if (!reto.completado) anotarNovedad('📸', `completó el reto «${reto.texto}»`, reto.escapadaId);
  lote.commit().catch((e) => fallo(e, 'subir la foto'));
}

/** Quita la foto y deja el reto pendiente otra vez. */
export function quitarFoto(reto) {
  if (!nube.codigo) return;
  const lote = writeBatch(db);
  lote.delete(ref('fotos', reto.id));
  lote.update(ref('retos', reto.id), { completado: false, completadoPorId: '', fotoEn: deleteField() });
  lote.commit().catch((e) => fallo(e, 'quitar la foto'));
}

// ----- Billetes de las reservas (misma idea que las fotos de los retos) -------------------
// El billete va en "billetes/{id}" y su imagen en "billetesDatos/{id}" (como en el iPhone).

const billetesDescargados = new Map();    // id -> dataUrl ('' si no hay imagen)
const billetesEnDescarga = new Set();

export const billetesDe = (reservaId) => grupo('billetes', 'reservaId', porCreado, reservaId);
export const imagenBillete = (id) => billetesDescargados.get(id);

export async function cargarBillete(billete) {
  if (!nube.codigo || billetesDescargados.has(billete.id) || billetesEnDescarga.has(billete.id)) return;
  billetesEnDescarga.add(billete.id);
  try {
    const snap = await getDoc(ref('billetesDatos', billete.id));
    const datos = snap.data()?.datos;
    billetesDescargados.set(billete.id, datos instanceof Bytes ? `data:image/jpeg;base64,${datos.toBase64()}` : '');
  } catch {
    billetesDescargados.set(billete.id, '');
  } finally {
    billetesEnDescarga.delete(billete.id);
    cambiado();
  }
}

export function guardarBillete(bytes, dataUrl, { reservaId, escapadaId, titulo, miId }) {
  if (!nube.codigo) return;
  const id = crypto.randomUUID ? crypto.randomUUID().toUpperCase() : String(Date.now());
  billetesDescargados.set(id, dataUrl);
  const lote = writeBatch(db);
  lote.set(ref('billetes', id), { id, escapadaId, reservaId, titulo, creadoPorId: miId, creadoEn: new Date() });
  lote.set(ref('billetesDatos', id), { id, escapadaId, datos: Bytes.fromUint8Array(bytes) });
  anotarNovedad('🎫', `añadió un billete: ${titulo}`, escapadaId);
  lote.commit().catch((e) => fallo(e, 'subir el billete'));
}

export function borrarBillete(billete) {
  if (!nube.codigo) return;
  billetesDescargados.delete(billete.id);
  const lote = writeBatch(db);
  lote.delete(ref('billetes', billete.id));
  lote.delete(ref('billetesDatos', billete.id));
  lote.commit().catch((e) => fallo(e, 'borrar el billete'));
}

/** Borra el reto y su foto. */
export function borrarReto(reto) {
  if (!nube.codigo) return;
  const lote = writeBatch(db);
  lote.delete(ref('retos', reto.id));
  lote.delete(ref('fotos', reto.id));
  lote.commit().catch((e) => fallo(e, 'borrar el reto'));
}
