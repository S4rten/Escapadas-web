// ============================================================================
// INICIO («revista»): portada con la foto de la escapada en curso o de la próxima,
// el resto de escapadas en tarjetas con foto, los últimos recuerdos y, al lado,
// la fecha especial, la hucha y la actividad reciente.
// RECUERDOS: las escapadas ya vividas por años, con su valoración.
// ============================================================================

import { nube, actividadesDe } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, fechaLarga, hora, diasEntre } from '../util.js';
import {
  yaVivida, sorpresaOculta, diasHastaInicio, diaDelViaje, totalDias, fechaRevelacion
} from '../modelos.js';
import { htmlPedirEntrada, htmlSolicitudes, abrirFormularioEscapada, textoFechas } from './comunes.js';
import { pedirEntrada, cancelarPeticion } from '../nube.js';
import * as fechas from './fechas.js';
import * as hucha from './hucha.js';
import { htmlFoto, htmlCredito, archivoFoto, colorViaje, tarjetaViaje, cabeceraSeccion } from './revista.js';
import { htmlTiraRecuerdos } from './pasaporte.js';
import * as planes from './planes.js';
import { elegir } from '../ui.js';

const enlace = (e) => `#/e/${encodeURIComponent(e.id)}/plan`;

function proximas() {
  return nube.datos.escapadas.filter((e) => !yaVivida(e)).sort((a, b) => a.fechaInicio - b.fechaInicio);
}

function avisos() {
  let html = '';
  if (nube.estado === 'error' && nube.mensajeError) html += `<div class="banner error">${esc(nube.mensajeError)}</div>`;
  if (!navigator.onLine) html += '<div class="banner info">📴 Sin conexión. Podéis seguir usando la web: los cambios se suben al volver la conexión.</div>';
  html += htmlSolicitudes();
  if (nube.accesoDenegado) html += htmlPedirEntrada('pxPedir', 'pxCancelarPeticion');
  return html ? `<div style="margin-bottom:20px">${html}</div>` : '';
}

export function ordenPlan(a, b) {
  if (!!a.todoElDia !== !!b.todoElDia) return a.todoElDia ? -1 : 1;
  const ha = a.hora ? a.hora.getHours() * 60 + a.hora.getMinutes() : null;
  const hb = b.hora ? b.hora.getHours() * 60 + b.hora.getMinutes() : null;
  if (ha !== null && hb !== null) return ha - hb;
  if (ha !== null) return -1;
  if (hb !== null) return 1;
  return (a.creadaEn || 0) - (b.creadaEn || 0);
}

// ----- Portada ------------------------------------------------------------------------------

/** Portada del viaje en curso: la foto, y los planes de hoy en un panel. */
function portadaEnCurso(e) {
  const dia = diaDelViaje(e, new Date());
  const planes = actividadesDe(e.id).filter((a) => a.dia === dia).sort(ordenPlan);
  const ruta = `#/e/${encodeURIComponent(e.id)}`;
  return `
    <section class="portada ${archivoFoto(e) ? '' : 'sin-foto'}" style="--color:${colorViaje(e)}">
      ${archivoFoto(e) ? htmlFoto(e, 'portada') : `<div class="marca-agua">${esc(e.icono)}</div>`}
      <div class="dentro">
        <div>
          <div class="kicker">Ahora mismo · Día ${dia} de ${totalDias(e)}</div>
          <div class="titular">${esc(e.titulo)}</div>
          <div class="entradilla">${esc(e.destino || '')}${e.destino ? ' · ' : ''}${esc(textoFechas(e))}</div>
          <div class="pildoras">
            <a class="pildora principal" href="${ruta}/plan">📅 El plan de hoy</a>
            <a class="pildora" href="${ruta}/yahoraque">🎲 ¿Y ahora qué?</a>
            <a class="pildora" href="${ruta}/necesito/bano">🆘 Necesito…</a>
          </div>
        </div>
        <div class="panel-cristal">
          <div class="kicker" style="margin-bottom:8px">Hoy</div>
          ${planes.length ? planes.slice(0, 6).map((a) => `
            <div class="linea-hoy ${a.completada ? 'hecha' : ''}">
              <span>${a.todoElDia ? 'Todo' : a.hora ? hora(a.hora) : '·'}</span><span>${esc(a.nombreSitio)}</span>
            </div>`).join('') + (planes.length > 6 ? `<div class="linea-hoy" style="opacity:.75">y ${planes.length - 6} más…</div>` : '')
            : '<div style="opacity:.85">No hay planes para hoy. ¡Día libre!</div>'}
        </div>
      </div>
      ${htmlCredito(e)}
    </section>`;
}

/** Portada de la próxima escapada, con la cuenta atrás. */
function portadaProxima(e) {
  const oculta = sorpresaOculta(e, sesion.miId);
  const dias = diasHastaInicio(e);
  const duracion = totalDias(e);
  const planes = actividadesDe(e.id).length;
  return `
    <section class="portada ${archivoFoto(e) ? '' : 'sin-foto'}" style="--color:${colorViaje(e)}">
      ${archivoFoto(e) ? htmlFoto(e, 'portada') : `<div class="marca-agua">${oculta ? '🎁' : esc(e.icono)}</div>`}
      <div class="dentro">
        <div>
          <div class="kicker">${oculta ? 'Próxima escapada · Sorpresa' : 'Próxima escapada'}</div>
          <div class="titular">${oculta ? 'Plan sorpresa' : esc(e.titulo)}</div>
          <div class="entradilla">${oculta
            ? `Destino secreto hasta el ${esc(fechaLarga(fechaRevelacion(e)))}${e.pistaSorpresa ? ` · Pista: ${esc(e.pistaSorpresa)}` : ''}`
            : `${esc(e.destino || '')}${e.destino ? ' · ' : ''}${esc(textoFechas(e))}`}</div>
          <div class="cuenta">
            <div><b>${dias}</b>${dias === 1 ? 'día para salir' : 'días para salir'}</div>
            <div><b>${duracion}</b>${duracion === 1 ? 'día de viaje' : 'días de viaje'}</div>
            ${oculta ? '' : `<div><b>${planes}</b>${planes === 1 ? 'plan' : 'planes'}</div>`}
          </div>
          <div class="pildoras"><a class="pildora principal" href="${enlace(e)}">Abrir la escapada ›</a></div>
        </div>
      </div>
      ${htmlCredito(e)}
    </section>`;
}

function portadaVacia() {
  return `
    <section class="portada sin-foto" style="--color:#ff6b4a">
      <div class="marca-agua">✈️</div>
      <div class="dentro">
        <div>
          <div class="kicker">Nuestras escapadas</div>
          <div class="titular">¿Cuál será la próxima?</div>
          <div class="entradilla">Añadid vuestro próximo viaje o plan de fin de semana.</div>
          <div class="pildoras"><button class="pildora principal" data-accion="nuevaEscapada">＋ Crear una escapada</button></div>
        </div>
      </div>
    </section>`;
}

// ----- Inicio -------------------------------------------------------------------------------

export function pintar() {
  const lista = proximas();
  const enCurso = lista.find((e) => diaDelViaje(e, new Date()) !== null && !sorpresaOculta(e, sesion.miId));
  const restantes = lista.filter((e) => e.id !== enCurso?.id);

  let html = '';
  if (!nube.escapadasCargadas && !nube.accesoDenegado) return avisos() + '<div class="cargando">Conectando…</div>';
  if (nube.accesoDenegado) return `<div class="lectura">${avisos()}</div>`;

  // Escapadas y planes de un día juntos, por fecha (como en el iPhone). El viaje en
  // curso ya sale en la portada: no se repite debajo.
  const linea = planes.ordenarLinea(restantes);
  let corte = linea.findIndex((x) => x.escapada);
  if (corte < 0) corte = linea.length;
  // Sin viaje en curso: los planes que van antes de la próxima escapada, arriba del
  // todo; luego la portada de esa escapada; y el resto, en «En el horizonte».
  const planesAntes = enCurso ? [] : linea.slice(0, corte);
  const primera = enCurso ? null : linea[corte]?.escapada || null;
  const otras = enCurso ? linea : linea.slice(corte + 1);

  if (planesAntes.length) {
    html += `<div class="planes-arriba">
        <div class="kicker-planes">${primera ? 'Antes de la próxima escapada' : 'Próximos planes'}</div>
        <div class="lista">${planesAntes.map((x) => planes.fila(x.plan)).join('')}</div>
      </div>`;
  }
  if (enCurso) html += portadaEnCurso(enCurso);
  else if (primera) html += portadaProxima(primera);
  else if (!planesAntes.length) html += portadaVacia();   // solo planes: no se dice «Sin escapadas»
  html += `<div style="height:8px"></div>${avisos()}`;

  const vividas = nube.datos.escapadas.filter(yaVivida).sort((a, b) => b.fechaInicio - a.fechaInicio).slice(0, 3);
  const hayEscapadas = otras.some((x) => x.escapada);
  const hayPlanes = otras.some((x) => x.plan);

  html += '<div class="inicio"><div>';
  // El «＋» pregunta qué añadir: una escapada o un plan de un día (como en el iPhone).
  html += cabeceraSeccion('En el horizonte',
    hayEscapadas && hayPlanes ? 'Lo que viene' : hayEscapadas ? 'Próximas escapadas' : hayPlanes ? 'Próximos planes' : 'Nada más en el horizonte',
    '<button class="principal" data-accion="nuevoQue">＋ Añadir</button>');
  if (otras.length) {
    // En orden de fecha: las escapadas seguidas van en tarjetas; los planes, en filas.
    const grupos = [];
    for (const x of otras) {
      const tipo = x.escapada ? 'escapada' : 'plan';
      if (grupos.at(-1)?.tipo === tipo) grupos.at(-1).items.push(x);
      else grupos.push({ tipo, items: [x] });
    }
    html += `<div class="horizonte-mixto">${grupos.map((g) => g.tipo === 'escapada'
      ? `<div class="rejilla">${g.items.map((x) => tarjetaViaje(x.escapada)).join('')}</div>`
      : `<div class="lista">${g.items.map((x) => planes.fila(x.plan)).join('')}</div>`).join('')}</div>`;
  } else if (primera || enCurso || !planesAntes.length) {   // solo planes: sin este aviso
    html += `<div class="tarjeta vacio-grande"><div class="emoji">🧭</div><h3>¿Y después?</h3>
        <p class="nota">Apuntad la siguiente escapada, aunque solo sea una idea, o mirad la lista de deseos.</p>
        <div class="acciones" style="justify-content:center"><a class="boton" href="#/deseos">⭐️ Ver los deseos</a><a class="boton" href="#/calendario">📅 Abrir el calendario</a></div></div>`;
  }

  // Planes de un día ya pasados: plegados al final (planes.js).
  html += planes.htmlPasados();

  if (vividas.length) {
    html += cabeceraSeccion('Recuerdos', 'Lo último que vivisteis', '<a class="boton" href="#/recuerdos">Ver todos ›</a>');
    html += `<div class="rejilla">${vividas.map((e) => tarjetaViaje(e, { recuerdo: true })).join('')}</div>`;
  }
  html += '</div>';

  // Columna lateral: fecha especial, hucha y actividad reciente.
  html += `<aside class="lateral">
      ${fechas.htmlTarjeta()}
      ${hucha.htmlTarjeta()}
      ${novedades()}
    </aside></div>`;
  return html;
}

/** Lo último que ha hecho cada uno (Actividad reciente). */
function novedades() {
  const lista = [...nube.datos.novedades].sort((a, b) => (b.fecha || 0) - (a.fecha || 0)).slice(0, 8);
  if (!lista.length) return '';
  const hace = (f) => {
    const d = diasEntre(f, new Date());
    if (d === 0) return `hoy ${hora(f)}`;
    if (d === 1) return 'ayer';
    return `hace ${d} días`;
  };
  return `<div class="titulo-lateral">Actividad reciente</div><div class="lista">${lista.map((n) => {
    const quien = n.autorId === sesion.miId ? 'Tú' : (nube.miembros.find((m) => m.id === n.autorId)?.nombre || 'Tu pareja');
    return `<div class="fila"><div class="icono">${esc(n.icono)}</div>
      <div class="cuerpo"><div class="titulo" style="font-size:14px">${esc(quien)} ${esc(n.texto)}</div><div class="sub">${esc(hace(n.fecha))}</div></div></div>`;
  }).join('')}</div>`;
}

// ----- Recuerdos ----------------------------------------------------------------------------

export function pintarRecuerdos() {
  const vividas = nube.datos.escapadas.filter(yaVivida).sort((a, b) => b.fechaInicio - a.fechaInicio);
  let html = cabeceraSeccion('Recuerdos', 'Lo que ya habéis vivido', `${vividas.length ? '<a class="boton" href="#/anuario">📖 Vuestro año</a> ' : ''}<a class="boton" href="#/estadisticas">📊 Estadísticas</a>`, { primera: true });
  if (!nube.escapadasCargadas) return html + '<div class="cargando">Conectando…</div>';
  if (!vividas.length) {
    return html + '<div class="tarjeta vacio-grande"><div class="emoji">📷</div><h3>Aún no hay recuerdos</h3><p class="nota">Cuando terminéis vuestra primera escapada, aparecerá aquí.</p></div>';
  }
  // El pasaporte de sellos (pasaporte.js).
  html += htmlTiraRecuerdos();
  const porAno = {};
  for (const e of vividas) (porAno[e.fechaInicio.getFullYear()] ||= []).push(e);
  for (const ano of Object.keys(porAno).sort((a, b) => b - a)) {
    html += `<div class="ano-recuerdos"><b>${ano}</b><span class="nota" style="margin:0">${porAno[ano].length} ${porAno[ano].length === 1 ? 'escapada' : 'escapadas'}</span></div>
      <div class="rejilla">${porAno[ano].map((e) => tarjetaViaje(e, { recuerdo: true })).join('')}</div>`;
  }
  return html;
}

export const acciones = {
  abrir(el) { location.hash = el.dataset.href; },
  nuevaEscapada() {
    abrirFormularioEscapada(null, (id) => { location.hash = `#/e/${encodeURIComponent(id)}/plan`; });
  },
  async nuevoQue() {
    const que = await elegir({
      titulo: '¿Qué queréis añadir?',
      opciones: [
        { texto: '🗺️ Nueva escapada', valor: 'escapada' },
        { texto: '🎭 Nuevo plan de un día', valor: 'plan' }
      ]
    });
    // Se abre después de cerrar la ventana de elegir (es la misma ventana).
    if (que === 'escapada') setTimeout(() => acciones.nuevaEscapada(), 0);
    if (que === 'plan') setTimeout(() => planes.abrirFormularioPlan(null), 0);
  },
  pxPedir() { pedirEntrada(sesion.codigo, sesion.miId, sesion.miNombre, true); },
  pxCancelarPeticion() { cancelarPeticion(sesion.codigo); }
};
