// ============================================================================
// PLANES DE UN DÍA (como PlanesSueltos.swift del iPhone).
// Teatro, cine, una cena, un concierto… Solo lo básico: qué, qué día, a qué hora
// (si la hay), dónde y una nota. No tienen retos, listas, sellos ni revista: no son
// escapadas. Se pueden añadir al calendario (en la web, descargando un archivo .ics).
// Colección de Firestore: parejas/{codigo}/planes/{id} (la misma que el iPhone).
//  · En Próximas: mezclados con las escapadas por fecha (ordenarLinea); los que van
//    antes de la próxima escapada, arriba del todo; los pasados, plegados al final.
//  · El «＋» de Próximas pregunta: nueva escapada o nuevo plan de un día.
// ============================================================================

import { nube, guardar, cambiar, borrar, esEmpresa } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, recortado, inicioDelDia, sumarDias, diasEntre, nuevoId, urlMapa, aInputHora } from '../util.js';
import { textoCuandoPlan } from '../modelos.js';
import { abrirFormulario, aviso, confirmar, borrarConDeshacer } from '../ui.js';
import { urlFoto, paginaFoto } from '../fotos.js';
import { cargarTiempo, prevision, emojiTiempo, descripcionTiempo } from '../tiempo.js';
import { buscarDirecciones } from '../cerca.js';
import { localizarDestino } from '../geo.js';

/** Emojis para elegir rápido (los mismos que en el iPhone). */
export const EMOJIS_PLAN = ['🎭', '🎬', '🎵', '🍽️', '🍻', '⚽', '🎨', '🎉', '🏛️', '🧘', '🎳', '📍'];

const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));
let verPasados = false;

/** Ya pasó el día del plan. */
const yaPasado = (p) => new Date() >= sumarDias(inicioDelDia(p.fecha), 1);

/** «Hoy», «Mañana», «En 5 días»… (null si ya pasó). */
function cuentaAtras(p) {
  const dias = diasEntre(new Date(), p.fecha);
  if (dias < 0) return null;
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return `En ${dias} días`;
}

// ----- Planes sorpresa (como PlanSuelto.tapado del iPhone) ---------------------------------
// Quien no lo creó ve una copia TAPADA hasta `horasRevelarAntes` horas antes del plan
// (antes de la hora; sin hora, antes del principio del día): «Plan sorpresa», 🎁, sin
// sitio, sin coordenadas, sin foto y, en las notas, solo la pista. La fecha y la hora sí
// se ven. Todo lo que pinta planes pasa por `planes()` / `vistaPlan()`, así que nada
// enseña el plan real. La copia tapada nunca se guarda (no se puede abrir el formulario).

/** Las opciones de «Se desvela» (en horas), las mismas que en el iPhone. */
export const HORAS_REVELAR = [1, 2, 3, 6, 12, 24, 48];
const horasRevelar = (p) => {
  const h = Number(p.horasRevelarAntes);
  return Number.isFinite(h) && h > 0 ? h : 3;
};

/** Cuándo se destapa: (con hora: la hora; sin hora: el principio del día) − horasRevelarAntes. */
export const momentoRevelacion = (p) =>
  new Date((p.conHora ? p.fecha : inicioDelDia(p.fecha)).getTime() - horasRevelar(p) * 3600000);

/** ¿Este plan es una sorpresa que yo (miId) aún no puedo ver? */
export function planOculto(p, miId = sesion.miId) {
  return p.esSorpresa === true && !!p.creadoPorId && p.creadoPorId !== miId
    && p.fecha instanceof Date && new Date() < momentoRevelacion(p);
}

/** «Se desvela el sáb 14 dic a las 17:30». */
export function textoDesvela(p) {
  const m = momentoRevelacion(p);
  const partes = Object.fromEntries(new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
    .formatToParts(m).map((x) => [x.type, x.value.replace('.', '')]));
  const ano = m.getFullYear() !== new Date().getFullYear() ? ` ${m.getFullYear()}` : '';
  return `Se desvela el ${partes.weekday} ${partes.day} ${partes.month}${ano} a las ${dos(m.getHours())}:${dos(m.getMinutes())}`;
}

/** La copia tapada: solo lo que se puede ver (nada de sitio, dirección, coordenadas ni notas). */
function tapar(p) {
  const pista = recortado(p.pistaSorpresa) || '';
  return {
    id: p.id,
    fecha: p.fecha,
    conHora: !!p.conHora,
    creadoPorId: p.creadoPorId,
    creadoEn: p.creadoEn,
    esSorpresa: true,
    horasRevelarAntes: horasRevelar(p),
    pistaSorpresa: pista,
    titulo: 'Plan sorpresa',
    emoji: '🎁',
    lugar: '',
    notas: pista ? `💡 Pista: ${pista}` : '',
    tapado: true,
    textoDesvela: textoDesvela(p)
  };
}

/** El plan tal como lo puedo ver yo (el real, o la copia tapada). */
export const vistaPlan = (p) => (planOculto(p) ? tapar(p) : p);

// Se destapa solo: un temporizador hasta la próxima sorpresa que toca enseñar, y al
// volver a la pestaña (el ordenador pudo estar dormido) se repinta si ya pasó la hora.
let temporizadorDesvelo = null;
let proximoDesvelo = Infinity;
function programarDesvelo(lista) {
  let proximo = Infinity;
  for (const p of lista) if (planOculto(p)) proximo = Math.min(proximo, momentoRevelacion(p).getTime());
  if (proximo === proximoDesvelo) return;
  clearTimeout(temporizadorDesvelo);
  proximoDesvelo = proximo;
  if (proximo === Infinity) return;
  const espera = Math.min(Math.max(proximo - Date.now() + 500, 0), 2147483647);
  temporizadorDesvelo = setTimeout(() => { proximoDesvelo = Infinity; repintar(); }, espera);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && proximoDesvelo !== Infinity && Date.now() >= proximoDesvelo) {
    proximoDesvelo = Infinity;
    repintar();
  }
});

const planes = () => {
  const reales = (nube.datos.planes || []).filter((p) => p.fecha instanceof Date);
  programarDesvelo(reales);
  return reales.map(vistaPlan);
};
export const planesProximos = () => planes().filter((p) => !yaPasado(p)).sort((a, b) => a.fecha - b.fecha);
const planesPasados = () => planes().filter(yaPasado).sort((a, b) => b.fecha - a.fecha);

/** Planes de un día ya pasados de ese año (para el anuario). */
export const listaPlanesPasadosDelAno = (ano) => planes().filter((p) => yaPasado(p) && p.fecha.getFullYear() === ano)
  .sort((a, b) => a.fecha - b.fecha);
export const planesPasadosDelAno = (ano) => listaPlanesPasadosDelAno(ano).length;

/** Cómo se llama cada tipo de plan (por su emoji), para el anuario: ['teatro', 'teatros']. */
export const NOMBRE_TIPO_PLAN = {
  '🎭': ['teatro', 'teatros'], '🎬': ['cine', 'cines'], '🎵': ['concierto', 'conciertos'],
  '🍽️': ['comida o cena', 'comidas y cenas'], '🍻': ['ronda de cañas', 'rondas de cañas'], '⚽': ['partido', 'partidos'],
  '🎨': ['exposición', 'exposiciones'], '🎉': ['fiesta', 'fiestas'], '🏛️': ['visita', 'visitas'],
  '🧘': ['rato de calma', 'ratos de calma'], '🎳': ['partida de bolos', 'partidas de bolos'], '📍': ['plan', 'planes']
};

/**
 * Escapadas y planes juntos en una sola línea, por fecha (como ElementoProximo.ordenar
 * del iPhone): por día; el mismo día, primero el plan; y después por hora.
 * Cada elemento es { escapada } o { plan }.
 */
export function ordenarLinea(escapadas, planesLista = planesProximos()) {
  const todos = [
    ...escapadas.map((e) => ({ escapada: e, fecha: e.fechaInicio })),
    ...planesLista.map((p) => ({ plan: p, fecha: p.fecha }))
  ];
  return todos.sort((a, b) => {
    const da = inicioDelDia(a.fecha).getTime();
    const db = inicioDelDia(b.fecha).getTime();
    if (da !== db) return da - db;
    if (!!a.plan !== !!b.plan) return a.plan ? -1 : 1;
    return a.fecha - b.fecha;
  });
}

// ----- En Próximas -----------------------------------------------------------------------------
// Con la MISMA plantilla que las escapadas: el primero de la línea ocupa la portada
// grande con cuenta atrás; el resto, tarjetas como las de las escapadas. Como los planes
// no tienen foto de destino, llevan un degradado con su emoji.

const COLOR_EMOJI = {
  '🎭': '#8e44ad', '🎬': '#c0392b', '🎵': '#2980b9', '🍽️': '#e67e22', '🍻': '#c99a12', '⚽': '#27ae60',
  '🎨': '#d63384', '🎉': '#ff6b4a', '🏛️': '#8d6e63', '🧘': '#16a085', '🎳': '#34495e', '📍': '#ff6b4a'
};
export const colorPlan = (p) => COLOR_EMOJI[p.emoji] || '#ff6b4a';

// Fotos para cada tipo de plan (según su emoji), elegidas a mano en Wikimedia Commons:
// licencias libres, sin clave, como las fotos de los destinos. Cada plan coge siempre
// la misma (según su id), así dos cenas no salen igual. Si una foto no carga, queda
// el degradado de color.
const FOTOS_PLAN = {
  '🍽️': [
    'Homard bleu rôti à la coriandre et tomate émulsionnée.jpg',
    'The Peninsula Paris\' Chinese restaurant LiLi, 12 August 2014.jpg',
    'Filet de veau façon Rossini et truffe 2.JPG',
    'Restaurant room of Amantaka luxury Resort & Hotel in Luang Prabang Laos.jpg',
    'Monteux Noix de Saint-Jacques de la Côte d\'Armor et ses perles de ciboulette.JPG',
    'Inside of The Greenhouse Restaurant with vertical symmetry impression at the hotel The Ritz-Carlton Millenia Singapore.jpg',
    'Pavé de veau aux morilles.jpg',
    'La Ruche, crème glacée au miel de lavande.jpg'
  ],
  '🎭': [
    'Grand Théâtre Tours - Scène et parterre.jpg',
    'London Coliseum Auditorium 2018-09-23 9.jpg',
    'Teatro de Santa Isabel, Recife, Pernambuco, Brasil.jpg',
    'Театр оперы и балета. Зал.jpg'
  ],
  '🎬': [
    'Lichtburg-Essen-Kinosaal-2025.jpg',
    'JAPANNUAL 2024 in the Filmcasino in Vienna, Austria-cinema hall ar 16to9 PNr°1226.jpg',
    'Castro Theatre, San Francisco.jpg'
  ],
  '🎵': [
    'Deichbrand Cuxhaven 2015 (60).jpg',
    'Tianjin Grand Theater Concert Hall.jpg',
    'Dülmen, Dülmener Sommer, Open-Air-Konzert, "Look Sharp!" -- 2018 -- 9970.jpg',
    'Rock’s Cool on stage (DSC01466).jpg'
  ],
  '🍻': [
    'Leffe blonde verre et bouteille.jpg',
    '2 Manhattan cocktails, bird\'s eye view.jpg',
    'Pivo Laško icecold.jpg',
    'Kaiser Bier in Österreich -01.JPG'
  ],
  '⚽': [
    'Allianz arena daylight Richard Bartz.jpg',
    'Olympiastadion at dusk.JPG',
    'Petrovskiy football stadium in SPB.jpg'
  ],
  '🎨': [
    'Galería Nacional, Londres, Inglaterra, 2014-08-11, DD 178.JPG',
    'Interior of the National Gallery Singapore.jpg',
    'Galería Nacional, Londres, Inglaterra, 2022-11-24, DD 10-12 HDR.jpg'
  ],
  '🎉': [
    'Fireworks over Ponte Vecchio.JPG',
    'Fireworks lugano 2011-2.jpg',
    '- A New Year\'s fireworks in central Stockholm, Sweden.jpg'
  ],
  '🏛️': [
    'Ópera, París, Francia, 2022-10-31, DD 54-56 HDR.jpg',
    'Long Room Interior, Trinity College Dublin, Ireland - Diliff.jpg',
    'Sheldonian Theatre Interior, Oxford, UK - Diliff.jpg',
    'Bóveda de la sala de entrada, Galería Nacional, Londres, Inglaterra, 2014-08-11, DD 170-172 HDR.JPG'
  ],
  '🧘': ['Paddleboard yoga.jpg'],
  '🎳': ['Bowling Alley at Manor Resort.jpg', '20251013 Cosmic bowling.jpg'],
  '📍': [
    'Toruń - Old Town by night 01.jpg',
    'Piwna Street in Warsaw - christmas lights.jpg',
    'Cologne - Panoramic Image of the old town at dusk.jpg'
  ]
};

/** El archivo de Commons de la foto del plan ('' si su emoji no tiene fotos). */
export function fotoPlan(p) {
  const lista = FOTOS_PLAN[p.emoji] || FOTOS_PLAN['📍'];
  let h = 0;
  for (const c of String(p.id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lista[h % lista.length];
}

/** <img> de la foto del plan (si no carga, se quita y queda el degradado). */
function htmlFotoPlan(p, tamano) {
  // Sorpresa tapada: sin foto (daría pistas), solo el 🎁 en el centro.
  if (p.tapado) return `<div class="foto-sorpresa ${tamano === 'portada' ? 'grande' : ''}" aria-hidden="true">🎁</div>`;
  const archivo = fotoPlan(p);
  const anchos = tamano === 'portada' ? [1280, 1920] : [500, 960];
  const tamanos = tamano === 'portada' ? '100vw' : '(max-width: 720px) 100vw, 420px';
  return `<img class="foto" src="${esc(urlFoto(archivo, anchos[0]))}"
    srcset="${anchos.map((a) => `${esc(urlFoto(archivo, a))} ${a}w`).join(', ')}" sizes="${tamanos}"
    alt="" loading="${tamano === 'portada' ? 'eager' : 'lazy'}" decoding="async" onerror="this.remove()">`;
}

/** Sin hora, se cuenta hasta el principio del día. */
const objetivo = (p) => (p.conHora ? p.fecha : inicioDelDia(p.fecha));
const subtitulo = (p) => (recortado(p.lugar) ? `${p.lugar} · ${textoCuandoPlan(p)}` : textoCuandoPlan(p));

/** Lo que falta: { resto (s), dias, horas, minutos }. */
function falta(fin) {
  const resto = Math.floor((fin - new Date()) / 1000);
  return { resto, dias: Math.floor(resto / 86400), horas: Math.floor((resto % 86400) / 3600), minutos: Math.floor((resto % 3600) / 60) };
}

function htmlCuenta(fin) {
  const { resto, dias, horas, minutos } = falta(fin);
  if (resto <= 0) return '<div><b>¡Es hoy!</b>A disfrutar</div>';
  return `<div><b>${dias}</b>${dias === 1 ? 'día' : 'días'}</div>
    <div><b>${dos(horas)}</b>horas</div>
    <div><b>${dos(minutos)}</b>minutos</div>`;
}

/** Para lectores de pantalla: «Faltan 2 días, 3 horas y 1 minuto» (como VoiceOver en el iPhone). */
function textoCuenta(fin) {
  const { resto, dias, horas, minutos } = falta(fin);
  if (resto <= 0) return '¡Es hoy! A disfrutar';
  const partes = [];
  if (dias > 0) partes.push(`${dias} ${dias === 1 ? 'día' : 'días'}`);
  if (dias > 0 || horas > 0) partes.push(`${horas} ${horas === 1 ? 'hora' : 'horas'}`);
  partes.push(`${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`);
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0];
  return `${dias === 0 && horas === 0 && minutos === 1 ? 'Falta' : 'Faltan'} ${lista}`;
}

// La cuenta atrás avanza sola: cada 30 s se cambian solo sus números (sin repintar la página).
setInterval(() => {
  for (const el of document.querySelectorAll('[data-cuenta-plan]')) {
    const fin = new Date(Number(el.dataset.cuentaPlan));
    const html = htmlCuenta(fin);
    if (el.innerHTML !== html) el.innerHTML = html;
    el.setAttribute('aria-label', textoCuenta(fin));
  }
}, 30000);

// ----- El tiempo del plan (portada grande) ----------------------------------------------------
// Solo si tiene sitio y es de hoy a 7 días. El sitio se busca una vez (OpenStreetMap y, si no,
// el buscador de Open-Meteo) y sus coordenadas se guardan en este navegador. Si no se
// encuentra o falla la previsión, no sale nada.

/**
 * Sitio exacto elegido en el iPhone (Apple Maps): { lat, lon, direccion } o null.
 * Solo vale si el texto del sitio sigue siendo el mismo que cuando se eligió
 * (igual que PlanSuelto.sitioElegido en el iPhone).
 */
export function sitioElegido(p) {
  if (!p) return null;
  const { latitud, longitud } = p;
  if (typeof latitud !== 'number' || typeof longitud !== 'number') return null;
  if (!Number.isFinite(latitud) || !Number.isFinite(longitud)) return null;
  const lugar = String(p.lugar ?? '').trim();
  if (!lugar || String(p.lugarSituado ?? '').trim() !== lugar) return null;
  return { lat: latitud, lon: longitud, direccion: String(p.direccion ?? '').trim() };
}

/** «lugar, dirección» si hay sitio exacto con dirección; si no, solo el lugar. */
function lugarConDireccion(p) {
  const lugar = recortado(p.lugar) || '';
  const s = sitioElegido(p);
  return s && s.direccion ? `${lugar}, ${s.direccion}` : lugar;
}

const claveSitio = (lugar) => `plan_sitio_${lugar.trim().toLowerCase()}`;
const buscandoSitio = new Set();

/** { lat, lon } del sitio, o null (si no se sabe aún, se busca y se repinta al llegar). */
function coordenadasSitio(lugar) {
  const clave = claveSitio(lugar);
  let guardado = null;
  try { guardado = JSON.parse(localStorage.getItem(clave) || 'null'); } catch { guardado = null; }
  if (guardado?.lat != null) return guardado;
  // No encontrado: se vuelve a probar a la semana.
  if (guardado?.nada && Date.now() - guardado.en < 7 * 24 * 3600000) return null;
  if (!buscandoSitio.has(clave)) {
    buscandoSitio.add(clave);
    (async () => {
      let sitio = null;
      const osm = await buscarDirecciones(lugar, 1);
      if (osm && osm[0]) sitio = { lat: osm[0].lat, lon: osm[0].lon };
      if (!sitio) {
        const d = await localizarDestino(lugar);
        if (d) sitio = { lat: d.latitud, lon: d.longitud };
      }
      try { localStorage.setItem(clave, JSON.stringify(sitio || { nada: true, en: Date.now() })); } catch { /* sin espacio */ }
      buscandoSitio.delete(clave);
      if (sitio) repintar();
    })();
  }
  return null;
}

function htmlTiempoPlan(p) {
  const lugar = recortado(p.lugar);
  if (!lugar) return '';
  const dias = diasEntre(new Date(), p.fecha);
  if (dias < 0 || dias > 7) return '';
  const c = sitioElegido(p) || coordenadasSitio(lugar);
  if (!c) return '';
  const t = prevision(c.lat, c.lon, p.fecha);
  if (!t) {
    cargarTiempo(c.lat, c.lon);      // repinta al llegar; si falla, no sale nada
    return '';
  }
  const desc = descripcionTiempo(t.codigo);
  const max = t.maxima != null ? Math.round(t.maxima) : null;
  const min = t.minima != null ? Math.round(t.minima) : null;
  const lluvia = t.probabilidadLluvia != null ? Math.round(t.probabilidadLluvia) : null;
  const grados = (n) => `${n} ${Math.abs(n) === 1 ? 'grado' : 'grados'}`;
  const frase = [`Tiempo previsto: ${desc}`,
    max != null ? `máxima ${grados(max)}` : '', min != null ? `mínima ${grados(min)}` : '',
    lluvia != null ? `${lluvia} por ciento de lluvia` : ''].filter(Boolean).join(', ');
  return `
    <div class="tiempo-plan" role="img" aria-label="${esc(frase)}">
      <span>${emojiTiempo(t.codigo)} ${esc(desc)}</span>
      ${max != null && min != null ? `<span>Máx / mín: ${max}° / ${min}°</span>` : ''}
      ${lluvia != null ? `<span class="${lluvia >= 50 ? 'lluvia-alta' : ''}">💧 ${lluvia} %</span>` : ''}
    </div>`;
}

export function portadaPlan(p) {
  return `
    <section class="portada de-plan" style="--color:${colorPlan(p)}">
      ${htmlFotoPlan(p, 'portada')}
      <div class="dentro">
        <div>
          <div class="kicker">${p.tapado ? 'Próximo plan · sorpresa' : 'Próximo plan'}</div>
          <div class="titular">${esc(p.titulo)}</div>
          <div class="entradilla">${esc(subtitulo(p))}</div>
          ${p.tapado ? `<div class="entradilla desvela-sorpresa">${esc(p.textoDesvela)}${p.pistaSorpresa ? ` · 💡 ${esc(p.pistaSorpresa)}` : ''}</div>` : ''}
          <div class="cuenta" data-cuenta-plan="${objetivo(p).getTime()}" role="timer" aria-live="off" aria-label="${esc(textoCuenta(objetivo(p)))}">${htmlCuenta(objetivo(p))}</div>
          ${htmlTiempoPlan(p)}
          <div class="pildoras"><button class="pildora principal" data-accion="abrirPlan" data-id="${esc(p.id)}">Abrir el plan ›</button></div>
        </div>
      </div>
      ${p.tapado ? '' : `<a class="credito" href="${esc(paginaFoto(fotoPlan(p)))}" target="_blank" rel="noopener noreferrer" title="Autor y licencia de la foto">Foto: Wikimedia Commons</a>`}
    </section>`;
}

/**
 * Para lectores de pantalla: «Plan de un día: Teatro, en Teatro Real, sábado, 12 de
 * diciembre, a las 20:30. Faltan 5 días.» (las mismas frases que VoiceOver en el iPhone).
 */
function etiquetaPlan(p) {
  const dia = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long', day: 'numeric', month: 'long', ...(p.fecha.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {})
  }).format(p.fecha).replace(/^(\p{L}+) /u, '$1, ');
  let t = `Plan de un día: ${p.titulo}`;
  if (recortado(p.lugar)) t += `, en ${recortado(p.lugar)}`;
  t += `, ${dia}`;
  if (p.conHora) t += `, a las ${dos(p.fecha.getHours())}:${dos(p.fecha.getMinutes())}`;
  t += '.';
  if (p.tapado) t += ` ${p.textoDesvela}.${p.pistaSorpresa ? ` Pista: ${p.pistaSorpresa}.` : ''}`;
  if (!yaPasado(p)) {
    const d = diasEntre(new Date(), p.fecha);
    t += d <= 0 ? ' Es hoy.' : d === 1 ? ' Es mañana.' : ` Faltan ${d} días.`;
  }
  return t;
}

/** La tarjeta de un plan en «En el horizonte», como la de una escapada. */
export function tarjetaPlan(p) {
  const d = diasEntre(new Date(), p.fecha);
  const estado = d <= 0 ? 'Es hoy' : d === 1 ? 'Es mañana' : `Faltan ${d} días`;
  return `
    <a class="tarjeta-viaje" href="#" data-accion="abrirPlan" data-id="${esc(p.id)}" aria-label="${esc(etiquetaPlan(p))}">
      <div class="tv-foto foto-plan" style="--color:${colorPlan(p)}">
        ${htmlFotoPlan(p, 'tarjeta')}
        <span class="tv-estado">${esc(estado)}</span>
      </div>
      <div class="tv-cuerpo">
        <div class="kicker" style="color:${colorPlan(p)}">${esc(textoCuandoPlan(p))}</div>
        <div class="tv-titulo">${esc(p.emoji || '🎭')} ${esc(p.titulo)}</div>
        <div class="tv-sub">${esc(p.tapado ? p.textoDesvela : (recortado(p.lugar) || 'Plan de un día'))}</div>
      </div>
    </a>`;
}

export function fila(p) {
  const cuenta = cuentaAtras(p);
  const sub = p.tapado ? `${textoCuandoPlan(p)} · ${p.textoDesvela}`
    : recortado(p.lugar) ? `${textoCuandoPlan(p)} · ${p.lugar}` : textoCuandoPlan(p);
  return `
    <div class="fila pulsable fila-plan" data-accion="abrirPlan" data-enter="abrirPlan" data-id="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(etiquetaPlan(p))}">
      <div class="emoji-plan">${esc(p.emoji || '🎭')}</div>
      <div class="cuerpo"><div class="titulo">${esc(p.titulo)}</div><div class="sub">${esc(sub)}</div></div>
      ${cuenta ? `<span class="cuenta-plan">${esc(cuenta)}</span>` : ''}
    </div>`;
}

/** Los planes ya pasados, plegados al final de Próximas (vacío si no hay ninguno). */
export function htmlPasados() {
  const pasados = planesPasados();
  if (!pasados.length) return '';
  let html = `<button class="enlace" style="font-weight:600;padding:18px 0 10px" data-accion="verPlanesPasados">${verPasados ? '▴' : '▾'} Planes pasados (${pasados.length})</button>`;
  if (verPasados) html += `<div class="lista planes-pasados">${pasados.map(fila).join('')}</div>`;
  return html;
}

// ----- Calendario (.ics) ----------------------------------------------------------------------

const dos = (n) => String(n).padStart(2, '0');
const utc = (d) => `${d.getUTCFullYear()}${dos(d.getUTCMonth() + 1)}${dos(d.getUTCDate())}T${dos(d.getUTCHours())}${dos(d.getUTCMinutes())}${dos(d.getUTCSeconds())}Z`;
const diaIcs = (d) => `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}`;
const textoIcs = (t) => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Parte las líneas largas a 75 bytes, como pide el formato iCalendar. */
function plegar(linea) {
  const cod = new TextEncoder();
  const trozos = [];
  let actual = '';
  for (const ch of linea) {
    const limite = trozos.length ? 74 : 75;      // las de continuación llevan un espacio delante
    if (cod.encode(actual + ch).length > limite) {
      trozos.push(actual);
      actual = ch;
    } else {
      actual += ch;
    }
  }
  trozos.push(actual);
  return trozos.join('\r\n ');
}

/** Con hora: evento de 2 h con aviso 1 h antes. Sin hora: todo el día. */
function archivoIcs(p) {
  const titulo = `${p.emoji || '🎭'} ${p.titulo}`;
  const notas = [recortado(p.notas), 'Añadido desde Nuestras Escapadas'].filter(Boolean).join('\n\n');
  const lineas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nuestras Escapadas//Planes de un dia//ES', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', 'BEGIN:VEVENT',
    // El UID es siempre el mismo para el plan y SEQUENCE crece en cada descarga: así los
    // calendarios que lo respetan (Google, Apple) actualizan el evento en vez de duplicarlo.
    `UID:${p.id}@nuestras-escapadas`, `DTSTAMP:${utc(new Date())}`,
    `SEQUENCE:${Math.floor(Date.now() / 1000)}`, `LAST-MODIFIED:${utc(new Date())}`
  ];
  if (p.conHora) {
    lineas.push(`DTSTART:${utc(p.fecha)}`, `DTEND:${utc(new Date(p.fecha.getTime() + 2 * 3600 * 1000))}`);
  } else {
    const dia = inicioDelDia(p.fecha);
    lineas.push(`DTSTART;VALUE=DATE:${diaIcs(dia)}`, `DTEND;VALUE=DATE:${diaIcs(sumarDias(dia, 1))}`);
  }
  lineas.push(`SUMMARY:${textoIcs(titulo)}`);
  if (recortado(p.lugar)) lineas.push(`LOCATION:${textoIcs(lugarConDireccion(p))}`);
  lineas.push(`DESCRIPTION:${textoIcs(notas)}`);
  if (p.conHora) {
    lineas.push('BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${textoIcs(titulo)}`, 'END:VALARM');
  }
  lineas.push('END:VEVENT', 'END:VCALENDAR');
  return `${lineas.map(plegar).join('\r\n')}\r\n`;
}

// Si este navegador ya descargó el plan al calendario (para decir «Actualizar» y avisar al borrar).
const claveIcs = (id) => `planes_ics_${id}`;
const yaEnCalendario = (id) => { try { return !!localStorage.getItem(claveIcs(id)); } catch { return false; } };

function descargarIcs(p) {
  try { localStorage.setItem(claveIcs(p.id), String(Date.now())); } catch { /* sin espacio */ }
  const blob = new Blob([archivoIcs(p)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(p.titulo || 'Plan').replace(/[/\\:?%*|"<>]/g, ' ').trim().slice(0, 60) || 'Plan'}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ----- Crear, ver y cambiar un plan ------------------------------------------------------------

/** Junta el día con la hora "HH:MM" (sin hora: la medianoche de ese día). */
function unir(dia, hora) {
  const f = inicioDelDia(dia);
  if (hora) {
    const [h, m] = hora.split(':').map(Number);
    f.setHours(h || 0, m || 0, 0, 0);
  }
  return f;
}

export function abrirFormularioPlan(existente = null) {
  const p = existente || { emoji: '🎭', fecha: new Date(), conHora: true, titulo: '', lugar: '', notas: '' };
  const construir = (v) => ({
    titulo: v.titulo,
    emoji: v.emoji || '🎭',
    conHora: !!v.conHora,
    fecha: unir(v.dia, v.conHora ? (v.hora || '20:00') : ''),
    lugar: v.lugar || '',
    notas: v.notas || '',
    esSorpresa: !!v.esSorpresa,
    horasRevelarAntes: HORAS_REVELAR.includes(Number(v.horasRevelarAntes)) ? Number(v.horasRevelarAntes) : 3,
    pistaSorpresa: v.esSorpresa ? (v.pistaSorpresa || '') : ''
  });
  // Guarda el plan (nuevo o cambiado) y devuelve cómo ha quedado.
  const guardarPlan = (v) => {
    const campos = construir(v);
    // Una sorpresa necesita saber quién la creó (para que el otro la vea tapada).
    if (campos.esSorpresa && existente && !existente.creadoPorId) campos.creadoPorId = sesion.miId;
    if (existente) {
      cambiar('planes', existente.id, campos);
      return { ...existente, ...campos };
    }
    const nuevo = { id: nuevoId(), ...campos, creadoPorId: sesion.miId, creadoEn: new Date() };
    guardar('planes', nuevo);
    existente = nuevo;           // si luego se añade al calendario, ya no se crea otra vez
    return nuevo;
  };
  const validar = (v) => {
    if (!v.titulo) return 'Escribid qué plan es.';
    if (!v.dia) return 'Elegid el día.';
    return null;
  };

  abrirFormulario({
    titulo: existente ? 'Plan' : 'Nuevo plan',
    campos: [
      { id: 'titulo', etiqueta: 'Qué plan es', tipo: 'texto', valor: p.titulo, placeholder: 'Teatro, cine, cena…' },
      { id: 'emoji', etiqueta: 'Icono', tipo: 'select', valor: p.emoji || '🎭', opciones: EMOJIS_PLAN.map((e) => [e, e]) },
      { id: 'dia', etiqueta: 'Día', tipo: 'fecha', valor: p.fecha },
      { id: 'conHora', etiqueta: 'A una hora concreta', tipo: 'check', valor: p.conHora },
      { id: 'hora', etiqueta: 'Hora', tipo: 'hora', valor: existente ? aInputHora(p.fecha) : '20:00', si: (v) => v.conHora },
      { id: 'lugar', etiqueta: 'Sitio (opcional)', tipo: 'texto', valor: p.lugar },
      { id: 'notas', etiqueta: 'Notas', tipo: 'area', valor: p.notas, placeholder: 'Entradas, con quién quedáis…' },
      // Sorpresa (como en el iPhone).
      {
        id: 'esSorpresa', etiqueta: '🎁 Es una sorpresa', tipo: 'check', valor: !!p.esSorpresa,
        ayuda: 'Tu pareja verá «Plan sorpresa» con el día y la hora, pero no qué es ni dónde, hasta el momento que elijas. Si pones una pista, también la verá.'
      },
      {
        id: 'horasRevelarAntes', etiqueta: 'Se desvela', tipo: 'select', si: (v) => v.esSorpresa,
        valor: String(HORAS_REVELAR.includes(Number(p.horasRevelarAntes)) ? Number(p.horasRevelarAntes) : 3),
        opciones: HORAS_REVELAR.map((h) => [String(h), h === 24 ? '1 día antes' : h === 48 ? '2 días antes' : `${h} h antes`])
      },
      { id: 'pistaSorpresa', etiqueta: 'Pista (opcional)', tipo: 'texto', valor: p.pistaSorpresa || '', placeholder: 'Ponte zapatos cómodos…', si: (v) => v.esSorpresa }
    // En un espacio de empresa no hay sorpresas (salvo un plan que ya lo fuera).
    ].filter((c) => !esEmpresa() || p.esSorpresa || !['esSorpresa', 'horasRevelarAntes', 'pistaSorpresa'].includes(c.id)),
    alGuardar(v) {
      const error = validar(v);
      if (error) return error;
      guardarPlan(v);
      return undefined;
    },
    alBorrar: existente ? () => {
      // La web no puede quitarlo del calendario: se avisa si se descargó desde aquí.
      const extra = yaEnCalendario(existente.id) ? ' Si lo añadisteis a vuestro calendario, borradlo también allí.' : '';
      if (!confirmar(`¿Borrar este plan?\n\nSe borra para los dos.${extra}`)) return false;
      borrarConDeshacer('planes', existente.id, 'Plan borrado');
      try { localStorage.removeItem(claveIcs(existente.id)); } catch { /* nada */ }
      return true;
    } : null,
    textoBorrar: 'Borrar plan'
  });

  // Lo que el formulario genérico no tiene: el enlace a mapas y el botón del calendario.
  const m = document.getElementById('modal');
  const leer = () => ({
    titulo: recortado(m.querySelector('#f-titulo')?.value),
    emoji: m.querySelector('#f-emoji')?.value,
    dia: m.querySelector('#f-dia')?.value ? new Date(`${m.querySelector('#f-dia').value}T00:00`) : null,
    conHora: !!m.querySelector('#f-conHora')?.checked,
    hora: m.querySelector('#f-hora')?.value,
    lugar: recortado(m.querySelector('#f-lugar')?.value),
    notas: recortado(m.querySelector('#f-notas')?.value),
    esSorpresa: !!m.querySelector('#f-esSorpresa')?.checked,
    horasRevelarAntes: m.querySelector('#f-horasRevelarAntes')?.value,
    pistaSorpresa: recortado(m.querySelector('#f-pistaSorpresa')?.value)
  });

  const campoLugar = m.querySelector('[data-campo="lugar"]');
  const mapa = document.createElement('a');
  mapa.className = 'ayuda';
  mapa.target = '_blank';
  mapa.rel = 'noopener';
  mapa.textContent = '🗺️ Ver en el mapa';
  campoLugar?.append(mapa);

  const caja = document.createElement('div');
  caja.className = 'campo';
  caja.innerHTML = `
    <button type="button" class="ancho" data-calendario>📅 ${existente && yaEnCalendario(existente.id) ? 'Actualizar en el calendario' : 'Añadir al calendario'}</button>
    <div class="ayuda" data-ayuda-calendario></div>`;
  m.querySelector('.contenido')?.append(caja);

  const refrescar = () => {
    const v = leer();
    mapa.hidden = !v.lugar;
    // Con el sitio exacto del iPhone (y el texto sin cambiar), se busca «lugar, dirección».
    if (v.lugar) mapa.href = urlMapa(existente ? lugarConDireccion({ ...existente, lugar: v.lugar }) : v.lugar);
    caja.querySelector('[data-ayuda-calendario]').textContent = v.conHora
      ? 'Se descarga un archivo para el calendario, con aviso 1 hora antes. También guarda el plan.'
      : 'Se descarga un archivo para el calendario, como evento de todo el día. También guarda el plan.';
  };
  m.querySelector('form')?.addEventListener('input', refrescar);
  m.querySelector('form')?.addEventListener('change', refrescar);
  refrescar();

  caja.querySelector('[data-calendario]').addEventListener('click', () => {
    const v = leer();
    const error = validar(v);
    if (error) {
      const banner = m.querySelector('[data-error]');
      banner.textContent = error;
      banner.hidden = false;
      return;
    }
    const plan = guardarPlan(v);
    const actualizar = yaEnCalendario(plan.id);
    descargarIcs(plan);
    m.close();
    aviso(actualizar
      ? 'Plan guardado. Abrid el archivo descargado: el evento del calendario se actualiza, no se duplica.'
      : 'Plan guardado. Abrid el archivo descargado para añadirlo al calendario.');
  });
}

/** «🎁 Plan sorpresa»: cuándo es, cuándo se desvela y la pista (sin nada que editar). */
function verSorpresa(p) {
  const m = document.getElementById('modal');
  m.innerHTML = `
    <form method="dialog">
      <div class="cabeza"><h3>🎁 Plan sorpresa</h3></div>
      <div class="contenido">
        <p class="nota">Es el ${esc(textoCuandoPlan(p))}. ${esc(p.textoDesvela)}.</p>
        ${p.pistaSorpresa ? `<p class="nota">💡 Pista: ${esc(p.pistaSorpresa)}</p>` : '<p class="nota">No hay pista: tocará esperar.</p>'}
        <button type="submit" class="ancho">Vale</button>
      </div>
    </form>`;
  m.showModal();
}

// ----- Acciones ------------------------------------------------------------------------------

export const acciones = {
  nuevoPlan() { abrirFormularioPlan(null); },
  abrirPlan(el) {
    const p = planes().find((x) => x.id === el.dataset.id);
    // Tapada: NO se abre el formulario (guardar la copia tapada machacaría el plan real).
    if (p?.tapado) verSorpresa(p);
    else if (p) abrirFormularioPlan(p);
  },
  verPlanesPasados() {
    verPasados = !verPasados;
    repintar();
  }
};
