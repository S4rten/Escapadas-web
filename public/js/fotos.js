// ============================================================================
// FOTOS DE LOS DESTINOS (rediseño «revista»).
// La foto representativa del destino en Wikidata (la de las fichas de Wikipedia).
// Si no hay, o es un mapa, una bandera, un escudo o un collage, se prueba la foto
// principal del artículo de Wikipedia y, al final, el banner de Wikivoyage.
// Gratis y sin clave; solo se envía el nombre del destino. Se guarda en el navegador
// 30 días (si no se encontró nada, se vuelve a probar a la semana).
// Las fotos se sirven desde Wikimedia Commons (licencias libres, con su crédito).
// ============================================================================

import { nombrePais } from './vistas/estadisticas.js';

const CLAVE = 'escapadas_fotos_v1';
const DIA = 24 * 3600000;

let fotos = {};               // clave -> { archivo: 'X.jpg' | '', fecha }
try { fotos = JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch { fotos = {}; }

const pendientes = new Map();   // clave -> { titulo, pais }
const enCurso = new Set();
const fallidoEn = {};
let temporizador = null;

// Mapas, banderas, escudos, collages, fotos de satélite…: no sirven de portada.
const MALAS = /\.svg$|\.gif$|\.tiff?$|flag|bandera|escudo|coat[ _]of[ _]arms|wappen|blason|(^|[\s_.(-])(map|mapa|plano|karte)([\s_.)-]|$)|locator|location|localizaci|collage|montage|montaje|mosaic|satellite|sat[eé]lite|esa\d|nasa|logo|emblem|sello|seal[ _.]/i;

/** "Roma, Italia" -> "Roma" (lo que va antes de la coma). */
const tituloDe = (destino) => String(destino || '').split(',')[0].trim();
const claveDe = (destino, pais) => `${tituloDe(destino).toLowerCase()}|${(pais || '').toUpperCase()}`;

/** URL de la foto a un ancho (tamaños estándar de Wikimedia: 500, 960, 1280, 1920). */
export const urlFoto = (archivo, ancho) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(archivo)}?width=${ancho}`;

/** Página de la foto en Wikimedia Commons (autor y licencia). */
export const paginaFoto = (archivo) =>
  `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(archivo.replace(/ /g, '_'))}`;

/**
 * El archivo de la foto del destino ('Colosseo 2020.jpg'), '' si no hay ninguna buena,
 * o null si todavía no se sabe (se pide y la pantalla se repinta al llegar).
 */
export function fotoDeDestino(destino, pais = '') {
  const titulo = tituloDe(destino);
  if (!titulo) return '';
  const clave = claveDe(destino, pais);
  const guardada = fotos[clave];
  if (guardada) {
    const caduca = guardada.archivo ? 30 * DIA : 7 * DIA;
    if (Date.now() - guardada.fecha < caduca) return guardada.archivo;
  }
  if (!enCurso.has(clave) && !(fallidoEn[clave] && Date.now() - fallidoEn[clave] < 10 * 60000)) {
    pendientes.set(clave, { titulo, pais: (pais || '').toUpperCase() });
    if (!temporizador) temporizador = setTimeout(buscarPendientes, 0);
  }
  return guardada ? guardada.archivo : null;
}

/** Foto de una escapada (nunca de una sorpresa: eso lo comprueba quien la pinta). */
export const fotoDe = (e) => fotoDeDestino(e.destino, e.paisCodigo);

// ----- Búsqueda ---------------------------------------------------------------------------

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

/** Valores de una propiedad de Wikidata (P18 = imagen, P948 = banner de Wikivoyage). */
async function propiedad(entidad, prop) {
  const p = new URLSearchParams({ action: 'wbgetclaims', format: 'json', origin: '*', entity: entidad, property: prop });
  const j = await json(`https://www.wikidata.org/w/api.php?${p}`);
  const lista = (j.claims?.[prop] || []).filter((c) => c.rank !== 'deprecated');
  lista.sort((a, b) => (b.rank === 'preferred') - (a.rank === 'preferred'));
  return lista.map((c) => c.mainsnak?.datavalue?.value).filter((v) => typeof v === 'string');
}

async function buscarPendientes() {
  temporizador = null;
  const lote = [...pendientes.entries()].slice(0, 20);
  for (const [clave] of lote) {
    pendientes.delete(clave);
    enCurso.add(clave);
  }
  if (pendientes.size) temporizador = setTimeout(buscarPendientes, 0);
  if (!lote.length) return;

  let paginas = {};
  let finalDe = (t) => t;
  try {
    // 1) Los artículos de Wikipedia (también «Mérida (España)», por si el nombre solo es ambiguo).
    const titulos = new Set();
    for (const [, x] of lote) {
      titulos.add(x.titulo);
      if (x.pais) titulos.add(`${x.titulo} (${nombrePais(x.pais)})`);
    }
    const p = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', origin: '*', redirects: '1',
      titles: [...titulos].join('|'), prop: 'pageprops|pageimages', ppprop: 'wikibase_item|disambiguation', piprop: 'name'
    });
    const r = await json(`https://es.wikipedia.org/w/api.php?${p}`);
    const normalizados = {};
    for (const n of r.query?.normalized || []) normalizados[n.from] = n.to;
    const redirecciones = {};
    for (const x of r.query?.redirects || []) redirecciones[x.from] = x.to;
    finalDe = (t) => {
      const n = normalizados[t] || t;
      return redirecciones[n] || n;
    };
    for (const pg of r.query?.pages || []) paginas[pg.title] = pg;
  } catch {
    for (const [clave] of lote) {
      fallidoEn[clave] = Date.now();
      enCurso.delete(clave);
    }
    return;
  }

  // 2) Para cada destino, la primera foto buena.
  await Promise.all(lote.map(async ([clave, x]) => {
    const valida = (pg) => pg && !pg.missing && pg.pageprops?.wikibase_item && pg.pageprops.disambiguation === undefined;
    let pagina = paginas[finalDe(x.titulo)];
    if (!valida(pagina) && x.pais) pagina = paginas[finalDe(`${x.titulo} (${nombrePais(x.pais)})`)];
    let archivo = '';
    try {
      if (valida(pagina)) {
        const entidad = pagina.pageprops.wikibase_item;
        const candidatos = await propiedad(entidad, 'P18');
        if (pagina.pageimage) candidatos.push(pagina.pageimage.replace(/_/g, ' '));
        archivo = candidatos.find((a) => !MALAS.test(a)) || '';
        if (!archivo) archivo = (await propiedad(entidad, 'P948')).find((a) => !MALAS.test(a)) || '';
      }
      fotos[clave] = { archivo, fecha: Date.now() };
      try { localStorage.setItem(CLAVE, JSON.stringify(fotos)); } catch { /* lleno */ }
    } catch {
      fallidoEn[clave] = Date.now();
    } finally {
      enCurso.delete(clave);
    }
  }));
  setTimeout(() => window.dispatchEvent(new Event('escapadas:repintar')), 0);
}
