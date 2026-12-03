// ============================================================================
// LA REVISTA DEL VIAJE (como RevistaViaje.swift del iPhone).
// Una portada de revista con el resumen del viaje: la foto del destino, el título,
// los números (días, planes, retos, gastado), vuestro momento favorito y hasta tres
// fotos de los retos. Se dibuja en este navegador (1080 × 1620 píxeles) y se descarga
// como imagen o se guarda en PDF. No se sube a ningún sitio.
// Siempre sale en colores claros, aunque el ordenador esté en modo oscuro.
// ============================================================================

import { nube, actividadesDe, retosDe, gastosDe, cargarFoto, fotoDe as fotoReto } from '../nube.js';
import { esc } from '../util.js';
import { totalDias, yaVivida, mediaValoracion, claveFoto } from '../modelos.js';
import { urlFoto } from '../fotos.js';
import { archivoFoto, colorViaje } from './revista.js';
import { aviso } from '../ui.js';
import { selloDe, imagenSello } from '../sellos.js';
import { tipicoDe, tipicoGenerico } from '../tipicos.js';
import { dibujarAncha } from './revistaAncha.js';

// Dos formatos (solo en la web): «pantalla» = doble página apaisada (1920 × 1200), con lo
// típico del sitio; «historia» = la portada 9:16 de siempre, como la del iPhone. Cada
// navegador recuerda el que eligió; si no eligió, apaisada en pantallas grandes.
const CLAVE_FORMATO = 'escapadas_formato_revista';
function formatoActual() {
  try {
    const f = localStorage.getItem(CLAVE_FORMATO);
    if (f === 'pantalla' || f === 'historia') return f;
  } catch { /* sin almacenamiento */ }
  return window.innerWidth >= 760 ? 'pantalla' : 'historia';
}
const claveHecha = (id, formato) => `${id}|${formato}`;

// Formato 9:16 (el de las historias del móvil), como en el iPhone: 1080 × 1920 píxeles.
const ANCHO = 360;          // puntos (como en el iPhone); la imagen sale a ×3
const ALTO = 640;
const ESCALA = 3;
const ALTO_FOTO = 320;

const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const C = {
  papel: '#f6f2ec', tinta: '#1f1b16', suave: '#6f675e', linea: '#e4ddd3',
  coral: '#ff6b4a', ambar: '#e08a00'
};

// La portada ya hecha de cada viaje (se rehace si cambia algo de lo que sale).
const hechas = new Map();       // escapadaId -> { firma, url, blob }
const haciendo = new Set();     // escapadaId
const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));

// ----- Los datos ---------------------------------------------------------------------------

/** «12 – 16 de marzo de 2026» o «28 de febrero – 3 de marzo de 2026». */
function textoFechas(e) {
  const a = e.fechaInicio;
  const b = e.fechaFin;
  const fin = b.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  if (a.toDateString() === b.toDateString()) return fin;
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return `${a.getDate()} – ${fin}`;
  const opciones = a.getFullYear() === b.getFullYear()
    ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' };
  return `${a.toLocaleDateString('es-ES', opciones)} – ${fin}`;
}

/** Los planes sin repetir los de varios días (una vez por grupo, como en el iPhone). */
function planesSinRepetir(lista) {
  const vistos = new Set();
  return lista.filter((a) => {
    if (!a.grupoDias) return true;
    if (vistos.has(a.grupoDias)) return false;
    vistos.add(a.grupoDias);
    return true;
  });
}

/**
 * Todo lo que sale en la portada. Si falta algo por llegar (la foto del destino o las
 * de los retos), devuelve { esperando: 'texto' } y lo pide: la pantalla se repinta sola.
 */
function preparar(e, formato = 'historia') {
  const archivo = archivoFoto(e);
  if (archivo === null) return { esperando: 'Buscando la foto del destino…' };

  // Hasta 3 fotos de retos: las más recientes que estén en la nube.
  const retos = retosDe(e.id).filter((r) => r.completado);
  const fotos = [];
  const recientes = [...retos].sort((x, y) => (y.fotoEn || y.creadoEn) - (x.fotoEn || x.creadoEn));
  for (const r of recientes) {
    if (fotos.length >= 3) break;
    const clave = claveFoto(r);
    const foto = fotoReto(clave);
    if (foto === undefined) {
      cargarFoto(r, clave);
      return { esperando: 'Descargando las fotos de los retos…' };
    }
    if (foto) fotos.push({ clave, foto });     // '' = ya no está en la nube
  }

  const planes = planesSinRepetir(actividadesDe(e.id));
  const vivida = yaVivida(e);
  const orden = [...nube.datos.escapadas].sort((x, y) => x.fechaInicio - y.fechaInicio);
  const momento = (e.momentoFavorito || '').trim();
  let frase = momento || (e.recuerdo || '').trim();
  if (frase.length > 170) frase = `${frase.slice(0, 167)}…`;

  // Para la apaisada: lo típico del sitio y, si no lo hay, lo mejor del propio viaje.
  const extra = formato === 'pantalla' ? {
    tipico: tipicoDe(e) || tipicoGenerico(colorViaje(e)),
    mejores: (vivida ? planes.filter((a) => a.completada) : planes)
      .filter((a) => (a.nombreSitio || '').trim())
      .sort((a, b) => (a.dia || 0) - (b.dia || 0))
      .slice(0, 3)
      .map((a) => ['📍', a.nombreSitio.trim(), a.dia ? `Día ${a.dia}` : ''])
  } : {};

  return {
    formato,
    ...extra,
    titulo: (e.titulo || '').trim() || e.destino || 'Escapada',
    destino: String(e.destino || '').split(',')[0].trim(),
    fechas: textoFechas(e),
    emoji: e.icono || '✈️',
    numero: orden.findIndex((x) => x.id === e.id) + 1,
    archivo,
    color: colorViaje(e),
    dias: totalDias(e),
    planes: vivida ? planes.filter((a) => a.completada).length : planes.length,
    planesHechos: vivida,
    retos: retos.length,
    gastado: gastosDe(e.id).reduce((t, g) => t + (g.importe || 0), 0),
    media: mediaValoracion(e.valoracion),
    frase,
    esMomento: !!momento,
    fotos,
    sello: vivida ? selloDe(e) : null      // el sello del viaje, solo si ya lo vivisteis
  };
}

/** Lo que cambia la portada (sin las fotos en sí: basta con saber cuáles son). */
const firmaDe = (d) => JSON.stringify({
  ...d, fotos: d.fotos.map((f) => f.clave), sello: d.sello ? `${d.sello.clave}|${d.sello.fecha}` : ''
});

// ----- El dibujo ---------------------------------------------------------------------------

/**
 * Dirección directa de la foto en Wikimedia (thumb.wikimedia.org). La de siempre
 * (Special:FilePath) es una redirección sin permiso CORS, y con ella el navegador no
 * deja sacar la imagen del dibujo. Si la API no contesta, se usa la de siempre.
 */
async function urlDirecta(archivo) {
  try {
    const p = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', origin: '*',
      titles: `File:${archivo}`, prop: 'imageinfo', iiprop: 'url', iiurlwidth: '1280'
    });
    const r = await fetch(`https://commons.wikimedia.org/w/api.php?${p}`);
    const j = await r.json();
    return j.query?.pages?.[0]?.imageinfo?.[0]?.thumburl || urlFoto(archivo, 1280);
  } catch {
    return urlFoto(archivo, 1280);
  }
}

function cargarImagen(src, cruzado) {
  return new Promise((listo) => {
    const img = new Image();
    if (cruzado) img.crossOrigin = 'anonymous';     // para poder descargar la imagen después
    img.decoding = 'async';
    img.onload = () => listo(img);
    img.onerror = () => listo(null);
    img.src = src;
  });
}

/** Dibuja la imagen llenando la caja (recortando lo que sobre), como scaledToFill. */
function llenar(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = w / s;
  const ih = h / s;
  ctx.drawImage(img, (img.naturalWidth - iw) / 2, (img.naturalHeight - ih) / 2, iw, ih, x, y, w, h);
}

function espaciado(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`;
}

/** Parte el texto en líneas que quepan en `ancho`. */
function lineas(ctx, texto, ancho) {
  const palabras = String(texto).split(/\s+/).filter(Boolean);
  const resultado = [];
  let actual = '';
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (ctx.measureText(prueba).width <= ancho || !actual) actual = prueba;
    else {
      resultado.push(actual);
      actual = p;
    }
  }
  if (actual) resultado.push(actual);
  return resultado;
}

/** Recorta la última línea con «…» para que quepa. */
function recortar(ctx, texto, ancho) {
  if (ctx.measureText(texto).width <= ancho) return texto;
  let t = texto;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > ancho) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/**
 * Texto en un máximo de `maxLineas`, encogiendo la letra hasta `minimo` (× tamaño).
 * Devuelve { lineas, tamano }.
 */
function ajustar(ctx, texto, { fuente, tamano, ancho, maxLineas, minimo }) {
  for (let s = 1; s >= minimo - 0.001; s -= 0.05) {
    ctx.font = fuente(tamano * s);
    const l = lineas(ctx, texto, ancho);
    if (l.length <= maxLineas) return { lineas: l, tamano: tamano * s };
  }
  ctx.font = fuente(tamano * minimo);
  const l = lineas(ctx, texto, ancho);
  const cortadas = l.slice(0, maxLineas);
  cortadas[maxLineas - 1] = recortar(ctx, l.slice(maxLineas - 1).join(' '), ancho);
  return { lineas: cortadas, tamano: tamano * minimo };
}

/** Un texto de una línea que, si no cabe, se encoge (hasta `minimo`). */
function unaLinea(ctx, texto, { fuente, tamano, ancho, minimo }) {
  let s = 1;
  ctx.font = fuente(tamano);
  while (s > minimo && ctx.measureText(texto).width > ancho) {
    s -= 0.05;
    ctx.font = fuente(tamano * s);
  }
  return ctx.measureText(texto).width > ancho ? recortar(ctx, texto, ancho) : texto;
}

function cajaRedonda(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Un color más oscuro (para el degradado de los viajes sin foto). */
function oscurecer(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `rgb(${c.join(',')})`;
}

// Para el anuario (pasaporte.js): el mismo formato elegido y las mismas herramientas de dibujo.
export { formatoActual };
export const herramientasDibujo = () => ({
  cargarImagen, urlDirecta, llenar, ajustar, unaLinea, recortar, cajaRedonda, espaciado, oscurecer, SERIF, SANS, C
});

async function dibujar(d) {
  if (d.formato === 'pantalla') {
    const herramientas = {
      cargarImagen, urlDirecta, llenar, ajustar, unaLinea, recortar, cajaRedonda, espaciado, oscurecer, SERIF, SANS, C
    };
    try {
      return await dibujarAncha(d, herramientas);
    } catch {
      // Si la foto no deja sacar la imagen, se rehace sin ella.
      if (d.archivo) return dibujar({ ...d, archivo: '' });
      throw new Error('sin imagen');
    }
  }
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO * ESCALA;
  lienzo.height = ALTO * ESCALA;
  const ctx = lienzo.getContext('2d');
  ctx.scale(ESCALA, ESCALA);
  ctx.textBaseline = 'alphabetic';

  // Las fotos primero (si alguna no llega, la portada sale igual sin ella).
  const [portada, selloImg, ...miniaturas] = await Promise.all([
    d.archivo ? urlDirecta(d.archivo).then((u) => cargarImagen(u, true)) : null,
    d.sello ? imagenSello(d.sello, 104 * ESCALA) : null,
    ...d.fotos.map((f) => cargarImagen(f.foto, false))
  ]);

  // Papel
  ctx.fillStyle = C.papel;
  ctx.fillRect(0, 0, ANCHO, ALTO);

  // ----- Cabecera: foto a sangre con el título encima -----
  const degradado = ctx.createLinearGradient(0, 0, ANCHO, ALTO_FOTO);
  degradado.addColorStop(0, d.color);
  degradado.addColorStop(1, oscurecer(d.color, 0.6));
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, ANCHO, ALTO_FOTO);
  if (portada) {
    llenar(ctx, portada, 0, 0, ANCHO, ALTO_FOTO);
  } else {
    ctx.font = `84px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(d.emoji, ANCHO / 2, ALTO_FOTO / 2 + 28);
    ctx.textAlign = 'left';
  }
  // Velos: abajo para leer el título; arriba para la cabecera sobre cielos claros.
  let velo = ctx.createLinearGradient(0, ALTO_FOTO * 0.35, 0, ALTO_FOTO);
  velo.addColorStop(0, 'rgba(0,0,0,0)');
  velo.addColorStop(1, 'rgba(0,0,0,0.68)');
  ctx.fillStyle = velo;
  ctx.fillRect(0, 0, ANCHO, ALTO_FOTO);
  velo = ctx.createLinearGradient(0, 0, 0, ALTO_FOTO / 2);
  velo.addColorStop(0, 'rgba(0,0,0,0.45)');
  velo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = velo;
  ctx.fillRect(0, 0, ANCHO, ALTO_FOTO / 2);

  const m = 18;            // margen
  const util = ANCHO - 2 * m;
  ctx.fillStyle = '#fff';
  ctx.font = `800 13px ${SERIF}`;
  espaciado(ctx, 2.4);
  ctx.fillText('NUESTRAS ESCAPADAS', m, m + 11);
  espaciado(ctx, 0);
  ctx.font = `700 13px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.fillText(`Nº ${d.numero}`, ANCHO - m, m + 11);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(m, m + 18, util, 1);

  // De abajo arriba: fechas, título (hasta 2 líneas) y destino.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `500 13px ${SERIF}`;
  const yFechas = ALTO_FOTO - m;
  ctx.fillText(unaLinea(ctx, d.fechas, { fuente: (t) => `500 ${t}px ${SERIF}`, tamano: 13, ancho: util, minimo: 0.8 }), m, yFechas);

  const fuenteTitulo = (t) => `700 ${t}px ${SERIF}`;
  const titulo = ajustar(ctx, d.titulo, { fuente: fuenteTitulo, tamano: 36, ancho: util, maxLineas: 2, minimo: 0.55 });
  ctx.font = fuenteTitulo(titulo.tamano);
  ctx.fillStyle = '#fff';
  const altoLinea = titulo.tamano * 1.08;
  let y = yFechas - 13 - 6 - titulo.tamano * 0.22;
  for (let i = titulo.lineas.length - 1; i >= 0; i--) {
    ctx.fillText(titulo.lineas[i], m, y);
    y -= altoLinea;
  }
  y += altoLinea - titulo.tamano * 0.82 - 6;
  if (d.destino) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `600 11px ${SANS}`;
    espaciado(ctx, 1.6);
    ctx.fillText(unaLinea(ctx, d.destino.toUpperCase(), { fuente: (t) => `600 ${t}px ${SANS}`, tamano: 11, ancho: util, minimo: 0.7 }), m, y);
    espaciado(ctx, 0);
  }

  // ----- Cuerpo -----
  // Los números del viaje, como en un reportaje.
  const cifras = [
    [String(d.dias), d.dias === 1 ? 'día' : 'días'],
    [String(d.planes), d.planesHechos ? 'planes hechos' : (d.planes === 1 ? 'plan' : 'planes')],
    [String(d.retos), d.retos === 1 ? 'reto' : 'retos'],
    [new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(d.gastado), 'gastado']
  ];
  const col = util / 4;
  ctx.textAlign = 'center';
  cifras.forEach(([valor, etiqueta], i) => {
    const cx = m + col * i + col / 2;
    ctx.fillStyle = C.tinta;
    ctx.fillText(unaLinea(ctx, valor, { fuente: (t) => `700 ${t}px ${SERIF}`, tamano: 22, ancho: col - 6, minimo: 0.6 }), cx, ALTO_FOTO + 32);
    ctx.fillStyle = C.suave;
    espaciado(ctx, 0.8);
    ctx.fillText(unaLinea(ctx, etiqueta.toUpperCase(), { fuente: (t) => `600 ${t}px ${SANS}`, tamano: 8, ancho: col - 4, minimo: 0.7 }), cx, ALTO_FOTO + 44);
    espaciado(ctx, 0);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = C.linea;
  const yRaya = ALTO_FOTO + 54;
  ctx.fillRect(m, yRaya, util, 1);

  // El pie: sello de la app, valoración y crédito de la foto.
  const radioSello = 12;
  const yPie = ALTO - 16 - radioSello;          // centro de la fila del pie
  const fotosValidas = miniaturas.filter(Boolean);

  // Vuestro momento favorito (o el recuerdo), como cita, a todo lo ancho. El sello del
  // viaje (ya vivido) se estampa al final encima del texto, como en un pasaporte (solo web).
  const LADO_SELLO = 104;
  const yBloque = yRaya + 10;
  const anchoCita = util;
  let yCursor = yBloque;
  let altoCita = 0;
  if (d.frase) {
    const fuenteCita = (t) => `italic 400 ${t}px ${SERIF}`;
    const cita = ajustar(ctx, `«${d.frase}»`, {
      fuente: fuenteCita, tamano: 15, ancho: anchoCita, maxLineas: 3, minimo: 0.75
    });
    altoCita = cita.lineas.length * cita.tamano * 1.22 + 18;
    let y = yBloque;
    ctx.font = fuenteCita(cita.tamano);
    ctx.fillStyle = C.tinta;
    for (const l of cita.lineas) {
      y += cita.tamano * 1.22;
      ctx.fillText(l, m, y);
    }
    y += 15;
    ctx.font = `600 10px ${SANS}`;
    ctx.fillStyle = C.coral;
    ctx.fillText(d.esMomento ? '— Vuestro momento favorito' : '— Vuestro recuerdo', m, y);
  }
  if (d.frase) yCursor = yBloque + altoCita + 10;

  // Hasta tres fotos de los retos (80 puntos).
  if (fotosValidas.length) {
    const lado = 80;
    let x = m;
    for (const img of fotosValidas) {
      ctx.save();
      cajaRedonda(ctx, x, yCursor, lado, lado, 10);
      ctx.clip();
      llenar(ctx, img, x, yCursor, lado, lado);
      ctx.restore();
      x += lado + 8;
    }
  }

  // El sello, estampado en tinta encima de la raya y la cita (no ocupa sitio propio).
  if (selloImg) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.9;
    ctx.drawImage(selloImg, ANCHO - m - LADO_SELLO + 8, yRaya + 4, LADO_SELLO, LADO_SELLO);
    ctx.restore();
  }

  // Sello de la app: círculo coral con el avión.
  ctx.fillStyle = C.coral;
  ctx.beginPath();
  ctx.arc(m + radioSello, yPie, radioSello, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `12px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.fillText('✈️', m + radioSello, yPie + 4);
  ctx.textAlign = 'left';
  let xPie = m + 2 * radioSello + 8;
  if (d.media) {
    ctx.font = `700 12px ${SERIF}`;
    ctx.fillStyle = C.ambar;
    const estrellas = `★ ${d.media.toFixed(1).replace('.', ',')}`;
    ctx.fillText(estrellas, xPie, yPie + 4);
    xPie += ctx.measureText(estrellas).width + 8;
  }
  if (portada) {
    ctx.font = `7px ${SANS}`;
    ctx.fillStyle = C.suave;
    ctx.textAlign = 'right';
    ctx.fillText(recortar(ctx, `Foto: Wikimedia Commons · ${d.archivo}`, ANCHO - m - xPie - 4), ANCHO - m, yPie + 3);
    ctx.textAlign = 'left';
  }

  // Si la foto no deja sacar la imagen (no debería: Wikimedia lo permite), se rehace sin ella.
  try {
    const blob = await new Promise((listo, fallo) => lienzo.toBlob((b) => (b ? listo(b) : fallo()), 'image/png'));
    return blob;
  } catch {
    if (d.archivo) return dibujar({ ...d, archivo: '' });
    throw new Error('sin imagen');
  }
}

async function hacer(e, d, firma) {
  const clave = claveHecha(e.id, d.formato);
  haciendo.add(clave);
  try {
    const blob = await dibujar(d);
    const anterior = hechas.get(clave);
    if (anterior?.url) URL.revokeObjectURL(anterior.url);
    hechas.set(clave, { firma, blob, url: URL.createObjectURL(blob), titulo: d.titulo, formato: d.formato });
  } catch {
    hechas.set(clave, { firma, error: true });
  } finally {
    haciendo.delete(clave);
    repintar();
  }
}

/** "Revista - Roma 2026" sin caracteres que no valen en un nombre de archivo. */
function nombreArchivo(titulo) {
  const limpio = String(titulo || '').replace(/[/\\:?%*|"<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  return `Revista - ${limpio || 'Escapada'}`;
}

// ----- La pantalla --------------------------------------------------------------------------

export function pintar(e) {
  const formato = formatoActual();
  const d = preparar(e, formato);
  const clase = formato === 'pantalla' ? 'revista-hoja ancha' : 'revista-hoja';
  const selector = `
    <div class="chips-ano" role="group" aria-label="Formato de la revista">
      <a href="#" class="${formato === 'pantalla' ? 'activo' : ''}" data-accion="formatoRevista" data-formato="pantalla">🖥️ Pantalla grande</a>
      <a href="#" class="${formato === 'historia' ? 'activo' : ''}" data-accion="formatoRevista" data-formato="historia">📱 Historia (9:16)</a>
    </div>`;
  let hoja;
  let botones = '';
  if (d.esperando) {
    hoja = `<div class="${clase} esperando"><div class="cargando">${esc(d.esperando)}</div></div>`;
  } else {
    const firma = firmaDe(d);
    const clave = claveHecha(e.id, formato);
    const hecha = hechas.get(clave);
    if ((!hecha || hecha.firma !== firma) && !haciendo.has(clave)) setTimeout(() => hacer(e, d, firma), 0);
    if (hecha?.url) {
      hoja = `<div class="${clase}"><img src="${hecha.url}" alt="Portada de la revista de ${esc(d.titulo)}"></div>`;
      const nombre = nombreArchivo(d.titulo);
      botones = `
        <div class="acciones" style="justify-content:center">
          <a class="boton principal" href="${hecha.url}" download="${esc(nombre)}.png">⬇️ Descargar la imagen</a>
          <button data-accion="revistaPdf" data-escapada="${esc(e.id)}">📄 Guardar en PDF</button>
          ${navigator.canShare ? `<button data-accion="revistaCompartir" data-escapada="${esc(e.id)}">📤 Compartir</button>` : ''}
        </div>`;
    } else if (hecha?.error && hecha.firma === firma) {
      hoja = `<div class="${clase} esperando"><div class="cargando">No se ha podido crear la revista.</div></div>`;
    } else {
      hoja = `<div class="${clase} esperando"><div class="cargando">Maquetando la portada…</div></div>`;
    }
  }
  return `
    <p class="nota" style="margin-top:0">${formato === 'pantalla'
    ? 'Una doble página de revista con el resumen del viaje: la foto del destino, lo típico del sitio, los números, vuestro momento favorito y las fotos de los retos.'
    : 'Una portada de revista con el resumen del viaje, en formato de historia: la foto del destino, los números, vuestro momento favorito y las fotos de los retos.'}</p>
    ${selector}
    ${hoja}
    ${botones}
    <p class="nota" style="text-align:center">Se crea en este navegador y no se sube a ningún sitio. Para el PDF, elegid «Guardar como PDF» en la ventana de imprimir.</p>`;
}

/**
 * Guarda una portada en PDF: se imprime solo esa imagen, en una hoja de su mismo
 * tamaño (360 × 640 puntos). `nombre` es el que propone el PDF. También lo usa el anuario.
 */
export function imprimirImagen(url, nombre, apaisada = false) {
  const caja = document.createElement('div');
  caja.id = 'impresion-revista';
  if (apaisada) caja.className = 'apaisada';
  const img = document.createElement('img');
  img.alt = '';
  img.src = url;
  caja.append(img);
  document.body.append(caja);
  document.body.classList.add('imprimiendo-revista');
  const quitar = () => {
    document.body.classList.remove('imprimiendo-revista');
    caja.remove();
    window.removeEventListener('afterprint', quitar);
  };
  window.addEventListener('afterprint', quitar);
  const imprimir = () => {
    const titulo = document.title;
    document.title = nombre;
    window.print();
    document.title = titulo;
  };
  if (img.complete) imprimir(); else img.onload = imprimir;
}

/** Comparte la imagen (en el móvil: WhatsApp, Fotos…). */
export async function compartirImagen(blob, nombre, titulo) {
  const archivo = new File([blob], `${nombre}.png`, { type: 'image/png' });
  if (!navigator.canShare?.({ files: [archivo] })) {
    aviso('Este navegador no puede compartir imágenes: descargadla.');
    return;
  }
  try { await navigator.share({ files: [archivo], title: titulo }); } catch { /* cancelado */ }
}

export const acciones = {
  revistaPdf(el) {
    const hecha = hechas.get(claveHecha(el.dataset.escapada, formatoActual()));
    if (hecha?.url) imprimirImagen(hecha.url, nombreArchivo(hecha.titulo), hecha.formato === 'pantalla');
  },

  formatoRevista(el) {
    try { localStorage.setItem(CLAVE_FORMATO, el.dataset.formato); } catch { /* sin almacenamiento */ }
    repintar();
  },

  revistaCompartir(el) {
    const hecha = hechas.get(claveHecha(el.dataset.escapada, formatoActual()));
    if (hecha?.blob) compartirImagen(hecha.blob, nombreArchivo(hecha.titulo), hecha.titulo);
  }
};
