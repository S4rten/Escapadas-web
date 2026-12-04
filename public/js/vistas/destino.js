// ============================================================================
// FICHA DEL PAÍS Y GUÍA DEL DESTINO (pestaña Lista), como FichaPais.swift y
// GuiaWikivoyage.swift. La ficha va dentro de la web (enchufes, emergencias,
// conducción, propinas y documentación para viajar desde España).
// ============================================================================

import { ideasDe, guardar } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, fechaCorta } from '../util.js';
import { yaVivida, fechaParaDia, nuevaIdea, normalizarTexto } from '../modelos.js';
import { guias, claveGuia, guiaDe, cargarGuia } from '../wikivoyage.js';
import { cargarFestivos, festivosDelViaje, nombreFestivo, esRegional } from '../festivos.js';
import { nombrePais, bandera } from './estadisticas.js';

const abiertas = new Set();            // "ficha-<id>" / "guia-<id>" desplegadas
const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));

// ----- Datos de cada país (los mismos que en el iPhone) ----------------------------------------

const UE = 'DNI o pasaporte en vigor. Sin visado.';
const p = (enchufes, voltios, emergencias, izquierda, propina, documentos, extra = '') =>
  ({ enchufes, voltios, emergencias, izquierda, propina, documentos, extra });

const FICHAS = {
  // Europa
  FR: p(['C', 'E'], 230, '112', false, 'El servicio va incluido; se suele redondear o dejar 1–2 €.', UE),
  IT: p(['C', 'F', 'L'], 230, '112', false, 'No es obligatoria; ojo al «coperto» (cubierto) que ya viene en la cuenta.', UE, 'Algunas ciudades cobran tasa turística en el hotel.'),
  PT: p(['C', 'F'], 230, '112', false, 'Opcional; un 5–10 % si os han tratado bien.', UE),
  DE: p(['C', 'F'], 230, '112', false, 'Se redondea o se deja un 5–10 % al pagar (se dice el total al camarero).', UE),
  GB: p(['G'], 230, '999 (o 112)', true, '10–12,5 % si no viene ya como «service charge».', 'Pasaporte (el DNI no vale) y autorización ETA solicitada antes del viaje.'),
  IE: p(['G'], 230, '112 o 999', true, 'Un 10 % en restaurantes si no está incluido.', UE),
  NL: p(['C', 'F'], 230, '112', false, 'Se redondea; un 5–10 % en restaurantes.', UE),
  BE: p(['C', 'E'], 230, '112', false, 'El servicio va incluido; redondear es suficiente.', UE),
  LU: p(['C', 'F'], 230, '112', false, 'Incluida; se redondea.', UE),
  CH: p(['C', 'J'], 230, '112', false, 'Incluida en el precio; se redondea.', UE, 'Enchufe tipo J: los planos (C) entran, los gordos (F) no.'),
  AT: p(['C', 'F'], 230, '112', false, 'Un 5–10 %, redondeando al pagar.', UE, 'Para autopistas hace falta la viñeta (vignette).'),
  GR: p(['C', 'F'], 230, '112', false, 'Un 5–10 % o redondear.', UE),
  HR: p(['C', 'F'], 230, '112', false, 'Un 10 % en restaurantes.', UE),
  CZ: p(['C', 'E'], 230, '112', false, 'Un 10 %, redondeando al pagar.', UE),
  HU: p(['C', 'F'], 230, '112', false, '10–15 %; mirad si ya viene como «szervizdíj».', UE),
  PL: p(['C', 'E'], 230, '112', false, 'Un 10 % en restaurantes.', UE),
  DK: p(['C', 'E', 'F', 'K'], 230, '112', false, 'Incluida; no se espera más.', UE),
  SE: p(['C', 'F'], 230, '112', false, 'Opcional; se redondea.', UE, 'Casi todo se paga con tarjeta.'),
  NO: p(['C', 'F'], 230, '112', false, 'Opcional; se redondea.', UE, 'Casi todo se paga con tarjeta.'),
  FI: p(['C', 'F'], 230, '112', false, 'No se espera.', UE),
  IS: p(['C', 'F'], 230, '112', false, 'Incluida; no se espera.', UE),
  MT: p(['G'], 230, '112', true, 'Un 5–10 %.', UE),
  CY: p(['G'], 230, '112', true, 'Un 10 % si no está incluido.', UE),
  AD: p(['C', 'F'], 230, '112', false, 'Como en España.', 'DNI o pasaporte en vigor.'),
  TR: p(['C', 'F'], 230, '112', false, 'Un 5–10 % en restaurantes.', 'Pasaporte recomendado (el DNI se suele aceptar). Sin visado hasta 90 días.'),
  // África y Oriente Medio
  MA: p(['C', 'E'], 220, '19 policía · 15 ambulancia', false, 'Muy habitual: un 10 % y monedas por pequeños servicios.', 'Pasaporte en vigor. Sin visado hasta 90 días.'),
  EG: p(['C', 'F'], 220, '122 policía · 123 ambulancia', false, 'Imprescindible (bakshish) en casi todo: llevad billetes pequeños.', 'Pasaporte (6 meses de validez) y visado (en el aeropuerto o e-Visa).'),
  AE: p(['G'], 230, '999', false, 'Un 10 % si no está incluido.', 'Pasaporte (6 meses de validez). Sin visado.'),
  // América
  US: p(['A', 'B'], 120, '911', false, 'Casi obligatoria: 18–20 % en restaurantes; los precios no llevan impuestos.', 'Pasaporte y ESTA aprobada antes de volar.'),
  CA: p(['A', 'B'], 120, '911', false, '15–20 % en restaurantes.', 'Pasaporte y eTA si llegáis en avión.'),
  MX: p(['A', 'B'], 127, '911', false, '10–15 % en restaurantes.', 'Pasaporte (6 meses de validez). Sin visado.'),
  CU: p(['A', 'B', 'C', 'L'], 110, '106 policía · 104 ambulancia', false, 'Muy agradecida: un 10 %.', "Pasaporte, visado de turista y formulario D'Viajeros."),
  DO: p(['A', 'B'], 120, '911', false, 'Suele venir un 10 % incluido; se añade algo más.', 'Pasaporte y formulario e-Ticket (entrada y salida).'),
  CR: p(['A', 'B'], 120, '911', false, 'El 10 % suele venir incluido.', 'Pasaporte (con billete de salida). Sin visado.'),
  CO: p(['A', 'B'], 110, '123', false, 'Os preguntarán si incluir el 10 % «voluntario».', 'Pasaporte y formulario Check-MIG antes de volar.'),
  PE: p(['A', 'C'], 220, '105 policía · 116 bomberos', false, 'Un 10 % en restaurantes.', 'Pasaporte (6 meses de validez). Sin visado.'),
  AR: p(['C', 'I'], 220, '911', false, 'Un 10 % en restaurantes.', 'Pasaporte. Sin visado.'),
  BR: p(['C', 'N'], 220, '190 policía · 192 ambulancia', false, 'El 10 % suele venir incluido.', 'Pasaporte (6 meses de validez). Sin visado.', 'El voltaje cambia según la ciudad (127 o 220 V).'),
  CL: p(['C', 'L'], 220, '133 policía · 131 ambulancia', false, 'Os preguntarán si incluir el 10 %.', 'Pasaporte. Sin visado.'),
  // Asia y Oceanía
  JP: p(['A', 'B'], 100, '110 policía · 119 ambulancia', true, 'No se deja: puede resultar hasta incómodo.', 'Pasaporte. Sin visado hasta 90 días.', 'Llevad efectivo: hay sitios que no aceptan tarjeta.'),
  KR: p(['C', 'F'], 220, '112 policía · 119 ambulancia', false, 'No se deja.', 'Pasaporte; comprobad si toca pedir la K-ETA.'),
  CN: p(['A', 'C', 'I'], 220, '110 policía · 120 ambulancia', false, 'No se deja.', 'Pasaporte; exención de visado para estancias cortas (comprobad que sigue vigente).', 'Google, WhatsApp e Instagram no funcionan sin VPN.'),
  TH: p(['A', 'B', 'C', 'O'], 220, '191 policía · 1669 ambulancia', true, 'Se redondea; un 10 % en sitios turísticos.', 'Pasaporte (6 meses de validez) y tarjeta digital de llegada (TDAC).'),
  VN: p(['A', 'C'], 220, '113 policía · 115 ambulancia', false, 'Opcional; muy agradecida.', 'Pasaporte; sin visado para estancias cortas (si no, e-Visa).'),
  ID: p(['C', 'F'], 230, '112', true, 'Un 5–10 % si no viene el «service».', 'Pasaporte (6 meses de validez) y visado a la llegada o e-VOA.', 'Bali cobra una tasa turística al llegar.'),
  SG: p(['G'], 230, '999 policía · 995 ambulancia', true, 'Ya viene un 10 % de servicio.', 'Pasaporte y SG Arrival Card (3 días antes).'),
  IN: p(['C', 'D', 'M'], 230, '112', true, 'Un 10 % en restaurantes.', 'Pasaporte y e-Visa antes de volar.'),
  MV: p(['D', 'G'], 230, '119 policía · 102 ambulancia', true, 'Suele venir un 10 % incluido.', 'Pasaporte y formulario IMUGA antes de volar.'),
  AU: p(['I'], 230, '000', true, 'No se espera.', 'Pasaporte y eVisitor antes de volar.'),
  NZ: p(['I'], 230, '111', true, 'No se espera.', 'Pasaporte y NZeTA antes de volar.')
};

/** En España se usan C y F: con estos tipos no hace falta adaptador. */
/** Teléfono de emergencias de un país (en España, el 112), o null si no tenemos su ficha. */
export const emergenciasDe = (iso) => {
  const codigo = String(iso || '').toUpperCase();
  return codigo === 'ES' ? '112' : FICHAS[codigo]?.emergencias || null;
};

const necesitaAdaptador = (info) => !info.enchufes.some((t) => ['C', 'E', 'F'].includes(t));

function resumen(info) {
  const partes = [necesitaAdaptador(info) ? '🔌 Necesitáis adaptador' : '🔌 Sin adaptador'];
  if (info.izquierda) partes.push('🚗 Por la izquierda');
  partes.push(`🆘 ${info.emergencias}`);
  return partes.join(' · ');
}

const dato = (icono, titulo, texto) => `
  <div class="fila" style="align-items:flex-start">
    <div class="icono">${icono}</div>
    <div class="cuerpo"><div class="sub" style="font-weight:600">${esc(titulo)}</div><div class="texto-guia">${esc(texto)}</div></div>
  </div>`;

function htmlFicha(e) {
  const iso = (e.paisCodigo || '').toUpperCase();
  if (!iso || iso === 'ES') return '';
  if (!yaVivida(e)) cargarFestivos(e);
  const info = FICHAS[iso];
  const abierta = abiertas.has(`ficha-${e.id}`);
  let cuerpo = '';
  if (abierta) {
    const festivos = festivosDelViaje(e);
    if (festivos.length) {
      cuerpo += dato('🎉', 'Festivos durante el viaje', festivos.map(({ dia, festivo }) =>
        `Día ${dia} (${fechaCorta(fechaParaDia(e, dia))}): ${nombreFestivo(festivo)}${esRegional(festivo) ? ' · regional' : ''}`).join('\n'));
    }
    if (info) {
      cuerpo += dato('🔌', 'Enchufes', `Tipo ${info.enchufes.join(', ')} · ${info.voltios} V\n`
        + (necesitaAdaptador(info) ? 'Necesitáis adaptador: los enchufes de España no entran.' : 'Vuestros cargadores entran sin adaptador.')
        + (info.voltios < 200 ? `\nOjo: con ${info.voltios} V los móviles cargan bien, pero secadores y planchas de pelo españolas no funcionan bien.` : ''));
      cuerpo += dato('🆘', 'Emergencias', info.emergencias);
      cuerpo += dato('🚗', 'Conducción', info.izquierda ? 'Se conduce por la IZQUIERDA. Mirad primero a la derecha al cruzar.' : 'Por la derecha, como en España.');
      cuerpo += dato('💶', 'Propina', info.propina);
      cuerpo += dato('🛂', 'Documentación', info.documentos);
      if (info.extra) cuerpo += dato('💡', 'A tener en cuenta', info.extra);
    } else {
      cuerpo += '<div class="fila vacia">Aún no tenemos la ficha de este país. Consultad las recomendaciones de viaje de exteriores.gob.es.</div>';
    }
    cuerpo += `<div class="fila"><a href="https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Recomendaciones-de-viaje.aspx" target="_blank" rel="noopener noreferrer">🛂 Recomendaciones de viaje de Exteriores ↗</a></div>`;
  }
  return `
    <div class="lista">
      <div class="fila pulsable" data-accion="desplegar" data-clave="ficha-${esc(e.id)}">
        <div class="icono">${bandera(iso)}</div>
        <div class="cuerpo">
          <div class="titulo" style="font-weight:600">Ficha de ${esc(nombrePais(iso))}</div>
          ${info ? `<div class="sub">${esc(resumen(info))}</div>` : ''}
        </div>
        <span class="sub">${abierta ? '▲' : '▼'}</span>
      </div>
      ${cuerpo}
    </div>
    ${abierta ? '<p class="nota">Para viajeros con nacionalidad española. Los requisitos cambian: comprobadlos antes en exteriores.gob.es › Recomendaciones de viaje.</p>' : ''}`;
}

// ----- Guía de Wikivoyage --------------------------------------------------------------------

function estaEnIdeas(e, nombre) {
  const s = normalizarTexto(nombre);
  return ideasDe(e.id).some((i) => normalizarTexto(i.texto).includes(s));
}

function listaParaIdeas(e, titulo, nombres, prefijo) {
  if (!nombres?.length) return '';
  return `<div class="fila"><div class="cuerpo sub" style="font-weight:600">${esc(titulo)}</div></div>`
    + nombres.map((n) => {
      const ya = estaEnIdeas(e, n);
      return `<div class="fila"><div class="cuerpo">${esc(n)}</div>
        ${ya ? '<span title="Ya está en vuestras ideas" style="color:var(--verde)">✓</span>'
          : `<button class="mini" data-accion="guiaAIdeas" data-escapada="${esc(e.id)}" data-texto="${esc(`${prefijo}${n}`)}" title="Pasar a vuestras ideas">＋</button>`}
      </div>`;
    }).join('');
}

function htmlGuia(e) {
  const destino = (e.destino || '').trim();
  if (!destino) return '';
  const clave = claveGuia(destino);
  if (!yaVivida(e)) cargarGuia(destino);
  const abierta = abiertas.has(`guia-${e.id}`);
  const g = guiaDe(destino);
  let cuerpo = '';
  if (abierta) {
    if (g) {
      if (g.llegar) cuerpo += dato('✈️', `Del aeropuerto al centro${g.llegarEnIngles ? ' (en inglés)' : ''}`, g.llegar);
      cuerpo += listaParaIdeas(e, `📍 Qué ver${g.verEnIngles ? ' (nombres en inglés)' : ''} · ＋ lo pasa a vuestras ideas`, g.ver, '📍 ');
      const enIngles = g.comidaEnIngles ? ' (en inglés)' : '';
      if (g.cocina) cuerpo += dato('🥘', `La cocina de aquí${enIngles}`, g.cocina);
      cuerpo += listaParaIdeas(e, `😋 Platos típicos${enIngles}`, g.platos, '😋 Probar ');
      cuerpo += listaParaIdeas(e, `🍽️ Dónde comer${enIngles}`, g.comer, '🍽️ Comer en ');
      cuerpo += listaParaIdeas(e, `🍷 Dónde tomar algo${enIngles}`, g.beber, '🍷 Tomar algo en ');
      if (g.url) cuerpo += `<div class="fila"><a href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">📖 Abrir la guía completa en Wikivoyage ↗</a></div>`;
    } else if (guias.consultando.has(clave)) {
      cuerpo = '<div class="fila vacia">Buscando la guía en Wikivoyage…</div>';
    } else {
      cuerpo = `<div class="fila"><div class="cuerpo sub">${guias.sinGuia.has(clave) ? `No hay guía de «${esc(destino)}» en Wikivoyage.` : 'La guía aún no se ha cargado.'}</div>
        <button class="mini" data-accion="buscarGuia" data-destino="${esc(destino)}">Buscar otra vez</button></div>`;
    }
  }
  return `
    <div class="lista">
      <div class="fila pulsable" data-accion="desplegar" data-clave="guia-${esc(e.id)}">
        <div class="icono">📖</div>
        <div class="cuerpo">
          <div class="titulo" style="font-weight:600">Guía de ${esc(destino)}</div>
          <div class="sub">Del aeropuerto al centro, qué ver y qué comer · Wikivoyage</div>
        </div>
        <span class="sub">${abierta ? '▲' : '▼'}</span>
      </div>
      ${cuerpo}
    </div>
    ${abierta ? '<p class="nota">Textos de Wikivoyage (licencia CC BY-SA), escritos por viajeros: pueden no estar al día.</p>' : ''}`;
}

/** Ficha del país y guía, arriba de la pestaña Lista. */
export function pintar(e) {
  const html = htmlFicha(e) + htmlGuia(e);
  return html ? `<h2>🧭 El destino</h2>${html}` : '';
}

export const acciones = {
  desplegar(el) {
    const clave = el.dataset.clave;
    if (abiertas.has(clave)) abiertas.delete(clave);
    else abiertas.add(clave);
    repintar();
  },
  guiaAIdeas(el) {
    guardar('ideas', nuevaIdea(el.dataset.escapada, el.dataset.texto, sesion.miId));
  },
  buscarGuia(el) { cargarGuia(el.dataset.destino, true); }
};
