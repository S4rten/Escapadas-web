// ============================================================================
// PASAPORTE DE SELLOS, ¡SELLO CONSEGUIDO! Y VUESTRO AÑO EN ESCAPADAS
// (como PasaporteSellos.swift, SelloConseguido.swift y AnoEnEscapadas.swift).
//  · #/pasaporte      Todos los sellos conseguidos, en orden de viaje («×2» si repetisteis).
//  · #/anuario[/AAAA] El anuario: portada 1080 × 1920 con el año, los números y los sellos.
//  · Al terminar una escapada, la primera vez que abrís la web cae su sello con una
//    onda de tinta. Se apunta en este navegador (cada iPhone y cada navegador, una vez).
// Nunca cuenta sorpresas que aún están ocultas para ti. Nada se sube a ningún sitio.
// ============================================================================

import { nube, retosDe, gastosDe } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, diasEntre } from '../util.js';
import { yaVivida, sorpresaOculta, totalDias, fechaParaDia, mediaValoracion } from '../modelos.js';
import {
  selloDe, selloDeMuestra, svgSello, imagenSello, sellosPasaporte, ciudadesQueFaltan, CIUDADES, colorTinta,
  descripcionSello
} from '../sellos.js';
import { cabeceraSeccion } from './revista.js';
import { imprimirImagen, compartirImagen, formatoActual, herramientasDibujo } from './revistaViaje.js';
import { planesPasadosDelAno, listaPlanesPasadosDelAno } from './planes.js';
import { archivoFoto } from './revista.js';
import { dibujarAnoAncho, diasPorMes } from './anuarioAncho.js';
import { abrirPaseAno, contar } from './paseAno.js';

const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));
const visibles = () => nube.datos.escapadas.filter((e) => !sorpresaOculta(e, sesion.miId));
const enlaceViaje = (e) => `#/e/${encodeURIComponent(e.id)}/plan`;
let verFaltan = false;

// ----- Pasaporte -----------------------------------------------------------------------------

export function pintarPasaporte() {
  let html = cabeceraSeccion('Recuerdos', 'Pasaporte de sellos', '<a class="boton" href="#/recuerdos">‹ Recuerdos</a>', { primera: true });
  if (!nube.escapadasCargadas) return html + '<div class="cargando">Conectando…</div>';
  const lista = sellosPasaporte(visibles(), yaVivida);

  if (!lista.length) {
    html += '<div class="tarjeta vacio-grande"><div class="emoji">🛂</div><h3>Aún no hay sellos</h3><p class="nota">Cuando termine una escapada, su sello aparecerá aquí.</p></div>';
  } else {
    const total = CIUDADES.length;
    const deCatalogo = lista.filter((x) => x.sello.clave.startsWith('ciudad-')).length;
    const paises = new Set(lista.map((x) => String(x.escapadas[0].paisCodigo || '').trim().toUpperCase()).filter(Boolean)).size;
    // Lo que leen los lectores de pantalla (las mismas frases que VoiceOver en el iPhone).
    const frase = `${lista.length} ${lista.length === 1 ? 'sello' : 'sellos'}${paises ? ` de ${paises} ${paises === 1 ? 'país' : 'países'}` : ''}. ${deCatalogo} de ${total} ciudades del catálogo.`;
    html += `
      <div class="pasaporte-resumen" role="group" aria-label="${esc(frase)}">
        <div><b class="cifra" style="color:var(--acento)">${lista.length}</b> <span style="font-weight:600">${lista.length === 1 ? 'sello' : 'sellos'}</span></div>
        ${paises ? `<span class="nota" style="margin:0;font-weight:600">${paises === 1 ? '1 país' : `${paises} países`}</span>` : ''}
      </div>
      <div class="barra-progreso" style="height:6px"><div style="width:${((deCatalogo / total) * 100).toFixed(1)}%;background:var(--acento)"></div></div>
      <p class="nota" style="margin-top:2px">${deCatalogo} de ${total} ciudades del catálogo</p>
      <div class="pasaporte-pagina">
        ${lista.map((x) => {
          const ultimo = x.escapadas[x.escapadas.length - 1];
          const viajes = x.escapadas.map((e) => `${e.titulo} · ${e.fechaInicio.getFullYear()}`).join('\n');
          const etiqueta = descripcionSello(x.sello) + (x.escapadas.length > 1
            ? `. Conseguido ${x.escapadas.length} veces: ${x.escapadas.map((e) => `${e.titulo} ${e.fechaInicio.getFullYear()}`).join(', ')}` : '');
          return `
            <div class="pasaporte-sello">
              <a href="${enlaceViaje(ultimo)}" title="${esc(viajes)}" aria-label="${esc(etiqueta)}" data-revivir="${esc(x.sello.clave)}">${svgSello(x.sello, 116)}</a>
              ${x.escapadas.length > 1 ? `<span class="veces" style="background:${colorTinta(x.sello.tinta)}">×${x.escapadas.length}</span>` : ''}
              <button class="volver-sellar" data-accion="volverASellar" data-clave="${esc(x.sello.clave)}" title="Volver a sellar">↻</button>
            </div>`;
        }).join('')}
      </div>
      <p class="nota">Pulsad un sello para abrir su escapada; con ↻ (o el botón derecho) se vuelve a sellar.</p>`;
  }

  const faltan = ciudadesQueFaltan(lista);
  if (faltan.length) {
    html += `<button class="enlace" style="font-weight:600;color:var(--acento);padding:8px 0" data-accion="verSellosQueFaltan" aria-expanded="${verFaltan}">${verFaltan ? '▴ Ocultar los que faltan' : `▾ Ver los ${faltan.length} que os faltan`}</button>`;
    if (verFaltan) {
      html += `<div class="pasaporte-faltan">${faltan.map((x) => `<div title="${esc(x.nombre)}, aún sin sello">${svgSello(selloDeMuestra(x), 88)}</div>`).join('')}</div>
        <p class="nota">Los sellos detallados llevan el monumento de la ciudad. Las demás ciudades del mundo os darán el sello de su país.</p>`;
    }
  }
  return html;
}

/** Tira pequeña para Recuerdos: los últimos sellos y los enlaces al pasaporte y al anuario. */
export function htmlTiraRecuerdos() {
  const lista = sellosPasaporte(visibles(), yaVivida);
  if (!lista.length) return '';
  const ultimos = lista.slice(-6).reverse();
  return `
    <a class="pasaporte-tira" href="#/pasaporte">
      <div class="sellos">${ultimos.map((x) => svgSello(x.sello, 64)).join('')}</div>
      <div class="texto">
        <div class="kicker">Pasaporte de sellos</div>
        <b>${lista.length} ${lista.length === 1 ? 'sello' : 'sellos'}</b>
        <span class="nota" style="margin:0">Ver el pasaporte ›</span>
      </div>
    </a>`;
}

// ----- ¡Sello conseguido! --------------------------------------------------------------------

const CLAVE_VISTOS = 'escapadas_sellos_vistos_v1';
/** Solo se anima el sello de viajes acabados hace menos de esto (como en el iPhone). */
const DIAS_MAXIMOS = 45;
let mostrando = false;

const reciente = (e) => diasEntre(e.fechaFin, new Date()) <= DIAS_MAXIMOS;

function leerVistos() {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_VISTOS) || 'null');
    return Array.isArray(v) ? new Set(v) : null;
  } catch { return null; }
}
function guardarVistos(vistos) {
  try { localStorage.setItem(CLAVE_VISTOS, JSON.stringify([...vistos].sort())); } catch { /* sin espacio */ }
}

/**
 * Se llama tras cada repintado: si ha terminado una escapada y este navegador aún no ha
 * enseñado su sello, cae el sello. La primera vez da por vistos los viajes acabados hace
 * más de 45 días (así sale el del último viaje y no el de todos).
 */
export function revisarSellos() {
  if (mostrando || !nube.escapadasCargadas || !sesion.estaConfigurada || document.body.dataset.arrastrando) return;
  const escapadas = visibles();
  let vistos = leerVistos();
  if (!vistos) {
    vistos = new Set(escapadas.filter((e) => yaVivida(e) && !reciente(e)).map((e) => e.id));
    guardarVistos(vistos);
  }
  const pendiente = escapadas
    .filter((e) => yaVivida(e) && !vistos.has(e.id) && reciente(e) && selloDe(e))
    .sort((a, b) => a.fechaFin - b.fechaFin)[0];
  if (!pendiente) return;
  // Se apunta ya: aunque se cierre la web a medias, no vuelve a salir.
  vistos.add(pendiente.id);
  guardarVistos(vistos);
  const s = selloDe(pendiente);
  // Si acabaron dos viajes, el siguiente sale después.
  mostrarSelloConseguido(s, (pendiente.titulo || '').trim() || s.titulo, () => setTimeout(revisarSellos, 600));
}

/** La animación: el sello cae sobre el papel, golpea y deja una onda de tinta. */
export function mostrarSelloConseguido(s, titulo, alCerrar = () => {}) {
  if (mostrando) return;
  mostrando = true;
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const capa = document.createElement('div');
  capa.className = `sello-conseguido${sinMovimiento ? ' sin-movimiento' : ''}`;
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.setAttribute('aria-label', `Sello conseguido: ${titulo}`);
  capa.innerHTML = `
    <div class="velo"></div>
    <div class="tarjeta-sello">
      <div class="antetitulo">¡SELLO CONSEGUIDO!</div>
      <div class="lugar">
        <div class="onda" style="border-color:${colorTinta(s.tinta)}"></div>
        <div class="sello">${svgSello(s, 210)}</div>
      </div>
      <div class="titulo">${esc(titulo)}</div>
      <div class="sub">Ya está en vuestro pasaporte</div>
      <button class="principal ancho" type="button">¡Qué bonito!</button>
    </div>
    <div class="solo-lectores" aria-live="assertive"></div>`;
  document.body.append(capa);
  // Se anuncia con una región aria-live (se rellena un poco después para que se lea).
  setTimeout(() => {
    capa.querySelector('[aria-live]').textContent = `¡Sello conseguido! ${titulo}. Ya está en vuestro pasaporte.`;
  }, 100);

  let cerrando = false;
  const cerrar = () => {
    if (cerrando || !capa.classList.contains('textos')) return;
    cerrando = true;
    capa.classList.add('cerrando');
    document.removeEventListener('keydown', tecla);
    setTimeout(() => {
      capa.remove();
      mostrando = false;
      alCerrar();
    }, 220);
  };
  const tecla = (ev) => { if (ev.key === 'Escape' || ev.key === 'Enter') cerrar(); };
  document.addEventListener('keydown', tecla);
  capa.querySelector('.velo').addEventListener('click', cerrar);
  capa.querySelector('button').addEventListener('click', cerrar);

  requestAnimationFrame(() => capa.classList.add('visible'));
  if (sinMovimiento) {
    capa.classList.add('sellado', 'textos');
    capa.querySelector('button').focus();
    return;
  }
  // El sello baja desde «encima» del papel… y golpea: onda de tinta y la tarjeta se hunde.
  setTimeout(() => capa.classList.add('sellado'), 380);
  setTimeout(() => {
    capa.classList.add('golpe');
    try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(40); } catch { /* sin vibración */ }
  }, 550);
  setTimeout(() => {
    capa.classList.add('textos');
    capa.querySelector('button').focus();
  }, 860);
}

// ----- Vuestro año en escapadas ---------------------------------------------------------------

/** Años con alguna escapada ya vivida, del más reciente al más antiguo. */
const anos = (escapadas) => [...new Set(escapadas.filter(yaVivida).map((e) => e.fechaInicio.getFullYear()))].sort((a, b) => b - a);

/** El resumen del año (como ResumenAno.calcular del iPhone). */
function resumenAno(ano, escapadas) {
  const viajes = escapadas.filter((e) => yaVivida(e) && e.fechaInicio.getFullYear() === ano)
    .sort((a, b) => a.fechaInicio - b.fechaInicio);

  // La mejor valorada (si empatan, la primera del año).
  let mejor = null;
  for (const e of viajes) {
    const m = mediaValoracion(e.valoracion);
    if (m && m > (mejor ? mediaValoracion(mejor.valoracion) : 0)) mejor = e;
  }

  // Mes con más días de viaje (contando solo los días de ese año).
  const diasPorMes = {};
  for (const e of viajes) {
    for (let d = 1; d <= totalDias(e); d++) {
      const f = fechaParaDia(e, d);
      if (f.getFullYear() === ano) diasPorMes[f.getMonth()] = (diasPorMes[f.getMonth()] || 0) + 1;
    }
  }
  let mes = null;
  const maximo = Math.max(0, ...Object.values(diasPorMes));
  if (maximo > 0) {
    const m = Math.min(...Object.keys(diasPorMes).filter((k) => diasPorMes[k] === maximo).map(Number));
    mes = new Date(2000, m, 1).toLocaleDateString('es-ES', { month: 'long' }).toLowerCase();
  }

  const sellos = [];
  for (const e of viajes) {
    const s = selloDe(e);
    if (s && !sellos.some((x) => x.clave === s.clave)) sellos.push(s);
  }
  const nuevos = sellosPasaporte(escapadas, yaVivida).filter((x) => x.escapadas[0].fechaInicio.getFullYear() === ano).length;

  return {
    ano, viajes,
    dias: viajes.reduce((t, e) => t + totalDias(e), 0),
    paises: new Set(viajes.map((e) => String(e.paisCodigo || '').trim().toUpperCase()).filter(Boolean)).size,
    retos: viajes.reduce((t, e) => t + retosDe(e.id).filter((r) => r.completado).length, 0),
    gastado: viajes.reduce((t, e) => t + gastosDe(e.id).reduce((s, g) => s + (g.importe || 0), 0), 0),
    mejor, mes, sellos, sellosNuevos: nuevos,
    // Aparte: los planes de un día ya pasados de ese año (no dan sellos).
    planes: planesPasadosDelAno(ano)
  };
}

/**
 * Lo que además necesitan el anuario de pantalla grande y el pase «Ver vuestro año»:
 * los planes, los retos completados, los días de cada mes y la foto de cada destino
 * (null si alguna aún se está buscando).
 */
function resumenCompleto(ano, escapadas) {
  const r = resumenAno(ano, escapadas);
  const porMes = diasPorMes(r.viajes, ano);
  const maximo = Math.max(0, ...porMes);
  return {
    ...r,
    planesLista: listaPlanesPasadosDelAno(ano),
    retosHechos: r.viajes.flatMap((e) => retosDe(e.id).filter((x) => x.completado && (x.texto || '').trim())
      .map((x) => ({ id: x.id, texto: x.texto.trim(), viaje: e.titulo }))),
    porMes,
    mesNumero: maximo > 0 ? porMes.indexOf(maximo) : -1,
    archivos: r.viajes.map((e) => archivoFoto(e))
  };
}

/** Texto alternativo de la imagen del anuario: todo el resumen en frases. */
function textoAnuario(r) {
  const n = (v, uno, varios) => `${v} ${v === 1 ? uno : varios}`;
  let t = `Anuario de ${r.ano}: ${n(r.viajes.length, 'escapada', 'escapadas')}, ${n(r.dias, 'día fuera', 'días fuera')}, ${n(r.paises, 'país', 'países')} y ${n(r.retos, 'reto', 'retos')}.`;
  if (r.planes > 0) t += ` Y ${n(r.planes, 'plan de un día', 'planes de un día')}.`;
  if (r.sellos.length) t += ` Sellos: ${r.sellos.map((s) => s.titulo).join(', ')}.`;
  const media = r.mejor && mediaValoracion(r.mejor.valoracion);
  if (media) t += ` La mejor: ${r.mejor.titulo}, ${media.toFixed(1).replace('.', ',')} estrellas.`;
  if (r.mes) t += ` El mes más viajero: ${r.mes}.`;
  return t;
}

const ANCHO = 360;
const ALTO = 640;
const ESCALA = 3;
const MAX_SELLOS = 6;
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const C = { papel: '#f6f2ec', tinta: '#1f1b16', suave: '#6f675e', linea: '#e4ddd3', coral: '#ff6b4a' };

function encoger(ctx, texto, peso, tamano, familia, ancho, minimo = 0.7) {
  let s = tamano;
  ctx.font = `${peso} ${s}px ${familia}`;
  while (s > tamano * minimo && ctx.measureText(texto).width > ancho) {
    s -= 0.5;
    ctx.font = `${peso} ${s}px ${familia}`;
  }
}

const espaciado = (ctx, px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`; };

async function dibujarAno(r) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO * ESCALA;
  lienzo.height = ALTO * ESCALA;
  const ctx = lienzo.getContext('2d');
  ctx.scale(ESCALA, ESCALA);
  const lista = r.sellos.slice(0, MAX_SELLOS);
  const imagenes = await Promise.all(lista.map((s) => imagenSello(s, 96 * ESCALA)));

  const m = 22;
  const util = ANCHO - 2 * m;
  ctx.fillStyle = C.papel;
  ctx.fillRect(0, 0, ANCHO, ALTO);

  // Cabecera
  ctx.fillStyle = C.tinta;
  ctx.font = `800 12px ${SERIF}`;
  espaciado(ctx, 2.2);
  ctx.fillText('NUESTRAS ESCAPADAS', m, m + 10);
  ctx.textAlign = 'right';
  ctx.font = `700 12px ${SERIF}`;
  ctx.fillText('ANUARIO', ANCHO - m, m + 10);
  ctx.textAlign = 'left';
  espaciado(ctx, 0);
  ctx.fillRect(m, m + 17, util, 1);

  // «Vuestro 2026 en escapadas»
  ctx.fillStyle = C.coral;
  ctx.font = `italic 400 22px ${SERIF}`;
  ctx.fillText('Vuestro', m, 76);
  ctx.fillStyle = C.tinta;
  ctx.font = `700 76px ${SERIF}`;
  ctx.fillText(String(r.ano), m - 2, 142);
  ctx.font = `600 22px ${SERIF}`;
  ctx.fillText('en escapadas', m, 170);

  // Los números
  const cifras = [
    [r.viajes.length, 'escapada', 'escapadas'], [r.dias, 'día fuera', 'días fuera'],
    [r.paises, 'país', 'países'], [r.retos, 'reto', 'retos']
  ];
  const col = util / 4;
  ctx.textAlign = 'center';
  cifras.forEach(([v, uno, varios], i) => {
    const cx = m + col * i + col / 2;
    ctx.fillStyle = C.tinta;
    ctx.font = `700 24px ${SERIF}`;
    ctx.fillText(String(v), cx, 210);
    ctx.fillStyle = C.suave;
    espaciado(ctx, 0.8);
    encoger(ctx, (v === 1 ? uno : varios).toUpperCase(), 600, 8, SANS, col - 4);
    ctx.fillText((v === 1 ? uno : varios).toUpperCase(), cx, 222);
    espaciado(ctx, 0);
  });
  // Justo debajo, los planes de un día del año (si hubo alguno).
  let yRaya = 234;
  if (r.planes > 0) {
    ctx.fillStyle = C.coral;
    ctx.font = `italic 600 14px ${SERIF}`;
    ctx.fillText(r.planes === 1 ? 'y 1 plan de un día 🎭' : `y ${r.planes} planes de un día 🎭`, ANCHO / 2, 246);
    yRaya = 258;
  }
  ctx.fillStyle = C.linea;
  ctx.fillRect(m, yRaya, util, 1);

  // Hasta seis sellos en dos filas, un poco montados (como en un pasaporte de verdad).
  const LADO = 96;
  const ySellos = yRaya + 12;
  let yFin = ySellos;
  for (let fila = 0; fila * 3 < imagenes.length; fila++) {
    const enFila = imagenes.slice(fila * 3, fila * 3 + 3);
    const anchoFila = enFila.length * LADO - (enFila.length - 1) * 6;
    let x = (ANCHO - anchoFila) / 2;
    const y = ySellos + fila * (LADO - 8);
    for (const img of enFila) {
      if (img) ctx.drawImage(img, x, y, LADO, LADO);
      x += LADO - 6;
    }
    yFin = y + LADO;
  }
  if (r.sellos.length > MAX_SELLOS) {
    ctx.fillStyle = C.suave;
    ctx.font = `italic 600 11px ${SERIF}`;
    ctx.fillText(`y ${r.sellos.length - MAX_SELLOS} más en el pasaporte`, ANCHO / 2, yFin + 14);
  }
  ctx.textAlign = 'left';

  // Abajo: el pie con el sello de la app y, encima, la mejor, el mes y lo gastado.
  const yPie = ALTO - m - 12;
  const filas = [];
  const mediaMejor = r.mejor && mediaValoracion(r.mejor.valoracion);
  if (mediaMejor) filas.push(['La mejor', `${r.mejor.titulo} · ★ ${mediaMejor.toFixed(1).replace('.', ',')}`]);
  if (r.mes) filas.push(['El mes más viajero', r.mes]);
  if (r.gastado > 0) filas.push(['Gastado en total', new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(r.gastado)]);
  let y = yPie - 12 - 14 - (filas.length - 1) * 20;
  for (const [etiqueta, valor] of filas) {
    ctx.fillStyle = C.suave;
    ctx.font = `600 9px ${SANS}`;
    espaciado(ctx, 0.8);
    ctx.fillText(etiqueta.toUpperCase(), m, y);
    const ancho = ctx.measureText(etiqueta.toUpperCase()).width;
    espaciado(ctx, 0);
    ctx.fillStyle = C.tinta;
    encoger(ctx, valor, 600, 14, SERIF, util - ancho - 8);
    ctx.fillText(valor, m + ancho + 6, y);
    y += 20;
  }

  ctx.fillStyle = C.coral;
  ctx.beginPath();
  ctx.arc(m + 12, yPie, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = `12px ${SANS}`;
  ctx.fillText('✈️', m + 12, yPie + 4);
  ctx.textAlign = 'left';
  const nuevos = r.sellosNuevos === 0 ? 'Este año repetisteis destinos'
    : r.sellosNuevos === 1 ? '1 sello nuevo en el pasaporte' : `${r.sellosNuevos} sellos nuevos en el pasaporte`;
  ctx.fillStyle = C.suave;
  encoger(ctx, nuevos, 600, 11, SERIF, util - 32, 0.8);
  ctx.fillText(nuevos, m + 32, yPie + 4);

  return new Promise((listo, fallo) => lienzo.toBlob((b) => (b ? listo(b) : fallo(new Error('sin imagen'))), 'image/png'));
}

const anuarios = new Map();      // "año|formato" -> { firma, url, blob, formato } o { firma, error }
const haciendo = new Set();

// La animación al abrirlo (las cifras cuentan, los sellos caen y la doble página se abre)
// solo sale la primera vez que se ve cada anuario, no en cada repintado de la pantalla.
let ultimaVista = null;
let ultimaImagen = null;
window.addEventListener('hashchange', () => { ultimaVista = null; ultimaImagen = null; });

/** La cabecera viva encima del anuario: las cifras, los sellos y «▶️ Ver vuestro año». */
function htmlAnuarioVivo(r, animar) {
  const cifras = [
    [r.viajes.length, 'escapada', 'escapadas'], [r.dias, 'día fuera', 'días fuera'],
    [r.paises, 'país', 'países'], [r.planes, 'plan de un día', 'planes de un día'], [r.retos, 'reto', 'retos']
  ].filter(([v], i) => i !== 3 || v > 0);
  return `
    <div class="anuario-vivo ${animar ? 'animar' : ''}">
      <div class="cifras-vivas">${cifras.map(([v, uno, varios], i) => `
        <div style="--retardo:${i * 0.12}s"><b data-contar="${v}">${v}</b><span>${v === 1 ? uno : varios}</span></div>`).join('')}
      </div>
      ${r.sellos.length ? `<div class="sellos-vivos" aria-hidden="true">${r.sellos.slice(0, 6).map((s, i) =>
        `<div style="--retardo:${0.5 + i * 0.3}s;--giro:${[-8, 6, -3, 9, -6, 3][i]}deg">${svgSello(s, 72)}</div>`).join('')}</div>` : ''}
      <button class="principal" data-accion="verPaseAno" data-ano="${r.ano}">▶️ Ver vuestro año</button>
    </div>`;
}

export function pintarAnuario(parametro) {
  let html = cabeceraSeccion('Recuerdos', 'Vuestro año en escapadas', '<a class="boton" href="#/recuerdos">‹ Recuerdos</a>', { primera: true });
  if (!nube.escapadasCargadas) return html + '<div class="cargando">Conectando…</div>';
  const escapadas = visibles();
  const lista = anos(escapadas);
  if (!lista.length) {
    return html + '<div class="tarjeta vacio-grande"><div class="emoji">📖</div><h3>Aún no hay anuario</h3><p class="nota">Cuando terminéis vuestra primera escapada, aquí saldrá vuestro año.</p></div>';
  }
  const ano = lista.includes(Number(parametro)) ? Number(parametro) : lista[0];
  if (lista.length > 1) {
    html += `<div class="chips-ano">${lista.map((a) =>
      `<a class="${a === ano ? 'activo' : ''}" href="#/anuario/${a}">${a}</a>`).join('')}</div>`;
  }

  // Dos formatos, los mismos que la revista (y el mismo elegido): pantalla grande o 9:16.
  const formato = formatoActual();
  const ancha = formato === 'pantalla';
  html += `
    <div class="chips-ano" role="group" aria-label="Formato del anuario">
      <a href="#" class="${ancha ? 'activo' : ''}" data-accion="formatoAnuario" data-formato="pantalla">🖥️ Pantalla grande</a>
      <a href="#" class="${!ancha ? 'activo' : ''}" data-accion="formatoAnuario" data-formato="historia">📱 Historia (9:16)</a>
    </div>`;

  const r = resumenCompleto(ano, escapadas);
  const clave = `${ano}|${formato}`;
  const firma = JSON.stringify({
    ...r, viajes: r.viajes.map((e) => e.id), mejor: r.mejor?.id || '', mejorTitulo: r.mejor?.titulo || '',
    mediaMejor: r.mejor ? mediaValoracion(r.mejor.valoracion) : 0, sellos: r.sellos.map((s) => `${s.clave}|${s.fecha}`),
    planesLista: r.planesLista.map((p) => `${p.id}|${p.emoji}|${+p.fecha}`), formato
  });
  // En pantalla grande, se espera a saber las fotos del mosaico (se repinta sola al llegar).
  const buscandoFotos = ancha && r.archivos.slice(0, 4).some((a) => a === null);
  const hecho = anuarios.get(clave);
  if (!buscandoFotos && (!hecho || hecho.firma !== firma) && !haciendo.has(clave)) {
    haciendo.add(clave);
    setTimeout(async () => {
      try {
        let blob;
        if (ancha) {
          // Si alguna foto no deja sacar la imagen, se rehace sin fotos.
          try { blob = await dibujarAnoAncho(r, herramientasDibujo()); } catch { blob = await dibujarAnoAncho(r, herramientasDibujo(), { conFotos: false }); }
        } else {
          blob = await dibujarAno(r);
        }
        if (anuarios.get(clave)?.url) URL.revokeObjectURL(anuarios.get(clave).url);
        anuarios.set(clave, { firma, blob, url: URL.createObjectURL(blob), formato });
      } catch {
        anuarios.set(clave, { firma, error: true });
      } finally {
        haciendo.delete(clave);
        repintar();
      }
    }, 0);
  }

  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animar = clave !== ultimaVista && !quieto;           // la cabecera: al llegar a este anuario
  ultimaVista = clave;
  const abrirse = !!hecho?.url && hecho.url !== ultimaImagen && !quieto;   // la doble página: al estar lista
  if (hecho?.url) ultimaImagen = hecho.url;
  html += htmlAnuarioVivo(r, animar);
  if (animar) setTimeout(() => { const el = document.querySelector('.anuario-vivo'); if (el) contar(el, false); }, 0);

  const nombre = `Anuario - Escapadas ${ano}`;
  const clase = `revista-hoja${ancha ? ' ancha' : ''}`;
  if (hecho?.url) {
    html += `<div class="${clase} ${abrirse ? 'abrirse' : ''}"><img src="${hecho.url}" alt="${esc(textoAnuario(r))}"></div>
      <div class="acciones" style="justify-content:center">
        <a class="boton principal" href="${hecho.url}" download="${esc(nombre)}.png">⬇️ Descargar la imagen</a>
        <button data-accion="anuarioPdf" data-ano="${ano}">📄 Guardar en PDF</button>
        ${navigator.canShare ? `<button data-accion="anuarioCompartir" data-ano="${ano}">📤 Compartir</button>` : ''}
      </div>`;
  } else if (hecho?.error && hecho.firma === firma) {
    html += `<div class="${clase} esperando"><div class="cargando">No se ha podido crear el anuario.</div></div>`;
  } else {
    html += `<div class="${clase} esperando"><div class="cargando">${buscandoFotos ? 'Buscando las fotos de los destinos…' : 'Maquetando el anuario…'}</div></div>`;
  }
  html += '<p class="nota" style="text-align:center">Cuenta las escapadas ya vividas que empezaron ese año y, aparte, los planes de un día. Se crea en este navegador y no se sube a ningún sitio. Para el PDF, elegid «Guardar como PDF» en la ventana de imprimir.</p>';
  return html;
}

// ----- Aviso del anuario (en Próximas) --------------------------------------------------------
// En el iPhone llega una notificación el 31 de diciembre a las 19:00. La web no tiene
// notificaciones: sale una tarjeta arriba en Próximas del 31 de diciembre al 15 de enero
// (en enero, la del año anterior). Con ✕ se cierra (se apunta en este navegador).

const claveAnuarioVisto = (ano) => `anuario_visto_${ano}`;

export function htmlAvisoAnuario(hoy = new Date()) {
  let ano = null;
  if (hoy.getMonth() === 11 && hoy.getDate() === 31) ano = hoy.getFullYear();
  else if (hoy.getMonth() === 0 && hoy.getDate() <= 15) ano = hoy.getFullYear() - 1;
  if (ano === null) return '';
  try { if (localStorage.getItem(claveAnuarioVisto(ano))) return ''; } catch { /* sin almacenamiento */ }
  const n = visibles().filter((e) => e.fechaInicio.getFullYear() === ano).length;
  if (!n) return '';
  const cuando = hoy.getFullYear() === ano ? 'este año' : `en ${ano}`;
  return `
    <div class="aviso-anuario">
      <a href="#/anuario/${ano}">
        <span class="emoji" aria-hidden="true">📖</span>
        <span><b>Ya está vuestro ${ano} en escapadas</b>
        <span class="nota" style="margin:0">${n} ${n === 1 ? 'escapada' : 'escapadas'} ${cuando}. Tocad para ver vuestro anuario y compartirlo.</span></span>
      </a>
      <button class="cerrar" data-accion="cerrarAvisoAnuario" data-ano="${ano}" aria-label="Cerrar el aviso del anuario">✕</button>
    </div>`;
}

// ----- Acciones ------------------------------------------------------------------------------

function revivir(clave) {
  const x = sellosPasaporte(visibles(), yaVivida).find((p) => p.sello.clave === clave);
  if (!x) return;
  const ultimo = x.escapadas[x.escapadas.length - 1];
  mostrarSelloConseguido(x.sello, (ultimo.titulo || '').trim() || x.sello.titulo);
}

// Botón derecho sobre un sello del pasaporte: volver a sellarlo (como mantener pulsado en el iPhone).
document.addEventListener('contextmenu', (ev) => {
  const a = ev.target.closest?.('[data-revivir]');
  if (!a) return;
  ev.preventDefault();
  revivir(a.dataset.revivir);
});

export const acciones = {
  volverASellar(el) { revivir(el.dataset.clave); },
  cerrarAvisoAnuario(el) {
    try { localStorage.setItem(claveAnuarioVisto(el.dataset.ano), '1'); } catch { /* sin almacenamiento */ }
    repintar();
  },
  verSellosQueFaltan() {
    verFaltan = !verFaltan;
    repintar();
  },
  anuarioPdf(el) {
    const a = anuarios.get(`${el.dataset.ano}|${formatoActual()}`);
    if (a?.url) imprimirImagen(a.url, `Anuario - Escapadas ${el.dataset.ano}`, a.formato === 'pantalla');
  },
  formatoAnuario(el) {
    // El mismo que la revista: así los dos salen igual.
    try { localStorage.setItem('escapadas_formato_revista', el.dataset.formato); } catch { /* sin almacenamiento */ }
    repintar();
  },
  verPaseAno(el) {
    const ano = Number(el.dataset.ano);
    const a = anuarios.get(`${ano}|${formatoActual()}`);
    abrirPaseAno(resumenCompleto(ano, visibles()), a?.url || '');
  },
  anuarioCompartir(el) {
    const a = anuarios.get(`${el.dataset.ano}|${formatoActual()}`);
    if (a?.blob) compartirImagen(a.blob, `Anuario - Escapadas ${el.dataset.ano}`, `Vuestro ${el.dataset.ano} en escapadas`);
  }
};
