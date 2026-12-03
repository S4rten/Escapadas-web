// ============================================================================
// EL ANUARIO, VERSIÓN PANTALLA GRANDE (solo web): una doble página apaisada como la
// revista de pantalla grande (1920 × 1200 píxeles).
//  · Izquierda: un mosaico con las fotos de los destinos del año y, encima,
//    «Vuestro 2026 en escapadas».
//  · Derecha: una cenefa que mezcla las de las ciudades visitadas, las cifras del año
//    con los sellos estampados al lado, el año mes a mes (las escapadas en barras y los
//    planes de un día con su emoji), los planes de un día, los retos completados y, al
//    pie, la mejor escapada, el mes más viajero y lo gastado.
// ============================================================================

import { dibujarPatron, tipicoDe, tipicoGenerico } from '../tipicos.js';
import { imagenSello } from '../sellos.js';
import { colorViaje } from './revista.js';
import { totalDias, fechaParaDia, mediaValoracion } from '../modelos.js';
import { NOMBRE_TIPO_PLAN } from './planes.js';

const W = 960;              // puntos; la imagen sale a ×2
const H = 600;
const ESCALA = 2;
const ANCHO_FOTOS = 450;
const ALTO_CENEFA = 40;
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const MESES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/** Planes agrupados por emoji: [['🎭', 2], ['🍽️', 3]…], de más a menos. */
export function tiposDePlanes(lista) {
  const cuenta = new Map();
  for (const p of lista) cuenta.set(p.emoji || '🎭', (cuenta.get(p.emoji || '🎭') || 0) + 1);
  return [...cuenta.entries()].sort((a, b) => b[1] - a[1]);
}

/** «2 teatros, 3 comidas y cenas y 1 concierto». */
export function textoTiposDePlanes(lista) {
  const partes = tiposDePlanes(lista).map(([emoji, n]) => {
    const [uno, varios] = NOMBRE_TIPO_PLAN[emoji] || ['plan', 'planes'];
    return `${n} ${n === 1 ? uno : varios}`;
  });
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : (partes[0] || '');
}

/** El reto destacado: el de texto más largo (suele ser el más concreto y divertido). */
export const retoDestacado = (retos) => [...retos].sort((a, b) => (b.texto || '').length - (a.texto || '').length)[0] || null;

/**
 * Dibuja la doble página del anuario. `r` es el resumen del año (pasaporte.js) con
 * `archivos` (la foto de cada escapada del mosaico); `h`, las herramientas de dibujo de la
 * revista. Devuelve el PNG (Blob).
 */
export async function dibujarAnoAncho(r, h, { conFotos = true } = {}) {
  const { cargarImagen, urlDirecta, llenar, ajustar, unaLinea, cajaRedonda, espaciado, oscurecer, SERIF, SANS, C } = h;
  const lienzo = document.createElement('canvas');
  lienzo.width = W * ESCALA;
  lienzo.height = H * ESCALA;
  const ctx = lienzo.getContext('2d');
  ctx.scale(ESCALA, ESCALA);

  const mosaico = r.viajes.slice(0, 4);
  const [fotos, sellos] = await Promise.all([
    Promise.all(mosaico.map((e, i) => (conFotos && r.archivos[i]
      ? urlDirecta(r.archivos[i]).then((u) => cargarImagen(u, true)) : null))),
    Promise.all(r.sellos.slice(0, 3).map((s) => imagenSello(s, 120 * ESCALA)))
  ]);

  ctx.fillStyle = C.papel;
  ctx.fillRect(0, 0, W, H);

  // ===== Página izquierda: el mosaico de fotos =====
  const huecos = (() => {
    const A = ANCHO_FOTOS;
    const g = 3;                               // la junta entre fotos
    switch (mosaico.length) {
      case 0: return [];
      case 1: return [[0, 0, A, H]];
      case 2: return [[0, 0, A, H / 2 - g / 2], [0, H / 2 + g / 2, A, H / 2 - g / 2]];
      case 3: return [[0, 0, A, H * 0.56 - g / 2], [0, H * 0.56 + g / 2, A / 2 - g / 2, H * 0.44 - g / 2], [A / 2 + g / 2, H * 0.56 + g / 2, A / 2 - g / 2, H * 0.44 - g / 2]];
      default: return [[0, 0, A / 2 - g / 2, H / 2 - g / 2], [A / 2 + g / 2, 0, A / 2 - g / 2, H / 2 - g / 2],
        [0, H / 2 + g / 2, A / 2 - g / 2, H / 2 - g / 2], [A / 2 + g / 2, H / 2 + g / 2, A / 2 - g / 2, H / 2 - g / 2]];
    }
  })();
  if (!huecos.length) {
    const fondo = ctx.createLinearGradient(0, 0, ANCHO_FOTOS, H);
    fondo.addColorStop(0, C.coral);
    fondo.addColorStop(1, oscurecer(C.coral, 0.5));
    ctx.fillStyle = fondo;
    ctx.fillRect(0, 0, ANCHO_FOTOS, H);
  }
  huecos.forEach(([x, y, w, alto], i) => {
    const e = mosaico[i];
    const color = colorViaje(e);
    const fondo = ctx.createLinearGradient(x, y, x + w, y + alto);
    fondo.addColorStop(0, color);
    fondo.addColorStop(1, oscurecer(color, 0.55));
    ctx.fillStyle = fondo;
    ctx.fillRect(x, y, w, alto);
    if (fotos[i]) llenar(ctx, fotos[i], x, y, w, alto);
    else {
      ctx.font = `${Math.min(w, alto) * 0.34}px ${EMOJI}`;
      ctx.textAlign = 'center';
      ctx.fillText(e.icono || '✈️', x + w / 2, y + alto / 2 + Math.min(w, alto) * 0.12);
      ctx.textAlign = 'left';
    }
  });
  // Velos para que se lea el texto: arriba (la cabecera) y abajo (el año).
  let velo = ctx.createLinearGradient(0, H * 0.38, 0, H);
  velo.addColorStop(0, 'rgba(0,0,0,0)');
  velo.addColorStop(1, 'rgba(0,0,0,0.78)');
  ctx.fillStyle = velo;
  ctx.fillRect(0, 0, ANCHO_FOTOS, H);
  velo = ctx.createLinearGradient(0, 0, 0, 120);
  velo.addColorStop(0, 'rgba(0,0,0,0.55)');
  velo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = velo;
  ctx.fillRect(0, 0, ANCHO_FOTOS, 120);

  // El nombre de cada destino, en su foto (arriba a la izquierda).
  huecos.forEach(([x, y], i) => {
    const e = mosaico[i];
    const nombre = String(e.destino || e.titulo || '').split(',')[0].trim().toUpperCase();
    if (!nombre) return;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#fff';
    espaciado(ctx, 1.6);
    const yNombre = y === 0 ? 74 : y + 22;
    ctx.fillText(unaLinea(ctx, nombre, { fuente: (s) => `700 ${s}px ${SANS}`, tamano: 10, ancho: (huecos[i][2]) - 28, minimo: 0.7 }), x + 14, yNombre);
    espaciado(ctx, 0);
    ctx.restore();
  });

  const m = 28;
  const utilFotos = ANCHO_FOTOS - 2 * m;
  ctx.fillStyle = '#fff';
  ctx.font = `800 14px ${SERIF}`;
  espaciado(ctx, 2.6);
  ctx.fillText('NUESTRAS ESCAPADAS', m, m + 12);
  espaciado(ctx, 0);
  ctx.font = `700 14px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.fillText('ANUARIO', ANCHO_FOTOS - m, m + 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(m, m + 20, utilFotos, 1);

  // «Vuestro 2026 en escapadas», abajo.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffd2c6';
  ctx.font = `italic 400 30px ${SERIF}`;
  ctx.fillText('Vuestro', m, H - m - 150);
  ctx.fillStyle = '#fff';
  ctx.font = `700 120px ${SERIF}`;
  ctx.fillText(String(r.ano), m - 4, H - m - 44);
  ctx.font = `600 30px ${SERIF}`;
  ctx.fillText('en escapadas', m, H - m - 8);
  ctx.restore();

  // El lomo.
  const lomo = ctx.createLinearGradient(ANCHO_FOTOS, 0, ANCHO_FOTOS + 18, 0);
  lomo.addColorStop(0, 'rgba(0,0,0,0.18)');
  lomo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lomo;
  ctx.fillRect(ANCHO_FOTOS, 0, 18, H);

  // ===== Página derecha =====
  const X0 = ANCHO_FOTOS;
  const RW = W - ANCHO_FOTOS;
  // La cenefa mezcla las de las ciudades del año: un trozo de cada una.
  const tipicos = r.viajes.map((e) => tipicoDe(e) || tipicoGenerico(colorViaje(e)));
  if (!tipicos.length) tipicos.push(tipicoGenerico(C.coral));
  const trozos = tipicos.slice(0, 5);
  const anchoTrozo = RW / trozos.length;
  trozos.forEach((t, i) => {
    dibujarPatron(ctx, t.patron, t.colores, X0 + i * anchoTrozo, 0, anchoTrozo + 0.5, ALTO_CENEFA, `${r.ano}-${i}`);
    dibujarPatron(ctx, t.patron, t.colores, X0 + i * anchoTrozo, H - 10, anchoTrozo + 0.5, 10, `${r.ano}-${i}`);
  });
  ctx.fillStyle = 'rgba(31,27,22,0.25)';
  ctx.fillRect(X0, ALTO_CENEFA, RW, 1);
  ctx.fillRect(X0, H - 11, RW, 1);

  const px = X0 + 34;
  const ancho = RW - 68;
  const titulo = (texto, x, y) => {
    ctx.fillStyle = C.coral;
    espaciado(ctx, 1.8);
    ctx.font = `700 10px ${SANS}`;
    ctx.fillText(texto, x, y);
    espaciado(ctx, 0);
  };

  // Las cifras del año (a la izquierda) y los sellos estampados (a la derecha).
  let y = ALTO_CENEFA + 32;
  titulo('EL AÑO EN CIFRAS', px, y);
  const anchoCifras = ancho * 0.72;
  const cifras = [
    [r.viajes.length, 'escapada', 'escapadas'], [r.dias, 'día fuera', 'días fuera'],
    [r.paises, 'país', 'países'], [r.retos, 'reto', 'retos']
  ];
  const col = anchoCifras / 4;
  ctx.textAlign = 'center';
  cifras.forEach(([v, uno, varios], i) => {
    const cx = px + col * i + col / 2;
    ctx.fillStyle = C.tinta;
    ctx.font = `700 44px ${SERIF}`;
    ctx.fillText(String(v), cx, y + 54);
    ctx.fillStyle = C.suave;
    espaciado(ctx, 0.9);
    ctx.fillText(unaLinea(ctx, (v === 1 ? uno : varios).toUpperCase(), { fuente: (s) => `600 ${s}px ${SANS}`, tamano: 9, ancho: col - 4, minimo: 0.7 }), cx, y + 70);
    espaciado(ctx, 0);
  });
  if (r.planes > 0) {
    ctx.fillStyle = C.coral;
    ctx.font = `italic 600 15px ${SERIF}`;
    ctx.fillText(r.planes === 1 ? 'y 1 plan de un día 🎭' : `y ${r.planes} planes de un día 🎭`, px + anchoCifras / 2, y + 96);
  }
  ctx.textAlign = 'left';

  y += r.planes > 0 ? 112 : 92;
  ctx.fillStyle = C.linea;
  ctx.fillRect(px, y, ancho, 1);

  // El año mes a mes: las escapadas en barras de su color y los planes con su emoji.
  y += 22;
  titulo('VUESTRO AÑO, MES A MES', px, y);
  const yEje = y + 52;
  const inicioAno = new Date(r.ano, 0, 1);
  const diasAno = (new Date(r.ano + 1, 0, 1) - inicioAno) / 86400000;
  const xDe = (f) => px + Math.max(0, Math.min(1, (f - inicioAno) / 86400000 / diasAno)) * ancho;
  ctx.fillStyle = C.linea;
  ctx.fillRect(px, yEje, ancho, 2);
  ctx.textAlign = 'center';
  MESES.forEach((letra, i) => {
    const x0 = xDe(new Date(r.ano, i, 1));
    const x1 = xDe(new Date(r.ano, i + 1, 1));
    ctx.fillStyle = r.mesNumero === i ? C.coral : C.suave;
    ctx.font = `${r.mesNumero === i ? 800 : 600} 9px ${SANS}`;
    ctx.fillText(letra, (x0 + x1) / 2, yEje + 30);
    if (i > 0) {
      ctx.fillStyle = C.linea;
      ctx.fillRect(x0, yEje - 3, 1, 8);
    }
  });
  // Barras: si se pisan, la siguiente sube un carril.
  const finales = [];
  for (const e of r.viajes) {
    const x0 = xDe(e.fechaInicio);
    const x1 = Math.max(x0 + 6, xDe(new Date(e.fechaFin.getTime() + 86400000)));
    let carril = finales.findIndex((f) => f < x0 - 14);
    if (carril === -1) { carril = finales.length; finales.push(0); }
    finales[carril] = x1;
    const yb = yEje - 10 - carril * 22;
    cajaRedonda(ctx, x0, yb, x1 - x0, 7, 3.5);
    ctx.fillStyle = colorViaje(e);
    ctx.fill();
    // Las tres primeras letras del destino (los emojis de bandera no salen en Windows).
    const corto = String(e.destino || e.titulo || '').split(',')[0].trim().slice(0, 3).toUpperCase();
    ctx.font = `800 9px ${SANS}`;
    ctx.fillText(corto, (x0 + x1) / 2, yb - 4);
  }
  // Planes: su emoji pequeño, debajo del eje.
  for (const p of r.planesLista) {
    ctx.font = `11px ${EMOJI}`;
    ctx.fillText(p.emoji || '🎭', xDe(p.fecha), yEje + 16);
  }
  ctx.textAlign = 'left';

  y = yEje + 44;
  ctx.fillStyle = C.linea;
  ctx.fillRect(px, y, ancho, 1);

  // Dos columnas: los planes de un día y los retos completados.
  const yPie = H - 10 - 22;
  const yStats = yPie - 44;
  const yCol = y + 24;
  const hueco = 24;
  const anchoCol = (ancho - hueco) / 2;
  const xRetos = px + anchoCol + hueco;
  const altoCol = yStats - 14 - yCol;

  // Planes de un día.
  titulo('PLANES DE UN DÍA', px, yCol);
  if (r.planesLista.length) {
    const tipos = tiposDePlanes(r.planesLista).slice(0, 6);
    let cx = px;
    let cy = yCol + 14;
    for (const [emoji, n] of tipos) {
      const anchoChip = 70;
      if (cx + anchoChip > px + anchoCol + 1) { cx = px; cy += 46; }
      cajaRedonda(ctx, cx, cy, anchoChip - 8, 38, 12);
      ctx.fillStyle = '#fffdf8';
      ctx.fill();
      ctx.strokeStyle = C.linea;
      ctx.stroke();
      ctx.font = `21px ${EMOJI}`;
      ctx.fillStyle = C.tinta;
      ctx.fillText(emoji, cx + 7, cy + 27);
      ctx.font = `700 15px ${SERIF}`;
      ctx.fillText(`×${n}`, cx + 34, cy + 25);
      cx += anchoChip;
    }
    cy += 8;
    const resto = yCol + altoCol - (cy + 38);
    if (resto > 16) {
      const frase = ajustar(ctx, `${textoTiposDePlanes(r.planesLista)}, sin hacer la maleta.`,
        { fuente: (s) => `italic 400 ${s}px ${SERIF}`, tamano: 15, ancho: anchoCol, maxLineas: Math.max(1, Math.floor(resto / 19)), minimo: 0.8 });
      ctx.font = `italic 400 ${frase.tamano}px ${SERIF}`;
      ctx.fillStyle = C.suave;
      let yl = cy + 38;
      for (const l of frase.lineas) {
        yl += frase.tamano * 1.3;
        ctx.fillText(l, px, yl);
      }
    }
  } else {
    ctx.font = `italic 400 13px ${SERIF}`;
    ctx.fillStyle = C.suave;
    ctx.fillText('Este año, todo fueron escapadas.', px, yCol + 22);
  }

  // Retos completados: el destacado entre comillas y cuántos más.
  titulo(`RETOS COMPLETADOS · ${r.retosHechos.length}`, xRetos, yCol);
  const destacado = retoDestacado(r.retosHechos);
  if (destacado) {
    const maxLineas = Math.max(1, Math.floor((altoCol - 40) / 27));
    const cita = ajustar(ctx, `«${destacado.texto}»`, { fuente: (s) => `italic 700 ${s}px ${SERIF}`, tamano: 22, ancho: anchoCol, maxLineas: Math.min(5, maxLineas), minimo: 0.65 });
    ctx.font = `italic 700 ${cita.tamano}px ${SERIF}`;
    ctx.fillStyle = C.tinta;
    let yl = yCol + 6;
    for (const l of cita.lineas) {
      yl += cita.tamano * 1.22;
      ctx.fillText(l, xRetos, yl);
    }
    ctx.font = `600 11px ${SANS}`;
    ctx.fillStyle = C.coral;
    const resto = r.retosHechos.length - 1;
    ctx.fillText(unaLinea(ctx, `— en ${destacado.viaje}${resto > 0 ? ` · y ${resto} ${resto === 1 ? 'reto más' : 'retos más'}` : ''}`,
      { fuente: (s) => `600 ${s}px ${SANS}`, tamano: 11, ancho: anchoCol, minimo: 0.75 }), xRetos, yl + 18);
  } else {
    ctx.font = `italic 400 13px ${SERIF}`;
    ctx.fillStyle = C.suave;
    ctx.fillText('Los retos os esperan el año que viene.', xRetos, yCol + 22);
  }

  // Abajo: la mejor, el mes más viajero y lo gastado, en tres cajitas.
  const datos = [];
  const media = r.mejor && mediaValoracion(r.mejor.valoracion);
  if (media) datos.push(['LA MEJOR', `${r.mejor.titulo} · ★ ${media.toFixed(1).replace('.', ',')}`]);
  if (r.mes) datos.push(['EL MES MÁS VIAJERO', r.mes]);
  if (r.gastado > 0) datos.push(['GASTADO EN TOTAL', new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(r.gastado)]);
  if (datos.length) {
    const anchoDato = (ancho - 10 * (datos.length - 1)) / datos.length;
    datos.forEach(([etiqueta, valor], i) => {
      const x = px + i * (anchoDato + 10);
      cajaRedonda(ctx, x, yStats, anchoDato, 36, 10);
      ctx.fillStyle = '#fffdf8';
      ctx.fill();
      ctx.strokeStyle = C.linea;
      ctx.stroke();
      ctx.fillStyle = C.suave;
      espaciado(ctx, 0.8);
      ctx.fillText(unaLinea(ctx, etiqueta, { fuente: (s) => `600 ${s}px ${SANS}`, tamano: 8, ancho: anchoDato - 16, minimo: 0.8 }), x + 9, yStats + 13);
      espaciado(ctx, 0);
      ctx.fillStyle = C.tinta;
      ctx.fillText(unaLinea(ctx, valor, { fuente: (s) => `700 ${s}px ${SERIF}`, tamano: 13, ancho: anchoDato - 16, minimo: 0.7 }), x + 9, yStats + 29);
    });
  }

  // El pie.
  ctx.fillStyle = C.coral;
  ctx.beginPath();
  ctx.arc(px + 11, yPie, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `11px ${EMOJI}`;
  ctx.textAlign = 'center';
  ctx.fillText('✈️', px + 11, yPie + 4);
  ctx.textAlign = 'left';
  const nuevos = r.sellosNuevos === 0 ? 'Este año repetisteis destinos'
    : r.sellosNuevos === 1 ? '1 sello nuevo en el pasaporte' : `${r.sellosNuevos} sellos nuevos en el pasaporte`;
  ctx.fillStyle = C.suave;
  ctx.fillText(unaLinea(ctx, nuevos, { fuente: (s) => `600 ${s}px ${SERIF}`, tamano: 12, ancho: ancho - 40, minimo: 0.8 }), px + 30, yPie + 4);

  // Los sellos del año, lo último: estampados en tinta al lado de las cifras.
  const giros = [-9, 7, -3];
  const posiciones = [[W - 112, ALTO_CENEFA + 64], [W - 160, ALTO_CENEFA + 98], [W - 74, ALTO_CENEFA + 118]];
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.88;
  sellos.forEach((img, i) => {
    if (!img) return;
    const [cx, cy] = posiciones[i];
    const lado = i === 0 ? 112 : 92;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((giros[i] * Math.PI) / 180);
    ctx.drawImage(img, -lado / 2, -lado / 2, lado, lado);
    ctx.restore();
  });
  ctx.restore();

  return new Promise((listo, fallo) => lienzo.toBlob((b) => (b ? listo(b) : fallo(new Error('sin imagen'))), 'image/png'));
}

/** Días de viaje de cada mes del año (para el gráfico del pase). */
export function diasPorMes(viajes, ano) {
  const meses = Array(12).fill(0);
  for (const e of viajes) {
    for (let d = 1; d <= totalDias(e); d++) {
      const f = fechaParaDia(e, d);
      if (f.getFullYear() === ano) meses[f.getMonth()] += 1;
    }
  }
  return meses;
}
