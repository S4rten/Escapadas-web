// ============================================================================
// ITINERARIO DEL VIAJERO (solo espacios de empresa, como ItinerarioViajero.swift):
// herramienta del viaje #/e/{id}/itinerario. Las fechas, vuelos, trenes, dónde se
// duerme y las emergencias (como el itinerario para la familia del iPhone, sin el plan),
// la agenda de cada día con las reuniones, su visado, quién más viaja y los gestores.
// Se crea un PDF A4 (con la ventana de imprimir del navegador), se envía como texto o se copia.
// Sin datos personales: ni pasaporte ni teléfonos que no hayáis escrito vosotros.
// ============================================================================

import { nube, vuelosDe, trenesDe, alojamientosDe, actividadesDe, escapada as buscarEscapada } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, hora, recortado, fechaLarga } from '../util.js';
import { totalDias, fechaParaDia, estadoVisado, unirNombres, normalizarTexto } from '../modelos.js';
import { aviso } from '../ui.js';
import { viajeros, valorVisado } from './visados.js';
import { emergenciasDe } from './destino.js';
import { nombrePais } from './estadisticas.js';
import { ordenPlan } from './proximas.js';

// ----- Texto ---------------------------------------------------------------------------------

const nombre = (id) => nube.miembros.find((m) => m.id === id)?.nombre || (id === sesion.miId ? sesion.miNombre || 'Tú' : 'Sin nombre');

/** «vie, 12 dic» (en la zona indicada: los vuelos, en la de su aeropuerto). */
function dia(fecha, zona) {
  if (!fecha) return '';
  const opciones = { weekday: 'short', day: 'numeric', month: 'short' };
  if (zona) {
    try { return new Intl.DateTimeFormat('es-ES', { ...opciones, timeZone: zona }).format(fecha); } catch { /* zona rara */ }
  }
  return new Intl.DateTimeFormat('es-ES', opciones).format(fecha);
}
const fechaEntera = (f) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }).format(f);
const mismoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** El itinerario «para la familia» del iPhone, sin el plan de cada día. */
function itinerarioBase(e) {
  const lineas = [`${e.icono || '✈️'} ${e.titulo}`];
  const destino = recortado(e.destino);
  if (destino && normalizarTexto(destino) !== normalizarTexto(e.titulo)) lineas.push(`📍 ${destino}`);
  if (mismoDia(e.fechaInicio, e.fechaFin)) lineas.push(`🗓️ ${fechaEntera(e.fechaInicio)}`);
  else lineas.push(`🗓️ Del ${fechaEntera(e.fechaInicio)} al ${fechaEntera(e.fechaFin)} (${totalDias(e)} días)`);

  const vuelos = vuelosDe(e.id);
  if (vuelos.length) {
    lineas.push('', '✈️ Vuelos (hora local de cada aeropuerto)');
    for (const v of vuelos) {
      const desde = v.ciudadOrigen ? `${v.ciudadOrigen} (${v.origen})` : v.origen;
      const hasta = v.ciudadDestino ? `${v.ciudadDestino} (${v.destino})` : v.destino;
      const partes = [`• ${dia(v.fechaHoraSalida, v.zonaSalida)}: ${desde} → ${hasta}`];
      const vuelo = [v.numeroVuelo, v.aerolinea].filter(Boolean).join(' ');
      if (vuelo) partes.push(vuelo);
      partes.push(`sale a las ${hora(v.fechaHoraSalida, v.zonaSalida)} y llega a las ${hora(v.fechaHoraLlegada, v.zonaLlegada)}`);
      lineas.push(partes.join(' · '));
    }
  }

  const trenes = trenesDe(e.id);
  if (trenes.length) {
    lineas.push('', '🚆 Trenes');
    for (const t of trenes) {
      const partes = [`• ${dia(t.fechaHoraSalida)}: ${t.estacionOrigen} → ${t.estacionDestino}`];
      if (t.operadora) partes.push(t.operadora);
      partes.push(`sale a las ${hora(t.fechaHoraSalida)} y llega a las ${hora(t.fechaHoraLlegada)}`);
      lineas.push(partes.join(' · '));
    }
  }

  const alojamientos = alojamientosDe(e.id);
  if (alojamientos.length) {
    lineas.push('', '🏨 Dónde dormimos');
    for (const h of alojamientos) {
      lineas.push(`• ${recortado(h.nombre) || 'Alojamiento'} · del ${dia(h.entrada)} al ${dia(h.salida)}`);
      if (recortado(h.direccion)) lineas.push(`   ${recortado(h.direccion)}`);
    }
  }

  const iso = String(e.paisCodigo || '').toUpperCase();
  const telefono = iso ? emergenciasDe(iso) : null;
  if (telefono) lineas.push('', `🆘 Emergencias en ${iso === 'ES' ? 'España' : nombrePais(iso)}: ${telefono}`);
  return lineas.join('\n');
}

/** Texto del itinerario de un viajero (la primera línea es el título). */
export function itinerarioViajero(e, persona) {
  const lineas = [`Itinerario de ${nombre(persona)}`, '', itinerarioBase(e)];

  // La agenda de cada día, con las reuniones en detalle.
  const dias = [];
  for (let d = 1; d <= Math.max(1, totalDias(e)); d++) {
    const planes = actividadesDe(e.id).filter((a) => a.dia === d).sort(ordenPlan);
    if (!planes.length) continue;
    dias.push('', `Día ${d}, ${fechaLarga(fechaParaDia(e, d))}`);
    for (const a of planes) {
      let linea = '• ';
      if (a.hora && !a.todoElDia) linea += `${hora(a.hora)} `;
      linea += a.esReunion ? `Reunión: ${a.nombreSitio}` : a.nombreSitio;
      dias.push(linea);
      if (recortado(a.direccion)) dias.push(`   📍 ${recortado(a.direccion)}`);
      if (recortado(a.contacto)) dias.push(`   👤 ${recortado(a.contacto)}`);
      if (recortado(a.notas)) dias.push(`   📝 ${recortado(a.notas)}`);
    }
  }
  if (dias.length) lineas.push('', '🗓️ Agenda', ...dias);

  // Su visado y el equipo.
  lineas.push('', `🛂 Visado: ${estadoVisado(valorVisado(e.id, persona)).etiqueta}`);
  const otros = viajeros(e).filter((id) => id !== persona).map(nombre);
  if (otros.length) lineas.push(`👥 También viajan: ${unirNombres(otros)}`);
  const gestores = [...new Set(nube.datos.accesos.filter((a) => nube.espacio.gestores.includes(a.id)).map((a) => nombre(a.miId)))];
  if (gestores.length) lineas.push(`🧭 Gestores de viajes: ${unirNombres(gestores)}`);
  return lineas.join('\n');
}

// ----- Pantalla ------------------------------------------------------------------------------

const elegidos = new Map();     // escapadaId -> persona elegida

/** Por defecto, yo si viajo; si no, el primer viajero. */
function personaDe(e) {
  const lista = viajeros(e);
  const ya = elegidos.get(e.id);
  if (ya && lista.includes(ya)) return ya;
  return lista.includes(sesion.miId) ? sesion.miId : lista[0] || sesion.miId;
}

export function pintar(e) {
  const lista = viajeros(e);
  const persona = personaDe(e);
  const texto = itinerarioViajero(e, persona);
  return `
    <div class="lista">
      <div class="fila">
        <div class="cuerpo"><label for="it-persona">Viajero</label></div>
        <select id="it-persona" class="estrecho" style="width:auto" data-cambio="itinerarioPersona" data-escapada="${esc(e.id)}">
          ${(lista.length ? lista : [persona]).map((id) => `<option value="${esc(id)}" ${id === persona ? 'selected' : ''}>${esc(nombre(id))}${id === sesion.miId ? ' (tú)' : ''}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="acciones">
      <button class="principal" data-accion="itinerarioPdf" data-escapada="${esc(e.id)}">📄 Crear PDF</button>
      <button data-accion="itinerarioEnviar" data-escapada="${esc(e.id)}">📤 Enviar como texto</button>
      <button data-accion="itinerarioCopiar" data-escapada="${esc(e.id)}">📋 Copiar</button>
    </div>
    <div class="tarjeta texto-itinerario" style="white-space:pre-wrap;font-size:15px;line-height:1.45">${esc(texto)}</div>
    <p class="nota">Sin localizadores, asientos ni precios: solo dónde y cuándo. Nunca apuntéis números de pasaporte ni datos personales.</p>`;
}

/** PDF A4: un documento aparte en un marco invisible y la ventana de imprimir («Guardar como PDF»). */
function crearPdf(e, persona) {
  const texto = itinerarioViajero(e, persona);
  const [titulo, ...resto] = texto.split('\n');
  const marco = document.createElement('iframe');
  marco.setAttribute('aria-hidden', 'true');
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.append(marco);
  const doc = marco.contentDocument;
  doc.open();
  doc.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
    <title>${esc(`${titulo} · ${e.titulo}`)}</title>
    <style>
      @page { size: A4; margin: 17mm; }
      body { font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #000; margin: 0; }
      h1 { font-size: 18pt; font-weight: 700; margin: 0 0 6pt; }
      .cuerpo { font-size: 11pt; line-height: 1.4; white-space: pre-wrap; }
    </style></head>
    <body><h1>${esc(titulo)}</h1><div class="cuerpo">${esc(resto.join('\n').replace(/^\n/, ''))}</div></body></html>`);
  doc.close();
  const quitar = () => setTimeout(() => marco.remove(), 1000);
  marco.contentWindow.addEventListener('afterprint', quitar, { once: true });
  setTimeout(() => {
    marco.contentWindow.focus();
    marco.contentWindow.print();
    setTimeout(() => marco.isConnected && marco.remove(), 60000);
  }, 50);
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    aviso('Itinerario copiado');
  } catch {
    aviso('No se pudo copiar: selecciónalo y cópialo a mano');
  }
}

const datos = (el) => {
  const e = buscarEscapada(el.dataset.escapada);
  return e ? [e, personaDe(e)] : [null, null];
};

export const acciones = {
  itinerarioPersona(el) {
    elegidos.set(el.dataset.escapada, el.value);
    window.dispatchEvent(new Event('escapadas:repintar'));
  },
  itinerarioPdf(el) {
    const [e, persona] = datos(el);
    if (e) crearPdf(e, persona);
  },
  async itinerarioEnviar(el) {
    const [e, persona] = datos(el);
    if (!e) return;
    const texto = itinerarioViajero(e, persona);
    // Donde se puede (móvil, Safari, Edge…), la hoja de compartir; si no, se copia.
    if (navigator.share) {
      try {
        await navigator.share({ title: texto.split('\n')[0], text: texto });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    await copiar(texto);
  },
  itinerarioCopiar(el) {
    const [e, persona] = datos(el);
    if (e) copiar(itinerarioViajero(e, persona));
  }
};
