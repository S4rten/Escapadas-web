// ============================================================================
// «NECESITO…» (4ª tanda; como Necesito.swift del iPhone): lo más cercano de lo que
// hace falta en ese momento: un baño, una farmacia, un cajero, un supermercado o
// una consigna para dejar las maletas.
//  · Desde donde estáis (o, sin ubicación, desde el centro del destino).
//  · Los sitios salen de OpenStreetMap (el iPhone usa además Apple Maps). Como a
//    OpenStreetMap le pueden faltar sitios, siempre hay un botón para buscar lo
//    mismo en Google Maps alrededor del mismo punto.
// ============================================================================

import { esc } from '../util.js';
import {
  metrosEntre, textoDistancia, urlIr, posicionActual, textoSinUbicacion, sitiosCerca, posicionOSM, direccionOSM
} from '../cerca.js';
import { normalizarTexto } from '../modelos.js';
import { lugarRegalos } from '../regalosTipicos.js';

export const COSAS = {
  bano: {
    nombre: 'Baño', corto: 'Baño', emoji: '🚻', radio: 900, google: 'baños públicos',
    consultas: ['toilets'], porDefecto: 'Baño público', plural: 'baños públicos',
    ayuda: 'Baños públicos de OpenStreetMap. Si no hay ninguno cerca, un café, un museo o un centro comercial suelen ser lo más rápido.'
  },
  farmacia: {
    nombre: 'Farmacia', corto: 'Farmacia', emoji: '💊', radio: 1500, google: 'farmacia',
    consultas: ['pharmacy'], porDefecto: 'Farmacia', plural: 'farmacias',
    ayuda: 'Las farmacias de guardia no salen aquí: si es de noche, mirad el cartel de la farmacia más cercana.'
  },
  cajero: {
    nombre: 'Cajero', corto: 'Cajero', emoji: '🏧', radio: 1000, google: 'cajero automático',
    consultas: ['atm', 'bank'], porDefecto: 'Cajero', plural: 'cajeros',
    ayuda: 'Mejor los de bancos: los cajeros sueltos de la calle suelen cobrar más comisión. Si os ofrecen cobraros en euros, decid que no (pagad en la moneda local).'
  },
  supermercado: {
    nombre: 'Supermercado', corto: 'Súper', emoji: '🛒', radio: 1200, google: 'supermercado',
    consultas: ['supermarket', 'convenience store'], porDefecto: 'Supermercado', plural: 'supermercados',
    ayuda: 'Supermercados y tiendas de alimentación cerca.'
  },
  consigna: {
    nombre: 'Consigna', corto: 'Consigna', emoji: '🧳', radio: 3000, google: 'consigna de equipaje',
    consultas: ['luggage locker', 'luggage storage', 'consigna'], porDefecto: 'Consigna', plural: 'consignas',
    ayuda: 'Para dejar las maletas entre el check-out y el vuelo o el tren. Muchas solo se reservan por internet y casi no salen en OpenStreetMap: mirad también en Google Maps.'
  }
};

const estado = { clave: '', cosa: 'bano', buscando: false, sitios: [], centro: null, aviso: '', intento: 0, busqueda: 0 };
const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));

function nombreDe(t, cosa) {
  if (cosa === 'cajero') return t.name || t.operator || t.brand || COSAS.cajero.porDefecto;
  return t.name || t.brand || COSAS[cosa].porDefecto;
}

async function buscar(e, cosa) {
  const esta = ++estado.busqueda;
  const c = COSAS[cosa];
  Object.assign(estado, { buscando: true, aviso: '', sitios: [] });

  let centro = null;
  const p = await posicionActual();
  if (p.lat != null) {
    centro = p;
  } else if (e.latitud != null && e.longitud != null) {
    centro = { lat: e.latitud, lon: e.longitud };
    estado.aviso = `${textoSinUbicacion(p)} Se busca desde el centro de ${lugarRegalos(e)}.`;
  }
  if (esta !== estado.busqueda) return;
  if (!centro) {
    Object.assign(estado, { buscando: false, centro: null, aviso: 'No sé dónde buscar: no se sabe dónde estáis y el destino no está situado en el mapa.' });
    repintar();
    return;
  }
  estado.centro = centro;
  repintar();

  // Primero muy cerca (un tercio de la distancia) y, si salen pocos, hasta la distancia entera:
  // Nominatim da como mucho 40 por consulta, y en el centro de una ciudad grande hay más.
  let elementos = null;
  for (const radio of [c.radio / 3, c.radio]) {
    for (const consulta of c.consultas) {
      const r = await sitiosCerca(centro, radio, consulta);
      if (esta !== estado.busqueda) return;
      if (r) elementos = [...(elementos || []), ...r];
    }
    if (elementos && elementos.length >= 8) break;
  }

  const lista = [];
  for (const el of elementos || []) {
    const t = el.tags || {};
    if (t.access === 'private' || t.access === 'no') continue;
    const pos = posicionOSM(el);
    if (!pos || lista.some((x) => x.id === `osm-${el.type}-${el.id}`)) continue;
    const detalles = [];
    if (t.fee === 'no') detalles.push('gratis');
    else if (t.fee === 'yes') detalles.push('de pago');
    if (t.access === 'customers') detalles.push('solo clientes');
    if (t.opening_hours === '24/7') detalles.push('abierto 24 h');
    if (t.wheelchair === 'yes') detalles.push('♿️');
    lista.push({
      id: `osm-${el.type}-${el.id}`, nombre: nombreDe(t, cosa), lat: pos.lat, lon: pos.lon,
      metros: metrosEntre(centro, pos), direccion: direccionOSM(t),
      telefono: String(t.phone || t['contact:phone'] || '').replace(/[^\d+]/g, ''), detalle: detalles.join(' · ')
    });
  }
  // Sin repetir (un banco y su cajero, por ejemplo) y por cercanía.
  const unicos = [];
  for (const s of lista.sort((a, b) => a.metros - b.metros)) {
    if (!unicos.some((u) => metrosEntre(u, s) < 40 && normalizarTexto(u.nombre) === normalizarTexto(s.nombre))) unicos.push(s);
  }
  estado.sitios = unicos.slice(0, 15);
  estado.buscando = false;
  if (elementos === null) {
    estado.aviso = `${estado.aviso ? `${estado.aviso} ` : ''}OpenStreetMap no ha contestado (¿sin conexión?). Probad otra vez con ↻ o buscad en Google Maps.`;
  } else if (!estado.sitios.length) {
    estado.aviso = `${estado.aviso ? `${estado.aviso} ` : ''}No he encontrado ${c.plural} cerca en OpenStreetMap.`;
  }
  repintar();
}

export function pintar(e, cosaPedida) {
  const cosa = COSAS[cosaPedida] ? cosaPedida : 'bano';
  const c = COSAS[cosa];
  const clave = `${e.id}|${cosa}|${estado.intento}`;
  if (clave !== estado.clave) {
    estado.clave = clave;
    estado.cosa = cosa;
    buscar(e, cosa);
  }
  const centro = estado.centro || (e.latitud != null ? { lat: e.latitud, lon: e.longitud } : null);
  const google = centro
    ? `https://www.google.com/maps/search/${encodeURIComponent(c.google)}/@${centro.lat.toFixed(5)},${centro.lon.toFixed(5)},16z`
    : `https://www.google.com/maps/search/${encodeURIComponent(c.google)}`;

  return `
    <div class="segmentado">${Object.entries(COSAS).map(([id, x]) =>
      `<button type="button" class="${id === cosa ? 'activa' : ''}" data-accion="necesitoCosa" data-escapada="${esc(e.id)}" data-valor="${id}" title="${esc(x.nombre)}">${x.emoji}<span class="texto-boton"> ${esc(x.corto)}</span></button>`).join('')}</div>
    <p class="nota" style="margin-top:0">${esc(c.ayuda)}</p>
    ${estado.aviso ? `<p class="nota" style="color:var(--naranja)">${esc(estado.aviso)}</p>` : ''}
    <h2>${c.emoji} ${esc(c.nombre)} · lo más cerca
      <button class="enlace" data-accion="necesitoOtraVez" style="float:right" ${estado.buscando ? 'disabled' : ''} title="Buscar otra vez">↻</button></h2>
    <div class="lista">
      ${estado.buscando ? '<div class="fila vacia">⏳ Buscando cerca…</div>' : ''}
      ${estado.sitios.map((s) => `
        <div class="fila" style="align-items:flex-start">
          <div class="cuerpo">
            <div class="titulo" style="font-weight:600">${esc(s.nombre)}</div>
            <div class="sub">${esc(textoDistancia(s.metros))}${s.detalle ? ` · ${esc(s.detalle)}` : ''}</div>
            ${s.direccion ? `<div class="sub">${esc(s.direccion)}</div>` : ''}
            <div class="acciones" style="margin:6px 0 0">
              <a class="boton mini" href="${esc(urlIr(s.lat, s.lon))}" target="_blank" rel="noopener noreferrer">🚶 Ir ↗</a>
              ${s.telefono.length >= 6 ? `<a class="boton mini" href="tel:${esc(s.telefono)}">📞 Llamar</a>` : ''}
            </div>
          </div>
        </div>`).join('')}
      <div class="fila"><a href="${esc(google)}" target="_blank" rel="noopener noreferrer">🔎 Buscar «${esc(c.google)}» en Google Maps ↗</a></div>
    </div>
    <p class="nota">Desde donde estáis (el navegador pide permiso la primera vez). Datos de OpenStreetMap.</p>`;
}

export const acciones = {
  necesitoCosa(el) {
    location.replace(`#/e/${encodeURIComponent(el.dataset.escapada)}/necesito/${el.dataset.valor}`);
  },
  necesitoOtraVez() {
    estado.intento++;
    repintar();
  }
};
