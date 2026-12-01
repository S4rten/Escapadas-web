// ============================================================================
// ¿Y AHORA QUÉ? (4ª tanda; como YAhoraQue.swift del iPhone): sitios cerca de donde
// estáis que NO tenéis ni en la lista de ideas, ni en el plan de ningún día, ni en
// las entradas.
//  · Desde dónde: vuestra ubicación (o el alojamiento, o el centro).
//  · Qué: sitios de OpenStreetMap (restaurantes, cafés, museos, parques, bares…) y
//    lugares con artículo en Wikipedia (monumentos, plazas, iglesias…). Si quedan
//    regalos por comprar, también tiendas de recuerdos. (El iPhone usa Apple Maps.)
//  · Orden: según la hora, el tiempo (si llueve, nada de parques), si es de noche
//    y lo cerca que están. «Sorpréndeme» hace girar una ruleta con los mejores.
//  · Cada sitio se puede pasar al plan de hoy o guardar en las ideas.
// ============================================================================

import {
  actividadesDe, ideasDe, entradasDe, alojamientosDe, regalosDe, guardar, escapada as buscarEscapada
} from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, hora, combinando, enlaceSeguro } from '../util.js';
import { diaDelViaje, fechaParaDia, nuevaActividad, nuevaIdea, nombreEntrada, normalizarTexto } from '../modelos.js';
import {
  metrosEntre, textoDistancia, mismoSitio, urlIr, posicionActual, textoSinUbicacion, sitiosCerca, posicionOSM,
  direccionOSM, situarDireccion, wikipediaCerca
} from '../cerca.js';
import { cargarTiempo, prevision, lluvioso, salidaYPuesta, INTERIOR, EXTERIOR } from '../tiempo.js';
import { aviso } from '../ui.js';

const TIPOS = {
  comer: { nombre: 'Comer', emoji: '🍽️', ambiente: INTERIOR },
  cafe: { nombre: 'Café y dulce', emoji: '☕️', ambiente: INTERIOR },
  ver: { nombre: 'Ver', emoji: '🏛️', ambiente: '' },
  aireLibre: { nombre: 'Aire libre', emoji: '🌳', ambiente: EXTERIOR },
  tomarAlgo: { nombre: 'Tomar algo', emoji: '🍷', ambiente: INTERIOR },
  recuerdos: { nombre: 'Recuerdos', emoji: '🎁', ambiente: INTERIOR }
};

const CLAVE_RADIO = 'escapadas_yahoraque_radio';
const RADIOS = [[400, '🚶 5 min'], [1200, '🚶 15 min'], [2500, '🚶 30 min']];

const estado = {
  escapadaId: '', origen: 'aqui', radio: Number(localStorage.getItem(CLAVE_RADIO)) || 1200, filtro: '', intento: 0,
  clave: '', cargando: false, sitios: [], centro: null, explicacion: '', aviso: '', busqueda: 0,
  elegido: null, girando: false, descartados: new Set(), hecho: '', candidatos: []
};

const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));

// ----- Lo que ya tenéis apuntado ----------------------------------------------------------

function sitiosConocidos(e) {
  const punto = (lat, lon) => (lat != null && lon != null ? { lat, lon } : null);
  const lista = [];
  for (const a of actividadesDe(e.id)) lista.push({ nombre: a.nombreSitio, punto: punto(a.latitud, a.longitud) });
  for (const i of ideasDe(e.id)) lista.push({ nombre: String(i.texto || '').replace(/https?:\/\/\S+/g, ''), punto: punto(i.latitud, i.longitud) });
  for (const en of entradasDe(e.id)) lista.push({ nombre: nombreEntrada(en), punto: punto(en.latitud, en.longitud) });
  return lista;
}

const yaLoTeneis = (s, conocidos) => conocidos.some((k) => mismoSitio(k.nombre, s.nombre) || (k.punto && metrosEntre(k.punto, s) < 30));

/** Puntos para ordenar: lo que pega a esta hora y con este tiempo, y lo que está más cerca. */
function puntuar(s, ahora, llueve, deNoche, radio) {
  const h = ahora.getHours() + ahora.getMinutes() / 60;
  const entre = (a, b) => h >= a && h <= b;
  let p = 40 * (1 - Math.min(1, s.metros / Math.max(radio, 1)));
  switch (s.tipo) {
    case 'comer':
      if (entre(12.5, 15.5) || entre(19.5, 22.5)) p += 40;
      else if ((h >= 11.5 && h < 12.5) || (h >= 18.5 && h < 19.5)) p += 12;
      else p -= 15;
      break;
    case 'cafe':
      if (entre(7.5, 11.5) || entre(16, 19)) p += 32;
      else if (h < 21) p += 5;
      else p -= 25;
      break;
    case 'ver':
      p += entre(9.5, 18) ? 25 : -30;
      if (llueve) p += 15;
      break;
    case 'aireLibre':
      p += deNoche ? -40 : 18;
      if (llueve) p -= 50;
      break;
    case 'tomarAlgo':
      if (h >= 19 || h < 2) p += 35;
      else if (h >= 12.5) p += 5;
      else p -= 25;
      break;
    default:
      p += entre(10, 20.5) ? 30 : -30;
  }
  if (s.resumen) p += 8;
  return p + s.azar;
}

// ----- OpenStreetMap -----------------------------------------------------------------------

// Lo que se busca en OpenStreetMap (Nominatim entiende estos tipos en inglés). Un tipo
// cada vez (Nominatim pide como mucho una consulta por segundo).
const CONSULTAS_OSM = ['restaurant', 'cafe', 'museum', 'park', 'bar', 'bakery', 'viewpoint', 'theatre', 'pub', 'gallery'];

/** [tipo, emoji] de un sitio de OpenStreetMap según sus etiquetas. */
function clasificar(t) {
  const a = t.amenity; const s = t.shop; const tu = t.tourism; const l = t.leisure;
  if (s === 'gift' || s === 'souvenir') return ['recuerdos', '🎁'];
  if (a === 'marketplace') return ['comer', '🧺'];
  if (a === 'restaurant' || a === 'food_court') return ['comer', '🍽️'];
  if (a === 'cafe') return ['cafe', '☕️'];
  if (a === 'ice_cream') return ['cafe', '🍦'];
  if (s === 'bakery' || s === 'pastry') return ['cafe', '🥐'];
  if (s === 'confectionery') return ['cafe', '🍬'];
  if (tu === 'museum' || tu === 'gallery') return ['ver', '🖼️'];
  if (tu === 'aquarium') return ['ver', '🐠'];
  if (a === 'theatre') return ['ver', '🎭'];
  if (a === 'library') return ['ver', '📚'];
  if (a === 'arts_centre') return ['ver', '🎨'];
  if (tu === 'zoo') return ['aireLibre', '🦁'];
  if (tu === 'theme_park') return ['aireLibre', '🎢'];
  if (tu === 'viewpoint') return ['aireLibre', '🌄'];
  if (l === 'marina') return ['aireLibre', '⛵️'];
  if (t.natural === 'beach') return ['aireLibre', '🏖️'];
  if (l === 'park' || l === 'garden' || l === 'nature_reserve') return ['aireLibre', '🌳'];
  if (t.craft === 'winery') return ['tomarAlgo', '🍷'];
  if (t.craft === 'brewery' || a === 'pub' || a === 'biergarten') return ['tomarAlgo', '🍺'];
  if (a === 'nightclub') return ['tomarAlgo', '🪩'];
  if (a === 'bar') return ['tomarAlgo', '🍸'];
  return null;
}

/**
 * Sitios de OpenStreetMap alrededor del punto, tipo a tipo. Cada vez que llega uno se
 * llama a `alAvanzar(lista)` para enseñarlo ya. Devuelve la lista, o null si no contestó nada.
 */
async function sitiosOSM(c, radio, conRecuerdos, alAvanzar, sigue) {
  const consultas = conRecuerdos ? [...CONSULTAS_OSM.slice(0, 5), 'gift shop', ...CONSULTAS_OSM.slice(5)] : CONSULTAS_OSM;
  const lista = [];
  let contestadas = 0;
  for (const consulta of consultas) {
    if (!sigue()) return lista;
    const elementos = await sitiosCerca(c, radio, consulta);
    if (!elementos) continue;
    contestadas++;
    for (const el of elementos) {
      const t = el.tags || {};
      const tipo = clasificar(t);
      const p = posicionOSM(el);
      if (!tipo || !p || !t.name) continue;
      if (t.access === 'private' || t.access === 'no') continue;
      const id = `osm-${el.type}-${el.id}`;
      if (lista.some((x) => x.id === id)) continue;
      const metros = metrosEntre(c, p);
      if (metros > radio * 1.3) continue;
      lista.push({
        id, nombre: t.name, tipo: tipo[0], emoji: tipo[1], lat: p.lat, lon: p.lon,
        metros, direccion: direccionOSM(t), resumen: '', foto: '',
        enlace: enlaceSeguro(t.website || t['contact:website'] || ''), deWikipedia: false, azar: Math.random() * 8
      });
    }
    alAvanzar(lista);
  }
  return contestadas ? lista : null;
}

// ----- Wikipedia ----------------------------------------------------------------------------

const NO_VISITABLES = [
  'estacion', 'station', 'metro', 'apeadero', 'parada', 'linea ', 'autovia', 'autopista', 'carretera',
  'distrito', 'municipio', 'provincia', 'barrio', 'freguesia', 'hospital', 'colegio', 'instituto',
  'escuela', 'school', 'universidad', 'university', 'embajada', 'embassy', 'consulado', 'hotel',
  'edificio de oficinas', 'sede ', 'empresa', 'anexo', 'elecciones', 'batalla', 'historia de', 'lista de',
  // Artículos de historia con coordenadas en la ciudad, que no son sitios para ir.
  'imperio', 'empire', 'reino de', 'kingdom', 'dinastia', 'saqueo', 'incendio de', 'terremoto', 'entidad politica',
  'bombardeo', 'guerra mundial', 'asedio', 'atentado'
];

const EMOJIS_WIKI = [
  [['museo', 'museum', 'galeria', 'gallery'], '🖼️'],
  [['iglesia', 'catedral', 'basilica', 'capilla', 'ermita', 'monasterio', 'convento', 'church', 'cathedral', 'abbey'], '⛪️'],
  [['castillo', 'fortaleza', 'alcazar', 'palacio', 'castle', 'fortress', 'palace'], '🏰'],
  [['puente', 'bridge'], '🌉'],
  [['torre', 'tower'], '🗼'],
  [['teatro', 'opera', 'theatre', 'theater'], '🎭'],
  [['fuente', 'fountain'], '⛲️'],
  [['playa', 'beach'], '🏖️'],
  [['mirador', 'viewpoint'], '🌄'],
  [['parque', 'jardin', 'park', 'garden'], '🌳'],
  [['mercado', 'market'], '🧺'],
  [['estatua', 'monumento', 'statue', 'monument'], '🗿']
];

async function wikipediaIdioma(c, radio, idioma, e) {
  const paginas = await wikipediaCerca(c.lat, c.lon, { radio, limite: 30, idioma, foto: 240 });
  if (!paginas) return [];
  const ciudad = normalizarTexto(e.destino);
  const lista = [];
  for (const pagina of paginas) {
    const co = pagina.coordinates?.[0];
    if (!pagina.title || !co) continue;
    const descripcion = pagina.description || '';
    const texto = ` ${normalizarTexto(pagina.title)} ${normalizarTexto(descripcion)} `;
    if (normalizarTexto(pagina.title) === ciudad) continue;
    if (NO_VISITABLES.some((x) => texto.includes(x))) continue;
    const aireLibre = ['parque', 'jardin', 'playa', 'mirador', 'lago', 'bosque', ' park', 'garden', 'beach', 'viewpoint'];
    const tipo = aireLibre.some((x) => texto.includes(x)) ? 'aireLibre'
      : (texto.includes('mercado') || texto.includes('market')) ? 'comer' : 'ver';
    const emoji = (EMOJIS_WIKI.find(([palabras]) => palabras.some((x) => texto.includes(x))) || [null, TIPOS[tipo].emoji])[1];
    lista.push({
      id: `wiki-${idioma}-${pagina.pageid}`, nombre: pagina.title, tipo, emoji, lat: co.lat, lon: co.lon,
      metros: metrosEntre(c, { lat: co.lat, lon: co.lon }), direccion: '',
      resumen: (pagina.extract || '').trim() || descripcion, foto: pagina.thumbnail?.source || '',
      enlace: `https://${idioma}.m.wikipedia.org/?curid=${pagina.pageid}`, deWikipedia: true, azar: Math.random() * 8
    });
  }
  return lista;
}

async function sitiosWikipedia(c, radio, e) {
  const lista = await wikipediaIdioma(c, radio, 'es', e);
  if (lista.length < 4) {
    for (const s of await wikipediaIdioma(c, radio, 'en', e)) {
      if (!lista.some((x) => normalizarTexto(x.nombre) === normalizarTexto(s.nombre))) lista.push(s);
    }
  }
  return lista;
}

// ----- Búsqueda ----------------------------------------------------------------------------

const conRecuerdosDe = (e) => regalosDe(e.id).some((r) => !r.comprado);

async function buscar(e) {
  const esta = ++estado.busqueda;
  estado.cargando = true;
  estado.aviso = '';
  let punto = null;
  if (estado.origen === 'aqui') {
    const p = await posicionActual();
    if (p.lat != null) {
      punto = p;
      estado.explicacion = 'Cerca de donde estáis';
      if (e.latitud != null && e.longitud != null) {
        const lejos = metrosEntre(p, { lat: e.latitud, lon: e.longitud });
        if (lejos > 60000) estado.aviso = `Estáis a ${Math.round(lejos / 1000)} km de ${e.destino}: estas ideas son de donde estáis ahora. Para verlas allí, elegid «Centro».`;
      }
    } else {
      estado.aviso = `${textoSinUbicacion(p)} Se busca desde el centro.`;
    }
  } else if (estado.origen === 'alojamiento') {
    const ahora = new Date();
    const lista = alojamientosDe(e.id);
    const h = lista.find((x) => x.entrada <= ahora && x.salida >= ahora) || lista[0];
    const texto = h && ((h.direccion || '').trim() || ((h.nombre || '').trim() ? `${h.nombre.trim()}, ${e.destino}` : ''));
    const p = texto ? await situarDireccion(texto) : null;
    if (p) {
      punto = p;
      estado.explicacion = 'Cerca del alojamiento';
    } else {
      estado.aviso = 'No se ha podido situar el alojamiento (falta la dirección): se busca desde el centro.';
    }
  }
  if (esta !== estado.busqueda) return;
  if (!punto && e.latitud != null && e.longitud != null) {
    punto = { lat: e.latitud, lon: e.longitud };
    estado.explicacion = `Cerca del centro de ${e.destino}`;
  }
  if (!punto) {
    estado.sitios = [];
    estado.cargando = false;
    estado.aviso = 'No sé dónde buscar: el destino no está situado en el mapa y no se sabe dónde estáis.';
    repintar();
    return;
  }
  estado.centro = punto;
  repintar();

  // Lo de Wikipedia suele llegar antes: se enseña en cuanto llega y luego se suma lo de OpenStreetMap.
  let osm;
  let wiki;
  const juntar = () => {
    if (esta !== estado.busqueda) return;
    // Sin repetir: OpenStreetMap y Wikipedia suelen tener los mismos sitios famosos.
    // Se queda el de OpenStreetMap, con el resumen y la foto de Wikipedia.
    const unicos = [];
    for (const s of [...(osm || []), ...(wiki || [])].map((x) => ({ ...x }))) {
      const igual = unicos.find((u) => u.id === s.id || (metrosEntre(u, s) < 200
        && (mismoSitio(u.nombre, s.nombre) || normalizarTexto(u.nombre) === normalizarTexto(s.nombre))));
      if (igual) {
        igual.resumen ||= s.resumen;
        igual.foto ||= s.foto;
        igual.enlace ||= s.enlace;
        continue;
      }
      unicos.push(s);
    }
    estado.sitios = unicos;
    repintar();
  };
  await Promise.all([
    sitiosOSM(punto, estado.radio, conRecuerdosDe(e), (x) => { osm = x; juntar(); }, () => esta === estado.busqueda)
      .then((x) => { osm = x; juntar(); }),
    sitiosWikipedia(punto, estado.radio, e).then((x) => { wiki = x; juntar(); })
  ]);
  if (esta !== estado.busqueda) return;
  estado.cargando = false;
  if (osm === null) estado.aviso = `${estado.aviso ? `${estado.aviso} ` : ''}OpenStreetMap no ha contestado: salen solo los sitios de Wikipedia. Probad otra vez con ↻ en un rato.`;
  repintar();
}

// ----- Pantalla ----------------------------------------------------------------------------

function tarjeta(e, s) {
  const tipo = TIPOS[s.tipo];
  const hoy = diaDelViaje(e, new Date());
  const distancia = estado.centro ? textoDistancia(metrosEntre(estado.centro, s)) : '';
  return `
    <div class="tarjeta" id="yaq-elegido">
      <div style="display:flex;gap:12px;align-items:flex-start">
        ${s.foto && !estado.girando
          ? `<img src="${esc(s.foto)}" alt="" style="width:76px;height:76px;object-fit:cover;border-radius:12px;flex:none">`
          : `<div style="width:76px;height:76px;border-radius:12px;background:var(--acento-suave);display:grid;place-items:center;font-size:40px;flex:none">${esc(s.emoji)}</div>`}
        <div style="min-width:0">
          <div style="font-weight:700;font-size:19px">${esc(s.nombre)}</div>
          <div style="font-size:13px;font-weight:700;color:var(--acento)">${esc(tipo.emoji)} ${esc(tipo.nombre)}</div>
          <div class="nota" style="margin:2px 0 0">${esc(distancia)}</div>
        </div>
      </div>
      ${estado.girando ? '' : `
        ${s.resumen ? `<p class="nota" style="margin:10px 0 0">${esc(s.resumen)}</p>` : ''}
        ${s.direccion ? `<p class="nota" style="margin:6px 0 0">📍 ${esc(s.direccion)}</p>` : ''}
        <div class="acciones" style="margin-bottom:0">
          <a class="boton mini" href="${esc(urlIr(s.lat, s.lon))}" target="_blank" rel="noopener noreferrer">🚶 Vamos ↗</a>
          ${s.enlace ? `<a class="boton mini" href="${esc(s.enlace)}" target="_blank" rel="noopener noreferrer">${s.deWikipedia ? 'Wikipedia' : 'Web'} ↗</a>` : ''}
        </div>
        <div class="acciones" style="margin-bottom:0">
          ${hoy ? `<button class="mini principal" data-accion="yaqAlPlan" data-escapada="${esc(e.id)}">📅 Al plan de hoy</button>` : ''}
          <button class="mini" data-accion="yaqAIdeas" data-escapada="${esc(e.id)}">💡 A ideas</button>
          <button class="mini" data-accion="yaqOtra">🔄 Otra</button>
        </div>
        ${estado.hecho ? `<p style="margin:8px 0 0;color:var(--verde);font-weight:600;font-size:14px">${esc(estado.hecho)}</p>` : ''}`}
    </div>`;
}

export function pintar(e) {
  if (estado.escapadaId !== e.id) {
    Object.assign(estado, { escapadaId: e.id, origen: 'aqui', filtro: '', intento: 0, clave: '', sitios: [], centro: null, elegido: null, hecho: '' });
    estado.descartados = new Set();
  }
  if (e.latitud != null && e.longitud != null) cargarTiempo(e.latitud, e.longitud);
  const conRecuerdos = conRecuerdosDe(e);
  const clave = `${estado.origen}|${estado.radio}|${conRecuerdos}|${estado.intento}`;
  if (clave !== estado.clave) {
    estado.clave = clave;
    buscar(e);
  }

  const ahora = new Date();
  const llueve = lluvioso(prevision(e.latitud, e.longitud, ahora));
  let deNoche = false;
  if (estado.centro) {
    const sol = salidaYPuesta(ahora, estado.centro.lat, estado.centro.lon);
    deNoche = !!sol && (ahora < sol.salida || ahora > sol.puesta);
  }
  const conocidos = sitiosConocidos(e);
  const candidatos = estado.sitios
    .filter((s) => !estado.descartados.has(s.id) && (!estado.filtro || s.tipo === estado.filtro))
    .filter((s) => !yaLoTeneis(s, conocidos))
    .map((s) => ({ ...s, puntos: puntuar(s, ahora, llueve, deNoche, estado.radio) }))
    .sort((a, b) => b.puntos - a.puntos);
  estado.candidatos = candidatos;

  const contexto = [estado.explicacion || 'Buscando dónde estáis…', hora(ahora)];
  if (llueve) contexto.push('🌧️ hoy llueve');
  if (deNoche) contexto.push('🌙 ya es de noche');
  const hayAlojamiento = alojamientosDe(e.id).length > 0;
  const origenes = [['aqui', '📍 Aquí'], ...(hayAlojamiento ? [['alojamiento', '🏨 Hotel']] : []), ...(e.latitud != null ? [['centro', '🏙️ Centro']] : [])];
  const tipos = Object.entries(TIPOS).filter(([id]) => id !== 'recuerdos' || conRecuerdos);

  let html = `
    <div class="tarjeta">
      <div class="nota" style="margin:0 0 8px;font-weight:600">${esc(contexto.join(' · '))}
        <button class="enlace" data-accion="yaqOtraVez" style="float:right" ${estado.cargando ? 'disabled' : ''} title="Buscar otra vez">↻</button></div>
      ${estado.aviso ? `<p class="nota" style="margin:0 0 8px;color:var(--naranja)">${esc(estado.aviso)}</p>` : ''}
      <div class="segmentado">${origenes.map(([id, t]) =>
        `<button type="button" class="${estado.origen === id ? 'activa' : ''}" data-accion="yaqOrigen" data-valor="${id}">${t}</button>`).join('')}</div>
      <div class="segmentado">${RADIOS.map(([r, t]) =>
        `<button type="button" class="${estado.radio === r ? 'activa' : ''}" data-accion="yaqRadio" data-valor="${r}">${t}</button>`).join('')}</div>
      <div class="acciones" style="margin:0 0 12px">
        <button class="mini ${!estado.filtro ? 'principal' : ''}" data-accion="yaqFiltro" data-valor="">Todo</button>
        ${tipos.map(([id, t]) => `<button class="mini ${estado.filtro === id ? 'principal' : ''}" data-accion="yaqFiltro" data-valor="${id}">${t.emoji} ${t.nombre}</button>`).join('')}
      </div>
      <button class="principal ancho" data-accion="yaqSorprender" ${!candidatos.length || estado.girando ? 'disabled' : ''}>🎲 ${estado.girando ? 'Girando…' : 'Sorpréndeme'}</button>
    </div>`;

  if (estado.elegido) html += tarjeta(e, estado.elegido);

  html += `<h2>${candidatos.length ? `${candidatos.length} ${candidatos.length === 1 ? 'sitio nuevo' : 'sitios nuevos'} · lo que mejor pega ahora, arriba` : 'Sitios'}</h2><div class="lista">`;
  if (estado.cargando) {
    html += `<div class="fila vacia">⏳ ${estado.sitios.length ? 'Buscando más sitios…' : 'Buscando sitios cerca…'}</div>`;
  }
  if (!candidatos.length && !estado.cargando) {
    html += `<div class="fila vacia">${estado.sitios.length
      ? 'Todo lo de cerca ya lo tenéis en la lista o en el plan. Probad con más distancia.'
      : 'No se ha encontrado nada. Probad con más distancia o tocad ↻.'}</div>`;
  }
  html += candidatos.slice(0, 30).map((s) => `
    <div class="fila pulsable" data-accion="yaqElegir" data-id="${esc(s.id)}">
      <div class="icono">${esc(s.emoji)}</div>
      <div class="cuerpo" style="min-width:0">
        <div class="titulo">${esc(s.nombre)}${estado.elegido?.id === s.id ? ' ✓' : ''}</div>
        <div class="sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(textoDistancia(s.metros))}${s.resumen ? ` · ${esc(s.resumen)}` : ''}</div>
      </div>
      <button class="enlace" data-accion="yaqDescartar" data-id="${esc(s.id)}" title="No me interesa">✕</button>
    </div>`).join('');
  html += `</div>
    <p class="nota">Solo salen sitios que no tenéis ni en la lista de ideas, ni en el plan de ningún día, ni en las entradas.
      ✕ descarta uno. Datos de OpenStreetMap y Wikipedia.</p>`;
  return html;
}

// ----- Ruleta ------------------------------------------------------------------------------

/** Más puntos, más papeletas: los mejores salen más, pero no siempre. */
function sorteo(lista) {
  const minimo = Math.min(...lista.map((s) => s.puntos));
  const pesos = lista.map((s) => Math.max(1, s.puntos - minimo + 5));
  let tirada = Math.random() * pesos.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lista.length; i++) {
    if (tirada < pesos[i]) return lista[i];
    tirada -= pesos[i];
  }
  return lista[lista.length - 1];
}

function sorprender(candidatos) {
  const mejores = candidatos.slice(0, 12);
  if (!mejores.length || estado.girando) return;
  estado.girando = true;
  estado.hecho = '';
  let paso = 0;
  const girar = () => {
    if (paso < 14) {
      estado.elegido = mejores[Math.floor(Math.random() * mejores.length)];
      repintar();
      setTimeout(girar, 50 + paso * 18);
      paso++;
      return;
    }
    estado.elegido = sorteo(mejores);
    estado.girando = false;
    repintar();
    setTimeout(() => document.getElementById('yaq-elegido')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };
  girar();
}

const escapadaDe = (el) => buscarEscapada(el.dataset.escapada);

export const acciones = {
  yaqOrigen(el) { estado.origen = el.dataset.valor; repintar(); },
  yaqRadio(el) {
    estado.radio = Number(el.dataset.valor);
    try { localStorage.setItem(CLAVE_RADIO, String(estado.radio)); } catch { /* lleno */ }
    repintar();
  },
  yaqFiltro(el) { estado.filtro = estado.filtro === el.dataset.valor ? '' : el.dataset.valor; repintar(); },
  yaqOtraVez() { estado.intento++; repintar(); },
  yaqSorprender() { sorprender(estado.candidatos); },
  yaqElegir(el) {
    estado.elegido = estado.sitios.find((s) => s.id === el.dataset.id) || null;
    estado.hecho = '';
    repintar();
    setTimeout(() => document.getElementById('yaq-elegido')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  },
  yaqDescartar(el) {
    estado.descartados.add(el.dataset.id);
    if (estado.elegido?.id === el.dataset.id) estado.elegido = null;
    repintar();
  },
  yaqOtra() {
    if (estado.elegido) estado.descartados.add(estado.elegido.id);
    sorprender(estado.candidatos.filter((s) => s.id !== estado.elegido?.id));
  },
  yaqAlPlan(el) {
    const s = estado.elegido;
    const e = escapadaDe(el);
    const dia = e && diaDelViaje(e, new Date());
    if (!s || !dia) return;
    // A la hora de ahora (redondeada a los 5 minutos) y ya situado en el mapa.
    const ahora = new Date();
    const redondeo = (5 - (ahora.getMinutes() % 5)) % 5;
    const a = nuevaActividad(e.id, dia, s.nombre);
    a.urlSitio = s.enlace || '';
    a.hora = combinando(fechaParaDia(e, dia), new Date(ahora.getTime() + redondeo * 60000));
    a.latitud = s.lat;
    a.longitud = s.lon;
    a.ubicacionBuscada = true;
    a.direccion = s.direccion || '';
    a.ambiente = TIPOS[s.tipo].ambiente;
    guardar('actividades', a);
    estado.hecho = `✓ En el plan de hoy a las ${hora(a.hora)}`;
    aviso('📅 Al plan de hoy');
  },
  yaqAIdeas(el) {
    const s = estado.elegido;
    const e = escapadaDe(el);
    if (!s || !e) return;
    const idea = nuevaIdea(e.id, `📍 ${s.nombre}`, sesion.miId);
    idea.enlace = s.enlace || '';
    idea.fuente = s.deWikipedia ? 'Wikipedia' : '';
    idea.latitud = s.lat;
    idea.longitud = s.lon;
    idea.direccion = s.direccion || '';
    guardar('ideas', idea);
    estado.hecho = '✓ Guardado en las ideas (pestaña Lista)';
    aviso('💡 Guardado en las ideas');
  }
};
