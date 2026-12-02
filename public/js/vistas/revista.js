// ============================================================================
// PIEZAS DE LA «REVISTA» (rediseño para ordenador): fotos de los destinos,
// tarjetas de viaje con foto, el estado de cada escapada y los colores de cada
// viaje y de cada día. Las sorpresas ocultas nunca llevan foto (se vería el destino).
// ============================================================================

import { esc } from '../util.js';
import { sesion } from '../sesion.js';
import { sorpresaOculta, yaVivida, diaDelViaje, totalDias, diasHastaInicio, mediaValoracion } from '../modelos.js';
import { fotoDe, urlFoto, paginaFoto } from '../fotos.js';
import { textoFechas } from './comunes.js';

// ----- Colores ------------------------------------------------------------------------------

const PALETA = ['#ff6b4a', '#2f80ed', '#27ae60', '#9b51e0', '#f2994a', '#e0457b', '#00a3a3', '#8d6e63'];
const COLORES_DIA = ['#ff6b4a', '#2f80ed', '#27ae60', '#9b51e0', '#f2994a', '#e0457b', '#00a3a3', '#c79100', '#5c6bc0', '#8d6e63'];

/** Color fijo de cada escapada (el mismo en el calendario, las portadas y las tarjetas). */
export function colorViaje(e) {
  let h = 0;
  for (const c of String(e.id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

/** Color de cada día del viaje (horario, mapa y línea de tiempo). */
export const colorDia = (d) => COLORES_DIA[(Math.max(1, d) - 1) % COLORES_DIA.length];

// ----- Estado ---------------------------------------------------------------------------------

/** "Faltan 12 días", "Día 2 de 5", "Ya vivida"… y si está en curso. */
export function estadoViaje(e) {
  if (yaVivida(e)) return { texto: 'Ya vivida', enCurso: false };
  const dia = diaDelViaje(e, new Date());
  if (dia) return { texto: `Día ${dia} de ${totalDias(e)}`, enCurso: true };
  const d = diasHastaInicio(e);
  return { texto: d === 0 ? 'Empieza hoy' : d === 1 ? 'Empieza mañana' : `Faltan ${d} días`, enCurso: false };
}

/** "★★★★☆ 4,2" (o '' si no tiene valoración). */
export function htmlEstrellas(e) {
  const media = mediaValoracion(e.valoracion);
  if (!media) return '';
  const llenas = Math.round(media);
  return `<div class="estrellas">${'★'.repeat(llenas)}${'☆'.repeat(5 - llenas)} <span style="color:var(--secundario)">${media.toFixed(1).replace('.', ',')}</span></div>`;
}

// ----- Fotos ----------------------------------------------------------------------------------

/** El archivo de la foto de la escapada, '' si no tiene (o es sorpresa), null si se está buscando. */
export function archivoFoto(e) {
  if (sorpresaOculta(e, sesion.miId) || !(e.destino || '').trim()) return '';
  return fotoDe(e);
}

/**
 * La foto del destino (o un fondo de color con el icono mientras llega o si no hay).
 * tamano: 'tarjeta' (hasta 960 px) o 'portada' (hasta 1920 px).
 */
export function htmlFoto(e, tamano = 'tarjeta') {
  const archivo = archivoFoto(e);
  const oculta = sorpresaOculta(e, sesion.miId);
  if (!archivo) {
    return `<div class="foto foto-vacia ${archivo === null ? 'esperando' : ''}" style="--color:${colorViaje(e)}">${oculta ? '🎁' : esc(e.icono || '✈️')}</div>`;
  }
  const anchos = tamano === 'portada' ? [1280, 1920] : [500, 960];
  const tamanos = tamano === 'portada' ? '100vw' : '(max-width: 720px) 100vw, 420px';
  return `<img class="foto" src="${esc(urlFoto(archivo, anchos[0]))}"
    srcset="${anchos.map((a) => `${esc(urlFoto(archivo, a))} ${a}w`).join(', ')}" sizes="${tamanos}"
    alt="${esc(e.destino || '')}" loading="${tamano === 'portada' ? 'eager' : 'lazy'}" decoding="async">`;
}

/** Enlace pequeño al autor y la licencia de la foto (en Wikimedia Commons). */
export function htmlCredito(e) {
  const archivo = archivoFoto(e);
  return archivo
    ? `<a class="credito" href="${esc(paginaFoto(archivo))}" target="_blank" rel="noopener noreferrer" title="Autor y licencia de la foto">Foto: Wikimedia Commons</a>`
    : '';
}

// ----- Tarjeta de viaje -------------------------------------------------------------------------

/** Tarjeta con la foto del destino. Con `recuerdo`, la valoración y el momento favorito. */
export function tarjetaViaje(e, { recuerdo = false } = {}) {
  const oculta = sorpresaOculta(e, sesion.miId);
  const estado = estadoViaje(e);
  const dias = totalDias(e);
  const cita = recuerdo && e.momentoFavorito ? `<div class="tv-cita">«${esc(e.momentoFavorito)}»</div>` : '';
  return `
    <a class="tarjeta-viaje" href="#/e/${encodeURIComponent(e.id)}/plan">
      <div class="tv-foto">
        ${htmlFoto(e)}
        ${recuerdo ? '' : `<span class="tv-estado ${estado.enCurso ? 'en-curso' : ''}">${esc(estado.texto)}</span>`}
      </div>
      <div class="tv-cuerpo">
        <div class="kicker" style="color:${colorViaje(e)}">${esc(textoFechas(e))}</div>
        <div class="tv-titulo">${oculta ? '🎁 Plan sorpresa' : `${esc(e.icono)} ${esc(e.titulo)}`}</div>
        <div class="tv-sub">${oculta ? `Destino secreto${e.pistaSorpresa ? ` · Pista: ${esc(e.pistaSorpresa)}` : ''}` : esc(e.destino || '')}${oculta || !e.destino ? '' : ' · '}${oculta ? '' : `${dias} ${dias === 1 ? 'día' : 'días'}`}</div>
        ${recuerdo ? htmlEstrellas(e) + cita : ''}
      </div>
    </a>`;
}

/** Cabecera de sección: antetítulo, título y algo a la derecha (un botón, un enlace…). */
export function cabeceraSeccion(antetitulo, titulo, derecha = '', { primera = false, nota = '' } = {}) {
  return `
    <header class="seccion-cabeza ${primera ? 'primera' : ''}">
      <div>
        <div class="kicker">${esc(antetitulo)}</div>
        <h2>${esc(titulo)}</h2>
        ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
      </div>
      ${derecha ? `<div class="acciones" style="margin:0">${derecha}</div>` : ''}
    </header>`;
}
