// ============================================================================
// LA REVISTA DEL VIAJE, VERSIÓN PANTALLA GRANDE (solo web; la del iPhone no cambia).
// Una doble página apaisada (1920 × 1200 píxeles):
//  · Izquierda: la foto del destino a sangre, el título, las fechas y, colgadas
//    como polaroids, hasta tres fotos de los retos.
//  · Derecha: una cenefa típica del sitio (azulejos, trencadís, grecas…), la frase del
//    lugar, los números del viaje, vuestro momento favorito y «lo que no podía faltar».
//  · El sello del viaje (si ya lo vivisteis) va estampado encima del texto, en tinta,
//    como en un pasaporte: no ocupa sitio propio.
// ============================================================================

import { dibujarPatron } from '../tipicos.js';
import { imagenSello } from '../sellos.js';

const W = 960;              // puntos; la imagen sale a ×2
const H = 600;
const ESCALA = 2;
const ANCHO_FOTO = 450;
const ALTO_CENEFA = 44;
const LADO_SELLO = 150;
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

/**
 * Dibuja la doble página. `d` son los datos de la revista (preparar) con `tipico`;
 * `h` las herramientas de dibujo de revistaViaje.js. Devuelve el PNG (Blob).
 */
export async function dibujarAncha(d, h) {
  const { cargarImagen, urlDirecta, llenar, ajustar, unaLinea, recortar, cajaRedonda, espaciado, oscurecer, SERIF, SANS, C } = h;
  const lienzo = document.createElement('canvas');
  lienzo.width = W * ESCALA;
  lienzo.height = H * ESCALA;
  const ctx = lienzo.getContext('2d');
  ctx.scale(ESCALA, ESCALA);
  ctx.textBaseline = 'alphabetic';

  const [portada, selloImg, ...miniaturas] = await Promise.all([
    d.archivo ? urlDirecta(d.archivo).then((u) => cargarImagen(u, true)) : null,
    d.sello ? imagenSello(d.sello, LADO_SELLO * ESCALA) : null,
    ...d.fotos.map((f) => cargarImagen(f.foto, false))
  ]);
  const t = d.tipico;

  ctx.fillStyle = C.papel;
  ctx.fillRect(0, 0, W, H);

  // ===== Página izquierda: la foto =====
  const degradado = ctx.createLinearGradient(0, 0, ANCHO_FOTO, H);
  degradado.addColorStop(0, d.color);
  degradado.addColorStop(1, oscurecer(d.color, 0.55));
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, ANCHO_FOTO, H);
  if (portada) {
    llenar(ctx, portada, 0, 0, ANCHO_FOTO, H);
  } else {
    ctx.font = `130px ${EMOJI}`;
    ctx.textAlign = 'center';
    ctx.fillText(d.emoji, ANCHO_FOTO / 2, H / 2);
    ctx.textAlign = 'left';
  }
  let velo = ctx.createLinearGradient(0, H * 0.4, 0, H);
  velo.addColorStop(0, 'rgba(0,0,0,0)');
  velo.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = velo;
  ctx.fillRect(0, 0, ANCHO_FOTO, H);
  velo = ctx.createLinearGradient(0, 0, 0, H * 0.3);
  velo.addColorStop(0, 'rgba(0,0,0,0.5)');
  velo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = velo;
  ctx.fillRect(0, 0, ANCHO_FOTO, H * 0.3);

  const m = 28;
  const utilFoto = ANCHO_FOTO - 2 * m;
  ctx.fillStyle = '#fff';
  ctx.font = `800 14px ${SERIF}`;
  espaciado(ctx, 2.6);
  ctx.fillText('NUESTRAS ESCAPADAS', m, m + 12);
  espaciado(ctx, 0);
  ctx.font = `700 14px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.fillText(`Nº ${d.numero}`, ANCHO_FOTO - m, m + 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(m, m + 20, utilFoto, 1);

  // Las fotos de los retos, como polaroids colgadas arriba a la derecha.
  const fotos = miniaturas.filter(Boolean);
  const LADO_POLAROID = 72;
  const giros = [-6, 4, -2];
  fotos.forEach((img, i) => {
    const cx = ANCHO_FOTO - m - LADO_POLAROID / 2 - 5 - i * (LADO_POLAROID + 4);
    const cy = m + 44 + LADO_POLAROID / 2 + (i % 2) * 6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((giros[i] * Math.PI) / 180);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#fdfbf7';
    ctx.fillRect(-LADO_POLAROID / 2 - 5, -LADO_POLAROID / 2 - 5, LADO_POLAROID + 10, LADO_POLAROID + 20);
    ctx.shadowColor = 'transparent';
    llenar(ctx, img, -LADO_POLAROID / 2, -LADO_POLAROID / 2, LADO_POLAROID, LADO_POLAROID);
    ctx.restore();
  });

  // De abajo arriba: fechas, título (hasta 3 líneas) y destino.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const yFechas = H - m;
  ctx.fillText(unaLinea(ctx, d.fechas, { fuente: (s) => `500 ${s}px ${SERIF}`, tamano: 16, ancho: utilFoto, minimo: 0.8 }), m, yFechas);
  const fuenteTitulo = (s) => `700 ${s}px ${SERIF}`;
  const titulo = ajustar(ctx, d.titulo, { fuente: fuenteTitulo, tamano: 48, ancho: utilFoto, maxLineas: 3, minimo: 0.55 });
  ctx.font = fuenteTitulo(titulo.tamano);
  ctx.fillStyle = '#fff';
  const altoLinea = titulo.tamano * 1.06;
  let y = yFechas - 16 - 10 - titulo.tamano * 0.22;
  for (let i = titulo.lineas.length - 1; i >= 0; i--) {
    ctx.fillText(titulo.lineas[i], m, y);
    y -= altoLinea;
  }
  y += altoLinea - titulo.tamano * 0.82 - 10;
  if (d.destino) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    espaciado(ctx, 2);
    ctx.fillText(unaLinea(ctx, d.destino.toUpperCase(), { fuente: (s) => `600 ${s}px ${SANS}`, tamano: 12, ancho: utilFoto, minimo: 0.7 }), m, y);
    espaciado(ctx, 0);
  }

  // El lomo: una sombra suave entre las dos páginas.
  const lomo = ctx.createLinearGradient(ANCHO_FOTO, 0, ANCHO_FOTO + 18, 0);
  lomo.addColorStop(0, 'rgba(0,0,0,0.18)');
  lomo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lomo;
  ctx.fillRect(ANCHO_FOTO, 0, 18, H);

  // ===== Página derecha =====
  const X0 = ANCHO_FOTO;
  const RW = W - ANCHO_FOTO;
  dibujarPatron(ctx, t.patron, t.colores, X0, 0, RW, ALTO_CENEFA, d.titulo);
  dibujarPatron(ctx, t.patron, t.colores, X0, H - 10, RW, 10, d.titulo);
  ctx.fillStyle = 'rgba(31,27,22,0.25)';
  ctx.fillRect(X0, ALTO_CENEFA, RW, 1);
  ctx.fillRect(X0, H - 11, RW, 1);

  const px = X0 + 34;
  const ancho = RW - 68;
  y = ALTO_CENEFA + 38;

  // La frase del lugar, en grande.
  ctx.fillStyle = C.coral;
  espaciado(ctx, 1.8);
  ctx.font = `700 10px ${SANS}`;
  ctx.fillText(t.lugar ? `${t.lugar.toUpperCase()} EN UNA FRASE` : 'EL LEMA DEL VIAJE', px, y);
  espaciado(ctx, 0);
  const fuenteFrase = (s) => `italic 700 ${s}px ${SERIF}`;
  const frase = ajustar(ctx, `«${t.frase}»`, { fuente: fuenteFrase, tamano: 38, ancho, maxLineas: 2, minimo: 0.55 });
  ctx.font = fuenteFrase(frase.tamano);
  ctx.fillStyle = C.tinta;
  for (const l of frase.lineas) {
    y += frase.tamano * 1.08;
    ctx.fillText(l, px, y);
  }
  const fuenteSignificado = (s) => `400 ${s}px ${SERIF}`;
  const significado = ajustar(ctx, t.significado, { fuente: fuenteSignificado, tamano: 14, ancho, maxLineas: 2, minimo: 0.85 });
  ctx.font = fuenteSignificado(significado.tamano);
  ctx.fillStyle = C.suave;
  y += 4;
  for (const l of significado.lineas) {
    y += significado.tamano * 1.35;
    ctx.fillText(l, px, y);
  }

  y += 16;
  ctx.fillStyle = C.linea;
  ctx.fillRect(px, y, ancho, 1);

  // Los números del viaje.
  const cifras = [
    [String(d.dias), d.dias === 1 ? 'día' : 'días'],
    [String(d.planes), d.planesHechos ? 'planes hechos' : (d.planes === 1 ? 'plan' : 'planes')],
    [String(d.retos), d.retos === 1 ? 'reto' : 'retos'],
    [new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(d.gastado), 'gastado']
  ];
  const col = ancho / 4;
  ctx.textAlign = 'center';
  cifras.forEach(([valor, etiqueta], i) => {
    const cx = px + col * i + col / 2;
    ctx.fillStyle = C.tinta;
    ctx.fillText(unaLinea(ctx, valor, { fuente: (s) => `700 ${s}px ${SERIF}`, tamano: 28, ancho: col - 8, minimo: 0.6 }), cx, y + 36);
    ctx.fillStyle = C.suave;
    espaciado(ctx, 0.9);
    ctx.fillText(unaLinea(ctx, etiqueta.toUpperCase(), { fuente: (s) => `600 ${s}px ${SANS}`, tamano: 9, ancho: col - 4, minimo: 0.7 }), cx, y + 50);
    espaciado(ctx, 0);
  });
  ctx.textAlign = 'left';
  y += 62;
  ctx.fillStyle = C.linea;
  ctx.fillRect(px, y, ancho, 1);

  // Abajo del todo: «lo que no podía faltar» (o lo mejor del viaje) y el pie.
  const yPie = H - 10 - 22;
  const cosas = (t.cosas.length ? t.cosas : d.mejores).slice(0, 3);
  const ALTO_MINIMO = 104;
  const limiteCita = cosas.length ? yPie - 20 - ALTO_MINIMO - 12 - 24 : yPie - 24;

  // Vuestro momento favorito, en las líneas que quepan.
  if (d.frase) {
    const fuenteCita = (s) => `italic 400 ${s}px ${SERIF}`;
    const altoLineaCita = 17 * 1.3;
    const caben = Math.min(3, Math.floor((limiteCita - y - 18 - 16) / altoLineaCita));
    if (caben >= 1) {
      const cita = ajustar(ctx, `«${d.frase}»`, { fuente: fuenteCita, tamano: 17, ancho, maxLineas: caben, minimo: 0.8 });
      ctx.font = fuenteCita(cita.tamano);
      ctx.fillStyle = C.tinta;
      y += 8;
      for (const l of cita.lineas) {
        y += cita.tamano * 1.3;
        ctx.fillText(l, px, y);
      }
      y += 17;
      ctx.font = `600 11px ${SANS}`;
      ctx.fillStyle = C.coral;
      ctx.fillText(d.esMomento ? '— Vuestro momento favorito' : '— Vuestro recuerdo', px, y);
    }
  }

  // Si sobra mucho sitio (sin momento favorito, por ejemplo): una postal con la cenefa.
  const sitioPostal = (yPie - 20) - (y + 24) - (cosas.length ? 12 + 24 + ALTO_MINIMO : 0);
  if (sitioPostal > 70) {
    const altoPostal = Math.min(cosas.length ? 92 : 220, sitioPostal - (cosas.length ? 30 : 8));
    const yPostal = y + 20;
    ctx.save();
    cajaRedonda(ctx, px, yPostal, ancho, altoPostal, 12);
    ctx.clip();
    dibujarPatron(ctx, t.patron, t.colores, px, yPostal, ancho, altoPostal, `${d.titulo}-postal`);
    ctx.restore();
    const texto = `Recuerdo de ${d.destino || t.lugar || d.titulo}`;
    const fuentePostal = (s) => `italic 700 ${s}px ${SERIF}`;
    const linea = unaLinea(ctx, texto, { fuente: fuentePostal, tamano: 24, ancho: ancho - 80, minimo: 0.6 });
    const anchoEtiqueta = ctx.measureText(linea).width + 40;
    const altoEtiqueta = 46;
    const ex = px + (ancho - anchoEtiqueta) / 2;
    const ey = yPostal + (altoPostal - altoEtiqueta) / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    cajaRedonda(ctx, ex, ey, anchoEtiqueta, altoEtiqueta, 8);
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = C.tinta;
    ctx.textAlign = 'center';
    ctx.fillText(linea, px + ancho / 2, ey + altoEtiqueta / 2 + 8);
    ctx.textAlign = 'left';
    y = yPostal + altoPostal;
  }

  if (cosas.length) {
    // Las tarjetas crecen con el sitio que quede libre (así la página no se queda vacía).
    const libre = (yPie - 20) - (y + 40) - 12 - ALTO_MINIMO;
    const ALTO_TARJETA = ALTO_MINIMO + Math.max(0, Math.min(80, libre * 0.75));
    const yTarjetas = yPie - 20 - ALTO_TARJETA;
    const yTituloCosas = yTarjetas - 12;
    const extra = ALTO_TARJETA - ALTO_MINIMO;
    const tamEmoji = 26 + extra * 0.3;
    ctx.fillStyle = C.coral;
    espaciado(ctx, 1.8);
    ctx.font = `700 10px ${SANS}`;
    ctx.fillText(t.cosas.length ? 'LO QUE NO PODÍA FALTAR' : 'LO MEJOR DEL VIAJE', px, yTituloCosas);
    espaciado(ctx, 0);
    const hueco = 12;
    const anchoTarjeta = (ancho - hueco * (cosas.length - 1)) / cosas.length;
    cosas.forEach(([emoji, nombre, detalle], i) => {
      const tx = px + i * (anchoTarjeta + hueco);
      cajaRedonda(ctx, tx, yTarjetas, anchoTarjeta, ALTO_TARJETA, 12);
      ctx.fillStyle = '#fffdf8';
      ctx.fill();
      ctx.strokeStyle = C.linea;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = C.tinta;
      ctx.font = `${tamEmoji}px ${EMOJI}`;
      ctx.fillText(emoji, tx + 12, yTarjetas + 10 + tamEmoji);
      const dentro = anchoTarjeta - 24;
      const fuenteNombre = (s) => `700 ${s}px ${SERIF}`;
      const n = ajustar(ctx, nombre, { fuente: fuenteNombre, tamano: 15 + extra * 0.04, ancho: dentro, maxLineas: 2, minimo: 0.75 });
      ctx.font = fuenteNombre(n.tamano);
      let yt = yTarjetas + 16 + tamEmoji + extra * 0.2;
      for (const l of n.lineas) {
        yt += n.tamano * 1.15;
        ctx.fillText(l, tx + 12, yt);
      }
      if (detalle) {
        const fuenteDetalle = (s) => `400 ${s}px ${SANS}`;
        const lineasLibres = n.lineas.length > 1 ? (extra >= 14 ? 2 : 1) : 2 + (extra > 40 ? 1 : 0);
        const dt = ajustar(ctx, detalle, { fuente: fuenteDetalle, tamano: 11 + extra * 0.02, ancho: dentro, maxLineas: lineasLibres, minimo: 0.85 });
        ctx.font = fuenteDetalle(dt.tamano);
        ctx.fillStyle = C.suave;
        yt += 4;
        for (const l of dt.lineas) {
          yt += dt.tamano * 1.3;
          ctx.fillText(l, tx + 12, yt);
        }
      }
    });
  }

  // El pie: el sello de la app, la nota y de dónde es la foto.
  const radio = 11;
  ctx.fillStyle = C.coral;
  ctx.beginPath();
  ctx.arc(px + radio, yPie, radio, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `11px ${EMOJI}`;
  ctx.textAlign = 'center';
  ctx.fillText('✈️', px + radio, yPie + 4);
  ctx.textAlign = 'left';
  let xPie = px + 2 * radio + 8;
  if (d.media) {
    ctx.font = `700 13px ${SERIF}`;
    ctx.fillStyle = C.ambar;
    const estrellas = `★ ${d.media.toFixed(1).replace('.', ',')}`;
    ctx.fillText(estrellas, xPie, yPie + 4);
    xPie += ctx.measureText(estrellas).width + 10;
  }
  if (portada) {
    ctx.font = `8px ${SANS}`;
    ctx.fillStyle = C.suave;
    ctx.textAlign = 'right';
    ctx.fillText(recortar(ctx, `Foto: Wikimedia Commons · ${d.archivo}`, px + ancho - xPie - 4), px + ancho, yPie + 3);
    ctx.textAlign = 'left';
  }

  // El sello, lo último: estampado en tinta sobre la cenefa y la frase.
  if (selloImg) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.9;
    ctx.drawImage(selloImg, W - LADO_SELLO - 18, ALTO_CENEFA - 22, LADO_SELLO, LADO_SELLO);
    ctx.restore();
  }

  return new Promise((listo, fallo) => lienzo.toBlob((b) => (b ? listo(b) : fallo(new Error('sin imagen'))), 'image/png'));
}
