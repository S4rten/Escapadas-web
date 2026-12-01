// ============================================================================
// ZONAS PROHIBIDAS PARA EL COCHE (4ª tanda; como ZonasTrafico.swift del iPhone).
// En la revisión del viaje, si vais en coche:
//  · ZTL de Italia (y de otros sitios): cascos históricos donde las cámaras multan
//    solas al entrar sin permiso, también a los coches de alquiler.
//  · Zonas de bajas emisiones: ZBE de España (según la etiqueta de la DGT, en
//    Ajustes › Vuestro coche), Crit'Air de Francia, pegatina verde de Alemania…
//  · Viñetas y peajes electrónicos del país (Suiza, Austria, Portugal…).
// Las zonas salen de OpenStreetMap (Overpass): se mira si el alojamiento, la oficina
// del coche o el centro del destino caen dentro de una zona marcada como
// «low_emission_zone» o «limited_traffic_zone». Se guarda en el navegador 30 días.
// «Vais en coche» = hay un coche de alquiler o no hay ni vuelos ni trenes.
// ============================================================================

import { alojamientosDe, cochesDe, vuelosDe, trenesDe } from './nube.js';
import { normalizarTexto, yaVivida } from './modelos.js';
import { overpass, situarDireccion, direccionConocida } from './cerca.js';
import { lugarRegalos } from './regalosTipicos.js';
import { nombrePais } from './vistas/estadisticas.js';

const CLAVE_CACHE = 'escapadas_zonas_trafico_v1';
const TREINTA_DIAS = 30 * 24 * 3600000;

let porPunto = {};           // "lat,lon" (4 decimales) -> { zonas: [...], fecha }
try {
  const guardado = JSON.parse(localStorage.getItem(CLAVE_CACHE) || '{}') || {};
  for (const [clave, g] of Object.entries(guardado)) {
    if (g && Date.now() - g.fecha < TREINTA_DIAS) porPunto[clave] = g;
  }
} catch { porPunto = {}; }

export const estadoZonas = { consultando: false };

const clavePunto = (lat, lon) => `${lat.toFixed(4)},${lon.toFixed(4)}`;
const zonasEn = (lat, lon) => porPunto[clavePunto(lat, lon)]?.zonas;

// ----- Etiqueta de la DGT del coche propio (Ajustes › Vuestro coche) --------------------------

export const CLAVE_ETIQUETA = 'escapadas_etiqueta_coche';
export const ETIQUETAS_DGT = [
  ['desconocida', 'No lo sé'],
  ['sinEtiqueta', 'Sin etiqueta'],
  ['b', 'B (amarilla)'],
  ['c', 'C (verde)'],
  ['eco', 'ECO'],
  ['cero', '0 (azul)']
];
export const etiquetaActual = () => localStorage.getItem(CLAVE_ETIQUETA) || 'desconocida';

// ----- Vais en coche ----------------------------------------------------------------------------

export function vaisEnCoche(e) {
  return cochesDe(e.id).length > 0
    || (!e.tieneVuelos && !e.tieneTrenes && !vuelosDe(e.id).length && !trenesDe(e.id).length);
}

/** El texto con el que se sitúa el alojamiento: su dirección, o su nombre y el destino. */
const textoAlojamiento = (h, e) => ((h.direccion || '').trim() || ((h.nombre || '').trim() ? `${h.nombre.trim()}, ${e.destino}` : ''));

// ----- Consulta ---------------------------------------------------------------------------------

/** Las zonas de OpenStreetMap que contienen el punto. null = no se pudo preguntar. */
async function consultar(lat, lon) {
  const consulta = `[out:json][timeout:25];is_in(${lat.toFixed(6)},${lon.toFixed(6)})->.a;area.a["boundary"~"^(low_emission_zone|limited_traffic_zone)$"];out tags;`;
  const elementos = await overpass(consulta);
  if (!elementos) return null;
  const zonas = [];
  for (const el of elementos) {
    const t = el.tags || {};
    const tipo = t.boundary || '';
    const nombre = t['name:es'] || t.name || t.short_name || t.alt_name || '';
    const zona = {
      nombre: nombre || (tipo === 'limited_traffic_zone' ? 'zona de tráfico limitado' : 'zona de bajas emisiones'),
      esZTL: tipo === 'limited_traffic_zone',
      especialProteccion: normalizarTexto(nombre).includes('especial proteccion')
    };
    if (!zonas.some((z) => z.nombre === zona.nombre && z.esZTL === zona.esZTL)) zonas.push(zona);
  }
  return zonas;
}

// Lo que falló (sin conexión, servidor ocupado…) no se vuelve a preguntar hasta 10 minutos después.
const fallidoEn = {};
const recienFallado = (clave) => fallidoEn[clave] && Date.now() - fallidoEn[clave] < 600000;

/** Mira el centro, los alojamientos y las oficinas del coche (solo si vais en coche y no se sabe ya). */
export async function cargarZonas(e) {
  if (!vaisEnCoche(e) || yaVivida(e) || estadoZonas.consultando) return;
  const puntos = [];
  if (e.latitud != null && e.longitud != null) puntos.push({ lat: e.latitud, lon: e.longitud });
  const sinSituar = alojamientosDe(e.id).map((h) => textoAlojamiento(h, e))
    .filter((t) => t && direccionConocida(t) === undefined && !recienFallado(`dir:${t}`));
  for (const c of cochesDe(e.id)) {
    if (c.latRecogida != null && c.lonRecogida != null) puntos.push({ lat: c.latRecogida, lon: c.lonRecogida });
    if (!c.mismoSitio && c.latDevolucion != null && c.lonDevolucion != null) puntos.push({ lat: c.latDevolucion, lon: c.lonDevolucion });
  }
  for (const h of alojamientosDe(e.id)) {
    const p = direccionConocida(textoAlojamiento(h, e));
    if (p) puntos.push(p);
  }
  const porConsultar = puntos.filter((p) => !porPunto[clavePunto(p.lat, p.lon)] && !recienFallado(clavePunto(p.lat, p.lon)));
  if (!porConsultar.length && !sinSituar.length) return;

  estadoZonas.consultando = true;
  setTimeout(() => window.dispatchEvent(new Event('escapadas:repintar')), 0);
  try {
    for (const texto of sinSituar) {
      const p = await situarDireccion(texto);
      if (p) porConsultar.push(p);
      else if (direccionConocida(texto) === undefined) fallidoEn[`dir:${texto}`] = Date.now();
    }
    for (const p of porConsultar) {
      const clave = clavePunto(p.lat, p.lon);
      if (porPunto[clave]) continue;
      const zonas = await consultar(p.lat, p.lon);
      if (!zonas) {
        fallidoEn[clave] = Date.now();
        continue;
      }
      porPunto[clave] = { zonas, fecha: Date.now() };
      try { localStorage.setItem(CLAVE_CACHE, JSON.stringify(porPunto)); } catch { /* lleno */ }
    }
  } finally {
    estadoZonas.consultando = false;
    setTimeout(() => window.dispatchEvent(new Event('escapadas:repintar')), 0);
  }
}

// ----- Consejos por país ------------------------------------------------------------------------

function consejoZTL(pais) {
  if (pais === 'IT') {
    return 'En Italia las cámaras de las ZTL multan solas al entrar sin permiso, también a los coches de alquiler (que además cobran una comisión por pasaros la multa). Si el alojamiento está dentro, pedidle que comunique vuestra matrícula antes de llegar, o dejad el coche en un parking de fuera.';
  }
  return 'Solo pueden entrar residentes y vehículos autorizados: entrar sin permiso suele acabar en multa. Preguntad al alojamiento cómo llegar o dejad el coche fuera.';
}

function consejoBajasEmisiones(pais, especialProteccion) {
  switch (pais) {
    case 'ES': {
      if (especialProteccion) {
        return 'Es de especial protección: con etiqueta C o B solo se puede entrar para ir a un parking público o al alojamiento (si os registra). Con ECO o 0, sí.';
      }
      const etiqueta = etiquetaActual();
      if (etiqueta === 'sinEtiqueta') return 'Vuestro coche no tiene etiqueta de la DGT: en la mayoría de las ZBE no puede entrar y os pueden multar. Mirad las normas del ayuntamiento o dejadlo en un parking de fuera.';
      if (etiqueta === 'b') return 'Con etiqueta B (amarilla), cada vez más ZBE no dejan entrar o solo en algunos horarios. Mirad las normas del ayuntamiento antes de ir.';
      if (etiqueta === 'c') return 'Con etiqueta C (verde) podéis entrar en casi todas las ZBE, salvo en las de especial protección.';
      if (etiqueta === 'eco' || etiqueta === 'cero') return `Con etiqueta ${etiqueta === 'eco' ? 'ECO' : '0'} podéis entrar sin problema.`;
      return 'Depende de la etiqueta de la DGT de vuestro coche: sin etiqueta, en la mayoría no se puede entrar. Ponedla en Ajustes › Vuestro coche y la revisión os dirá más.';
    }
    case 'FR': return "Hace falta la pegatina Crit'Air en el parabrisas, también con coches extranjeros. Solo se pide en la web oficial (certificat-air.gouv.fr) y llega por correo: pedidla con tiempo.";
    case 'DE': return 'Hace falta la pegatina verde (Umweltplakette), también con coches extranjeros. Se consigue en estaciones de ITV como TÜV o DEKRA, o por internet antes de ir.';
    case 'BE': return 'Los coches con matrícula extranjera tienen que registrarse antes (gratis) en la web de la zona; si no, hay multa.';
    case 'NL': return 'Los diésel más antiguos no pueden entrar (depende de la norma Euro del coche). Mirad la web de la ciudad.';
    case 'GB': return 'Si el coche no cumple las normas de emisiones, hay que pagar un cargo diario. Con un coche extranjero, conviene registrarlo antes en la web oficial.';
    case 'IT': return 'Zona con limitaciones o de pago para entrar en coche (como el Area C de Milán). Mirad las normas de la ciudad antes de entrar.';
    default: return 'Los coches que más contaminan no pueden entrar o tienen que pagar. Mirad las normas de la ciudad antes de ir.';
  }
}

/** Viñetas, peajes y normas del país para ir en coche (null = nada especial). */
function conducirEn(pais) {
  switch (pais) {
    case 'CH': return 'Para las autopistas hace falta la viñeta (40 CHF, vale todo el año), en pegatina o digital (e-vignette, en la web oficial).';
    case 'AT': return 'Para las autopistas hace falta la viñeta (Vignette). La digital, comprada por internet, empieza a valer 18 días después; la de pegatina, en gasolineras cerca de la frontera, vale al momento.';
    case 'SI': return 'Para las autopistas hace falta la e-viñeta (e-vinjeta), en la web oficial de DARS.';
    case 'CZ': return 'Para las autopistas hace falta la e-viñeta (dálniční známka), en la web oficial edalnice.cz.';
    case 'SK': return 'Para las autopistas hace falta la e-viñeta, en la web oficial eznamka.sk.';
    case 'HU': return 'Para las autopistas hace falta la e-viñeta (e-matrica).';
    case 'RO': return 'Para las carreteras nacionales hace falta la rovinieta (viñeta electrónica).';
    case 'BG': return 'Para las carreteras hace falta la e-viñeta (en la web oficial de BG TOLL).';
    case 'PT': return 'Muchas autopistas solo tienen peaje electrónico: con coche de alquiler, pedid el dispositivo de peaje (Via Verde); con el vuestro, registrad la matrícula al entrar en el país (EasyToll) o comprad un TollCard.';
    case 'IT': return 'Casi todos los cascos históricos son ZTL: las cámaras multan solas al entrar sin permiso. No entréis con el coche en el centro si el alojamiento no os ha registrado.';
    case 'FR': return "Las autopistas tienen peaje (se paga con tarjeta) y en algunas ciudades hace falta la pegatina Crit'Air.";
    case 'DE': return 'Las autopistas son gratis, pero para entrar en el centro de muchas ciudades hace falta la pegatina verde (Umweltplakette).';
    default: return null;
  }
}

// ----- Puntos de la revisión del viaje ----------------------------------------------------------

/** Se suman a los de la revisión del viaje: { puntos, correctos }. */
export function revisarZonasTrafico(e) {
  const r = { puntos: [], correctos: [] };
  if (!vaisEnCoche(e) || yaVivida(e)) return r;
  const pais = (e.paisCodigo || '').toUpperCase();
  const yaDichas = new Set();

  // Alojamientos dentro de una zona.
  for (const h of alojamientosDe(e.id)) {
    const p = direccionConocida(textoAlojamiento(h, e));
    const zonas = p && zonasEn(p.lat, p.lon);
    if (!zonas) continue;
    const nombreAloj = (h.nombre || '').trim() || 'El alojamiento';
    for (const z of zonas) {
      yaDichas.add(z.nombre);
      if (z.esZTL) {
        r.puntos.push({
          id: `ztl-${h.id}-${normalizarTexto(z.nombre)}`, nivel: 0, icono: '🚫',
          titulo: `${nombreAloj} está dentro de una ZTL`,
          detalle: `«${z.nombre}». ${consejoZTL(pais)}`,
          accion: { titulo: 'Ver el alojamiento', accion: 'editarAlojamiento', id: h.id }
        });
      } else {
        r.puntos.push({
          id: `zbe-${h.id}-${normalizarTexto(z.nombre)}`, nivel: 1, icono: '🌿',
          titulo: `${nombreAloj} está en una zona de bajas emisiones`,
          detalle: `«${z.nombre}». ${consejoBajasEmisiones(pais, z.especialProteccion)}`
        });
      }
    }
  }

  // Oficinas del coche de alquiler dentro de una ZTL.
  for (const c of cochesDe(e.id)) {
    if (c.latRecogida == null || c.lonRecogida == null) continue;
    for (const z of (zonasEn(c.latRecogida, c.lonRecogida) || []).filter((x) => x.esZTL)) {
      yaDichas.add(z.nombre);
      r.puntos.push({
        id: `ztl-coche-${c.id}`, nivel: 1, icono: '🚫',
        titulo: 'La oficina del coche está dentro de una ZTL',
        detalle: `«${z.nombre}». Preguntad a la empresa por dónde salir sin entrar en la zona restringida.`
      });
    }
  }

  // El centro del destino (lo que no se haya dicho ya).
  if (e.latitud != null && e.longitud != null) {
    const zonas = zonasEn(e.latitud, e.longitud);
    if (zonas) {
      const nuevas = zonas.filter((z) => !yaDichas.has(z.nombre));
      if (nuevas.length) {
        const hayZTL = nuevas.some((z) => z.esZTL);
        const nombres = nuevas.map((z) => `«${z.nombre}»`).join(', ');
        const consejo = hayZTL ? consejoZTL(pais) : consejoBajasEmisiones(pais, nuevas.some((z) => z.especialProteccion));
        r.puntos.push({
          id: `zonas-centro-${e.id}`, nivel: 2, icono: hayZTL ? '🚫' : '🌿',
          titulo: hayZTL ? `El centro de ${lugarRegalos(e)} tiene zona de tráfico limitado` : `${lugarRegalos(e)} tiene zona de bajas emisiones`,
          detalle: `${nombres}. ${consejo}`
        });
      } else if (!zonas.length && !yaDichas.size && !estadoZonas.consultando) {
        r.correctos.push('Sin zonas restringidas para el coche en el centro (según OpenStreetMap)');
      }
    }
  }

  // Viñetas, peajes y normas del país.
  const texto = conducirEn(pais);
  if (texto) {
    r.puntos.push({ id: `conducir-${pais}`, nivel: 2, icono: '🛣️', titulo: `Conducir en ${nombrePais(pais)}`, detalle: texto });
  }
  return r;
}
