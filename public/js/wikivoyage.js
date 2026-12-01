// ============================================================================
// GUÍA DEL DESTINO (Wikivoyage: libre, gratis y sin clave), igual que GuiaWikivoyage.swift:
//  · "Del aeropuerto al centro": la parte de Llegar › En avión.
//  · "Qué ver": los sitios de la sección Ver.
//  · "Qué comer": la cocina local, los platos típicos y dónde comer y beber.
//  · "Qué comprar": recuerdos típicos (para los regalos).
// Primero en español; si falta algo, se completa con la versión inglesa.
// Se guarda en el navegador dos semanas.
// ============================================================================

import { normalizarTexto } from './modelos.js';

const CLAVE_CACHE = 'escapadas_guias_wikivoyage_v1';
const DOS_SEMANAS = 14 * 24 * 3600 * 1000;

function leerCache() {
  try { return JSON.parse(localStorage.getItem(CLAVE_CACHE) || '{}'); } catch { return {}; }
}

export const guias = {
  lista: leerCache(),          // clave del destino -> guía
  consultando: new Set(),
  sinGuia: new Set(),
  fallidaEn: {}
};

// Después, nunca en medio de un repintado (la guía se pide mientras se pinta la Lista).
const avisar = () => setTimeout(() => window.dispatchEvent(new Event('escapadas:repintar')), 0);
export const claveGuia = (destino) => normalizarTexto(destino);
export const guiaDe = (destino) => guias.lista[claveGuia(destino)] || null;

export function direccion(idioma, titulo) {
  return `https://${idioma}.wikivoyage.org/wiki/${encodeURIComponent(titulo.replace(/ /g, '_')).replace(/%2F/g, '/')}`;
}

async function pedirJSON(idioma, parametros) {
  const params = new URLSearchParams({ format: 'json', origin: '*', ...parametros });
  try {
    const r = await fetch(`https://${idioma}.wikivoyage.org/w/api.php?${params}`);
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

/** Página del destino (si no existe con ese nombre, la primera que encuentre el buscador). */
async function pagina(idioma, titulo) {
  let nombre = (titulo || '').trim();
  if (!nombre) return null;
  for (let intento = 0; intento < 2; intento++) {
    const json = await pedirJSON(idioma, {
      action: 'query', prop: 'extracts|langlinks', explaintext: '1',
      exsectionformat: 'wiki', lllang: 'en', redirects: '1', titles: nombre
    });
    const paginas = json?.query?.pages || {};
    const p = Object.values(paginas)[0];
    if (p && p.missing === undefined && p.extract) {
      const tituloReal = p.title || nombre;
      const ingles = p.langlinks?.[0]?.['*'] || null;
      const parse = await pedirJSON(idioma, { action: 'parse', prop: 'wikitext', redirects: '1', page: tituloReal });
      const wikitext = parse?.parse?.wikitext?.['*'] || '';
      return { titulo: tituloReal, extracto: p.extract, wikitext, tituloIngles: ingles };
    }
    // No existe con ese nombre: se prueba con lo primero que dé el buscador.
    if (intento > 0) break;
    const busqueda = await pedirJSON(idioma, { action: 'query', list: 'search', srlimit: '1', srsearch: nombre });
    const otro = busqueda?.query?.search?.[0]?.title;
    if (!otro || otro === nombre) break;
    nombre = otro;
  }
  return null;
}

// ----- Del aeropuerto al centro --------------------------------------------------------

function secciones(extracto) {
  const lista = [{ nivel: 1, titulo: '', texto: '' }];
  for (const linea of extracto.split('\n')) {
    const l = linea.trim();
    if (l.startsWith('==') && l.endsWith('==') && l.length > 4) {
      const nivel = l.match(/^=+/)[0].length;
      const titulo = l.replace(/^[=\s]+|[=\s]+$/g, '').trim();
      lista.push({ nivel, titulo, texto: '' });
    } else if (l) {
      const ultimo = lista[lista.length - 1];
      ultimo.texto += (ultimo.texto ? '\n' : '') + l;
    }
  }
  return lista;
}

function textoAeropuerto(extracto, idioma) {
  const todas = secciones(extracto);
  const titulosLlegar = idioma === 'es' ? ['llegar', 'como llegar', 'cómo llegar'] : ['get in'];
  const inicio = todas.findIndex((s) => s.nivel === 2 && titulosLlegar.includes(s.titulo.toLowerCase()));
  if (inicio < 0) return '';
  const bloque = [todas[inicio]];
  for (let j = inicio + 1; j < todas.length && todas[j].nivel > 2; j++) bloque.push(todas[j]);

  const pistas = idioma === 'es' ? ['avión', 'avion', 'aeropuerto', 'aéreo', 'aire'] : ['by plane', 'by air', 'airport'];
  const partes = [];
  const k = bloque.findIndex((s, i) => i > 0 && pistas.some((p) => s.titulo.toLowerCase().includes(p)));
  if (k > 0) {
    partes.push(bloque[k].texto);
    for (let h = k + 1; h < bloque.length && bloque[h].nivel > bloque[k].nivel; h++) partes.push(bloque[h].texto);
  } else if (bloque[0].texto.toLowerCase().includes(idioma === 'es' ? 'aeropuerto' : 'airport')) {
    partes.push(bloque[0].texto);
  }
  return partes.filter(Boolean).join('\n\n').trim().slice(0, 1500);
}

// ----- Qué ver ----------------------------------------------------------------------------

/** Subapartados que son categorías y no sitios. */
const CATEGORIAS = new Set([
  'iglesias', 'monumentos', 'museos', 'palacios', 'parques', 'teatros', 'arquitectura', 'barrios',
  'plazas', 'jardines', 'miradores', 'edificios', 'galerias', 'castillos', 'playas', 'otros',
  'alrededores', 'museums', 'churches', 'parks', 'monuments', 'squares', 'galleries', 'palaces',
  'gardens', 'viewpoints', 'others', 'beaches', 'architecture', 'sightseeing passes'
]);

const escaparRegex = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Wikitext de la sección (== Ver ==) hasta la siguiente sección del mismo nivel. */
function seccionWikitext(wikitext, titulos) {
  const inicio = new RegExp(`^==\\s*(?:${titulos.map(escaparRegex).join('|')})\\s*==\\s*$`, 'mi').exec(wikitext);
  if (!inicio) return null;
  const resto = wikitext.slice(inicio.index + inicio[0].length);
  const fin = resto.search(/^==[^=]/m);
  return fin < 0 ? resto : resto.slice(0, fin);
}

const coincidencias = (patron, texto, flags = 'g') => [...texto.matchAll(new RegExp(patron, flags))].map((m) => m[1]);

function limpiar(bruto) {
  return bruto
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/'''/g, '').replace(/''/g, '')
    .replace(/^[\s.,:;]+|[\s.,:;]+$/g, '');
}

function sitios(wikitext, idioma) {
  const seccion = seccionWikitext(wikitext, idioma === 'es' ? ['Ver', 'Qué ver', 'Que ver', 'Lugares de interés'] : ['See']);
  if (seccion === null) return [];
  const nombres = [];
  const anadir = (bruto) => {
    const n = limpiar(bruto);
    if (n.length < 3 || n.length > 60 || n.toLowerCase().includes('http')) return;
    const clave = normalizarTexto(n);
    if (CATEGORIAS.has(clave) || clave.includes(' pass')) return;     // "Museos", "City Pass"…
    if (!nombres.some((x) => normalizarTexto(x) === clave)) nombres.push(n);
  };
  // 1) Fichas: {{see | name=Coliseo | …}}  2) Subapartados: === Castillo ===  3) Negritas: '''Puente'''
  coincidencias('\\|\\s*(?:name|nombre)\\s*=\\s*([^|\\n}]+)', seccion).forEach(anadir);
  coincidencias('^===+\\s*([^=\\n]+?)\\s*===+\\s*$', seccion, 'gm').forEach(anadir);
  coincidencias("'''([^'\\n]{3,60})'''", seccion).forEach(anadir);
  return nombres.slice(0, 15);
}

// ----- Qué comer y beber ----------------------------------------------------------------

const CATEGORIAS_COMIDA = new Set([
  'economico', 'economicos', 'barato', 'baratos', 'precio medio', 'precios medios', 'medio',
  'intermedio', 'moderado', 'caro', 'caros', 'lujo', 'de lujo', 'gama alta', 'derrochar',
  'restaurantes', 'bares', 'cafes', 'cafeterias', 'pubs', 'discotecas', 'vida nocturna',
  'comida rapida', 'mercados', 'vegetariano', 'vegetarianos', 'heladerias', 'cervecerias',
  'budget', 'mid range', 'midrange', 'splurge', 'cafe', 'bars', 'clubs', 'nightlife',
  'fast food', 'markets', 'vegetarian', 'breweries', 'wine bars', 'coffee', 'nota', 'note'
]);

const titulosComer = (idioma) => (idioma === 'es' ? ['Comer', 'Gastronomía', 'Gastronomia', 'Dónde comer', 'Donde comer'] : ['Eat']);
const titulosBeber = (idioma) => (idioma === 'es' ? ['Beber', 'Beber y salir', 'Salir', 'Vida nocturna', 'Dónde beber', 'Donde beber'] : ['Drink']);

function nombresLimpios(brutos, largoMaximo, maximo) {
  const lista = [];
  for (const bruto of brutos) {
    const n = limpiar(bruto);
    if (n.length < 3 || n.length > largoMaximo || n.toLowerCase().includes('http')) continue;
    const clave = normalizarTexto(n);
    if (CATEGORIAS.has(clave) || CATEGORIAS_COMIDA.has(clave)) continue;
    if (!lista.some((x) => normalizarTexto(x) === clave)) lista.push(n);
  }
  return lista.slice(0, maximo);
}

function platos(wikitext, idioma) {
  const seccion = seccionWikitext(wikitext, titulosComer(idioma));
  if (seccion === null) return [];
  // Solo las negritas que no están dentro de una ficha de restaurante ({{eat|…}}).
  const sinFichas = seccion.replace(/\{\{[^}]*\}\}/g, '');
  return nombresLimpios(coincidencias("'''([^'\\n]{3,40})'''", sinFichas), 40, 12);
}

function dondeComer(wikitext, idioma) {
  const seccion = seccionWikitext(wikitext, titulosComer(idioma));
  if (seccion === null) return [];
  return nombresLimpios(coincidencias('\\|\\s*(?:name|nombre)\\s*=\\s*([^|\\n}]+)', seccion), 60, 12);
}

function dondeBeber(wikitext, idioma) {
  const seccion = seccionWikitext(wikitext, titulosBeber(idioma));
  if (seccion === null) return [];
  const fichas = coincidencias('\\|\\s*(?:name|nombre)\\s*=\\s*([^|\\n}]+)', seccion);
  const negritas = coincidencias("'''([^'\\n]{3,60})'''", seccion);
  return nombresLimpios([...fichas, ...negritas], 60, 10);
}

/** La cocina local en pocas líneas: el principio de Comer, sin restaurantes, teléfonos ni enlaces. */
function textoCocina(extracto, idioma, restaurantes) {
  const titulos = titulosComer(idioma).map((t) => t.toLowerCase());
  const seccion = secciones(extracto).find((s) => s.nivel === 2 && titulos.includes(s.titulo.toLowerCase()));
  if (!seccion) return '';
  const nombres = restaurantes.map(normalizarTexto).filter((n) => n.length >= 4);
  const parrafos = seccion.texto.split('\n').filter((linea) => {
    if (linea.length < 80 || linea.includes('☏') || linea.toLowerCase().includes('http')) return false;
    const normalizada = normalizarTexto(linea);
    return !nombres.some((n) => normalizada.includes(n));
  }).slice(0, 2);
  return parrafos.join('\n\n').slice(0, 600);
}

// ----- Qué comprar (recuerdos típicos, para Regalos) ---------------------------------------

const PALABRAS_DE_SITIO = [
  'mercad', 'feria', 'tienda', 'calle', 'plaza', 'barrio', 'centro', 'confiter', 'pasteler',
  'galeri', 'avenida', ' rua ', ' via ', 'zoco', 'bazar', 'rastro', 'mall', 'market', 'street',
  'shop', 'store', 'souk', 'outlet', 'almacen', 'boutique'
];

function queComprar(wikitext) {
  const seccion = seccionWikitext(wikitext, ['Comprar', 'Compras', 'De compras', 'Qué comprar', 'Que comprar']);
  if (seccion === null) return [];
  const sinFichas = seccion.replace(/\{\{[^}]*\}\}/g, '');
  const candidatos = coincidencias("'''([^'\\n]{3,40})'''", sinFichas).filter((bruto) => {
    const n = ` ${normalizarTexto(limpiar(bruto))} `;
    return !bruto.includes(',') && !PALABRAS_DE_SITIO.some((p) => n.includes(p));
  });
  return nombresLimpios(candidatos, 40, 8);
}

// ----- Cargar la guía de un destino ----------------------------------------------------------

export async function cargarGuia(destino, forzar = false) {
  const c = claveGuia(destino);
  if (!c || guias.consultando.has(c)) return;
  const g0 = guias.lista[c];
  if (!forzar && g0 && Date.now() - g0.consultadaEn < DOS_SEMANAS) return;
  if (!forzar && guias.fallidaEn[c] && Date.now() - guias.fallidaEn[c] < 3600 * 1000) return;

  guias.consultando.add(c);
  avisar();
  const guia = {
    titulo: '', url: '', llegar: '', llegarEnIngles: false, ver: [], verEnIngles: false,
    cocina: '', platos: [], comer: [], beber: [], comidaEnIngles: false, comprar: [], consultadaEn: Date.now()
  };
  let tituloIngles = null;

  const es = await pagina('es', destino);
  if (es) {
    guia.titulo = es.titulo;
    guia.url = direccion('es', es.titulo);
    guia.llegar = textoAeropuerto(es.extracto, 'es');
    guia.ver = sitios(es.wikitext, 'es');
    tituloIngles = es.tituloIngles;
    guia.platos = platos(es.wikitext, 'es');
    guia.comer = dondeComer(es.wikitext, 'es');
    guia.beber = dondeBeber(es.wikitext, 'es');
    guia.cocina = textoCocina(es.extracto, 'es', guia.comer);
    // Recuerdos típicos (solo en español: en inglés casi siempre son tiendas y calles).
    guia.comprar = queComprar(es.wikitext);
  }
  // Con menos de 3 nombres de comida en español, se completa también con la versión inglesa.
  const pocaComida = guia.platos.length + guia.comer.length + guia.beber.length < 3;
  if (!guia.llegar || guia.ver.length < 3 || pocaComida) {
    const en = await pagina('en', tituloIngles || destino);
    if (en) {
      if (!guia.llegar) {
        guia.llegar = textoAeropuerto(en.extracto, 'en');
        guia.llegarEnIngles = !!guia.llegar;
      }
      const sitiosIngles = sitios(en.wikitext, 'en');
      if (guia.ver.length < 3 && sitiosIngles.length > guia.ver.length) {
        guia.ver = sitiosIngles;
        guia.verEnIngles = true;
      }
      if (!guia.titulo) {
        guia.titulo = en.titulo;
        guia.url = direccion('en', en.titulo);
      }
      if (pocaComida) {
        const p = platos(en.wikitext, 'en');
        const co = dondeComer(en.wikitext, 'en');
        const be = dondeBeber(en.wikitext, 'en');
        if (p.length + co.length + be.length > guia.platos.length + guia.comer.length + guia.beber.length) {
          guia.platos = p;
          guia.comer = co;
          guia.beber = be;
          guia.cocina = textoCocina(en.extracto, 'en', co);
          guia.comidaEnIngles = true;
        }
      }
    }
  }
  guias.consultando.delete(c);

  const sinComida = !guia.platos.length && !guia.comer.length && !guia.beber.length;
  if (!guia.titulo || (!guia.llegar && !guia.ver.length && sinComida)) {
    guias.sinGuia.add(c);
    guias.fallidaEn[c] = Date.now();
    avisar();
    return;
  }
  guias.lista[c] = guia;
  guias.sinGuia.delete(c);
  try { localStorage.setItem(CLAVE_CACHE, JSON.stringify(guias.lista)); } catch { /* lleno */ }
  avisar();
}
