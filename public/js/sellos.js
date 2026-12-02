// ============================================================================
// SELLOS DE VIAJE (como Sellos.swift y CatalogoSellos.swift del iPhone).
// Estilo sellos Eki de las estaciones de Japón. Cada escapada ya vivida consigue un sello:
//  · Ciudades famosas: sello DETALLADO con su monumento dibujado a trazos.
//  · Otras ciudades conocidas: sello SENCILLO con un icono.
//  · El resto: sello GENÉRICO del país (borde perforado) con la ciudad debajo.
// Se dibuja en el navegador (SVG), sin imágenes ni internet. La forma, la tinta, el giro
// y el desgaste salen iguales que en el iPhone para el mismo viaje (misma semilla djb2 +
// SplitMix64). Los iconos de Apple (SF Symbols) no existen en la web: aquí van dibujados
// a trazos, parecidos.
// ============================================================================

import { normalizarTexto } from './modelos.js';
import { nombrePais } from './vistas/estadisticas.js';

// ----- Semilla (igual que el iPhone) -------------------------------------------------------

const MASCARA = (1n << 64n) - 1n;

/** djb2 sobre los bytes UTF-8: la misma escapada da siempre la misma semilla. */
export function semilla(texto) {
  let h = 5381n;
  for (const b of new TextEncoder().encode(String(texto))) h = (h * 33n + BigInt(b)) & MASCARA;
  return h;
}

/** SplitMix64: números entre 0 y 1, siempre los mismos para la misma semilla. */
function generador(s) {
  let estado = s;
  return () => {
    estado = (estado + 0x9E3779B97F4A7C15n) & MASCARA;
    let z = estado;
    z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & MASCARA;
    z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & MASCARA;
    z ^= z >> 31n;
    return Number(z >> 11n) / 2 ** 53;
  };
}

// ----- Tintas y formas -------------------------------------------------------------------

/** Tintas fijas (no cambian en modo oscuro: son tinta sobre papel). Mismo orden que el iPhone. */
const TINTAS = {
  rojo: '#B83A2E', granate: '#8C2D4A', morado: '#6B3FA0', anil: '#2B4C8C',
  pizarra: '#3D5A80', turquesa: '#1F6F78', verde: '#2E7D5B', ocre: '#A0662A'
};
const LISTA_TINTAS = Object.keys(TINTAS);
const FORMAS_SENCILLAS = ['circulo', 'redondeado', 'octogono', 'hexagono'];

export const colorTinta = (t) => TINTAS[t] || TINTAS.rojo;

// ----- Iconos (en una caja de 50 × 50; equivalen a los SF Symbols del iPhone) -------------------

const ICONOS = {
  'sun.max': { d: 'M25 4 V10 M25 40 V46 M4 25 H10 M40 25 H46 M10.2 10.2 L14.4 14.4 M35.6 35.6 L39.8 39.8 M10.2 39.8 L14.4 35.6 M35.6 14.4 L39.8 10.2', c: [[25, 25, 9]] },
  'building.2': { d: 'M8 46 V18 H24 V46 M24 46 V8 H42 V46 M4 46 H46 M12 24 H20 M12 31 H20 M12 38 H20 M29 15 H37 M29 22 H37 M29 29 H37 M29 36 H37' },
  'beach.umbrella': { d: 'M6 22 Q25 0 44 22 Q35 16 25 22 Q15 16 6 22 Z M25 22 L32 44 M4 46 H46' },
  'fork.knife': { d: 'M12 6 V18 Q12 25 18 25 Q24 25 24 18 V6 M18 6 V46 M34 46 V6 Q43 14 41 30 H34' },
  'figure.walk': { d: 'M27 15 L22 30 L14 45 M22 30 L30 36 L32 46 M25 19 L16 26 M26 18 L35 25', c: [[28, 8, 4]] },
  crown: { d: 'M8 38 L5 14 L16 24 L25 7 L34 24 L45 14 L42 38 Z M8 44 H42' },
  'books.vertical': { d: 'M7 44 V10 H15 V44 Z M18 44 V6 H26 V44 Z M29 43 L35 11 L43 13 L37 45 Z M7 16 H15 M18 12 H26' },
  'building.columns': { d: 'M4 17 L25 5 L46 17 Z M8 21 H42 M11 21 V39 M20 21 V39 M30 21 V39 M39 21 V39 M6 40 H44 M3 45 H47' },
  theatermasks: { d: 'M4 6 H26 V20 Q26 32 15 32 Q4 32 4 20 Z M22 16 H46 V31 Q46 44 34 44 Q22 44 22 31 M9 15 H13 M17 15 H21 M10 24 Q15 20 20 24 M28 26 H32 M36 26 H40 M29 36 Q34 33 39 36' },
  sailboat: { d: 'M24 4 V38 M26 6 L42 34 H26 Z M22 11 L8 34 H22 Z M5 39 H45 L38 46 H12 Z' },
  'music.note': { d: 'M18 38 V9 L40 4 V32 M18 14 L40 9', c: [[13, 38, 5], [35, 32, 5]] },
  'mountain.2': { d: 'M2 44 L18 14 L29 32 L36 22 L48 44 Z M13 23 L18 27 L23 23' },
  wineglass: { d: 'M14 4 H36 Q38 26 25 28 Q12 26 14 4 Z M25 28 V44 M15 46 H35 M15 14 H35' },
  'water.waves': { d: 'M3 15 q5.5 -6 11 0 t11 0 t11 0 t11 0 M3 26 q5.5 -6 11 0 t11 0 t11 0 t11 0 M3 37 q5.5 -6 11 0 t11 0 t11 0 t11 0' },
  'cup.and.saucer': { d: 'M9 16 H35 V27 Q35 37 22 37 Q9 37 9 27 Z M35 19 Q43 19 43 25 Q43 30 35 30 M4 42 H42 M16 5 Q13 9 16 12 M23 4 Q20 8 23 12' },
  ferry: { d: 'M4 31 H46 L40 41 H10 Z M12 31 V22 H38 V31 M18 22 V14 H31 V22 M2 47 q4 -3 8 0 t8 0 t8 0 t8 0 t8 0 t8 0' },
  leaf: { d: 'M8 42 Q5 8 42 6 Q45 40 8 42 Z M8 42 L33 15' },
  bicycle: { d: 'M12 34 L20 18 H32 L38 34 M20 18 L26 34 L32 18 M17 13 H24 M31 12 H37', c: [[12, 34, 9], [38, 34, 9]] },
  snowflake: { d: 'M25 4 V46 M7 14.5 L43 35.5 M7 35.5 L43 14.5 M20 7 L25 12 L30 7 M20 43 L25 38 L30 43' },
  sparkles: { d: 'M21 6 Q23 22 37 25 Q23 28 21 44 Q19 28 5 25 Q19 22 21 6 Z M40 4 Q41 10 46 11 Q41 12 40 18 Q39 12 34 11 Q39 10 40 4 Z' },
  tree: { d: 'M25 3 L9 25 H18 L6 40 H44 L32 25 H41 Z M25 40 V47' },
  camera: { d: 'M4 16 H14 L18 10 H32 L36 16 H46 V42 H4 Z', c: [[25, 29, 8]] },
  car: { d: 'M4 34 V26 L10 16 H38 L44 26 V34 Z M4 26 H44', c: [[13, 37, 4.5], [37, 37, 4.5]] },
  'globe.europe.africa': { d: 'M5 25 H45 M25 5 Q12 25 25 45 Q38 25 25 5 M9 14 H41 M9 36 H41', c: [[25, 25, 20]] },
  tram: { d: 'M10 10 H40 V38 H10 Z M10 25 H40 M16 38 L12 46 M34 38 L38 46 M18 4 H32 M25 4 V10', c: [[16, 32, 2], [34, 32, 2]] },
  'moon.stars': { d: 'M28 6 Q12 10 12 26 Q12 43 31 44 Q19 37 19 26 Q19 14 28 6 Z M38 12 L39.5 16 L44 17 L39.5 18 L38 22 L36.5 18 L32 17 L36.5 16 Z' },
  star: { d: 'M25 4 L30.3 18.7 L46 19.1 L33.6 28.6 L38 43.6 L25 34.8 L12 43.6 L16.4 28.6 L4 19.1 L19.7 18.7 Z' }
};

// ----- Catálogo (el mismo que CatalogoSellos.swift) -------------------------------------------

const c = (x, y, r) => [x, y, r];
const detallada = (nombre, pais, forma, tinta, { alias = [], trazos, finos = '', circulos = [] }) =>
  ({ nombre, alias, pais, forma, tinta, dibujo: { trazos, finos, circulos }, simbolo: null });

function sencilla(nombre, pais, simbolo, alias = []) {
  const h = semilla(nombre);
  return {
    nombre, alias, pais, simbolo, dibujo: null,
    forma: FORMAS_SENCILLAS[Number(h % 4n)],
    tinta: LISTA_TINTAS[Number((h / 4n) % BigInt(LISTA_TINTAS.length))]
  };
}

const DETALLADAS = [
  detallada('Madrid', 'ES', 'circulo', 'rojo', {
    trazos: 'M38 28 L50 16 L62 28 M26 28 H74 V36 H26 Z M0 36 H100 V42 H0 Z M4 42 H96 V80 H4 Z M26 80 V60 Q32 52 38 60 V80 M44 80 V56 Q50 48 56 56 V80 M62 80 V60 Q68 52 74 60 V80 M8 60 H16 V80 H8 Z M84 60 H92 V80 H84 Z',
    finos: 'M80.9 23.2 L89.9 12.5 M66.4 14.9 L71.2 3 M50 12 V2 M33.6 14.9 L28.8 3 M19.1 23.2 L10.1 12.5 M20 46 V54 M80 46 V54 M42 46 V52 M58 46 V52' }),
  detallada('Barcelona', 'ES', 'hexagono', 'turquesa', {
    trazos: 'M20 58 V36 Q24 14 28 36 V58 M34 58 V28 Q38 4 42 28 V58 M58 58 V28 Q62 4 66 28 V58 M72 58 V36 Q76 14 80 36 V58 M45 58 V20 Q50 -6 55 20 V58 M14 80 V58 H86 V80 M42 80 V66 Q50 54 58 66 V80',
    finos: 'M24 40 V54 M38 30 V54 M62 30 V54 M76 40 V54 M50 24 V54 M18 64 V74 M26 64 V74 M74 64 V74 M82 64 V74',
    circulos: [c(38, 13, 1.5), c(62, 13, 1.5), c(24, 22, 1.2), c(76, 22, 1.2), c(50, 4, 1.5)] }),
  detallada('Sevilla', 'ES', 'redondeado', 'ocre', {
    alias: ['Seville'],
    trazos: 'M40 80 V30 H60 V80 M42 30 V18 H58 V30 M45 18 V10 H55 V18 M46 10 Q50 3 54 10 M50 6 V0 M14 80 V66 M86 80 V68',
    finos: 'M46 48 V40 Q50 36 54 40 V48 M46 64 V58 M54 64 V58 M44 28 V23 M50 28 V21 M56 28 V23 M40 34 H60 M64 80 V70 H80 V80 M20 80 V72 H36 V80',
    circulos: [c(14, 59, 7), c(86, 61, 7)] }),
  detallada('Granada', 'ES', 'octogono', 'granate', {
    trazos: 'M6 80 V24 H94 V80 M2 24 L50 12 L98 24 M12 80 V52 Q12 38 24 38 Q36 38 36 52 V80 M40 80 V52 Q40 30 50 30 Q60 30 60 52 V80 M64 80 V52 Q64 38 76 38 Q88 38 88 52 V80',
    finos: 'M10 28 H90 M44 20 H56 M24 32 V35 M50 22 V26 M76 32 V35 M8 80 V30 M92 80 V30' }),
  detallada('París', 'FR', 'octogono', 'pizarra', {
    alias: ['Paris'],
    trazos: 'M30 80 Q42 56 46 30 L48 8 M70 80 Q58 56 54 30 L52 8 M50 8 V0 M36 80 Q50 62 64 80 M37 54 H63 V58 H37 Z M44 29 H56 V32 H44 Z M47 8 H53 V10 H47 Z',
    finos: 'M42 58 L50 68 L58 58 M46 32 L54 52 M54 32 L46 52 M47.5 12 L52.5 28 M52.5 12 L47.5 28 M8 80 Q12 72 16 80 M84 80 Q88 72 92 80' }),
  detallada('Roma', 'IT', 'redondeado', 'morado', {
    alias: ['Rome'],
    trazos: 'M0 80 V44 Q50 30 86 33 L90 38 L94 34 L97 40 L100 39 V80 Z M4 80 V74 Q9 68 14 74 V80 M17 80 V74 Q22 68 27 74 V80 M30 80 V74 Q35 68 40 74 V80 M43 80 V74 Q48 68 53 74 V80 M56 80 V74 Q61 68 66 74 V80 M69 80 V74 Q74 68 79 74 V80 M82 80 V74 Q87 68 92 74 V80',
    finos: 'M0 56 Q50 46 100 54 M0 68 Q50 61 100 67 M5 65 V61 Q9 57 13 61 V65 M18 64 V60 Q22 56 26 60 V64 M31 63 V59 Q35 55 39 59 V63 M44 63 V59 Q48 55 52 59 V63 M57 63 V59 Q61 55 65 59 V63 M70 63 V59 Q74 55 78 59 V63 M83 64 V60 Q87 56 91 60 V64 M8 49 V45 M20 46 V42 M32 44 V40 M44 43 V39 M56 43 V39 M68 43 V39' }),
  detallada('Florencia', 'IT', 'circulo', 'granate', {
    alias: ['Firenze', 'Florence'],
    trazos: 'M28 50 Q30 18 50 16 Q70 18 72 50 Z M46 16 V8 H54 V16 M50 8 V2 M24 50 H76 V58 H24 Z M14 58 H80 V80 H14 Z M84 80 V22 H94 V80',
    finos: 'M50 16 V50 M38 20 Q36 34 37 50 M62 20 Q64 34 63 50 M22 66 V74 M32 66 V74 M42 66 V74 M52 66 V74 M62 66 V74 M72 66 V74 M86 30 H92 M86 44 H92 M86 58 H92 M84 22 L89 16 L94 22' }),
  detallada('Venecia', 'IT', 'hexagono', 'verde', {
    alias: ['Venezia', 'Venice'],
    trazos: 'M4 58 Q50 26 96 58 M18 58 Q50 40 82 58 M4 58 H18 M82 58 H96 M10 72 Q48 82 86 70 L92 64 M10 72 L6 66',
    finos: 'M34 41 V33 L42 27 L50 33 L58 27 L66 33 V41 M60 72 V62 M60 64 L70 76 M57 62 H63 M0 78 Q6 75 12 78 T24 78 T36 78 T48 78 T60 78 T72 78 T84 78 T96 78',
    circulos: [c(60, 59.5, 2.5)] }),
  detallada('Londres', 'GB', 'redondeado', 'rojo', {
    alias: ['London'],
    trazos: 'M40 80 V30 H60 V80 M41 30 V14 H59 V30 M41 14 L50 0 L59 14 M60 80 V52 H100 V80',
    finos: 'M44 80 V36 M56 80 V36 M40 44 H60 M40 58 H60 M50 22 V18 M50 22 L53 23 M66 60 V68 M74 60 V68 M82 60 V68 M90 60 V68 M60 52 L64 46 L68 52 M76 52 L80 46 L84 52 M92 52 L96 46 L100 52 M0 80 V64 H20 V80 M4 64 L10 58 L16 64',
    circulos: [c(50, 22, 6)] }),
  detallada('Ámsterdam', 'NL', 'hexagono', 'ocre', {
    alias: ['Amsterdam'],
    trazos: 'M8 66 V36 H11 V31 H14 V26 H22 V31 H25 V36 H28 V66 M30 66 V30 Q34 30 34 24 Q40 14 46 24 Q46 30 50 30 V66 M52 66 V32 H55 V27 H58 V20 H66 V27 H69 V32 H72 V66 M74 66 V34 L84 22 L94 34 V66 M2 66 H98',
    finos: 'M12 42 h4 v6 h-4 z M20 42 h4 v6 h-4 z M12 54 h4 v6 h-4 z M20 54 h4 v6 h-4 z M34 42 h4 v6 h-4 z M42 42 h4 v6 h-4 z M34 54 h4 v6 h-4 z M42 54 h4 v6 h-4 z M56 42 h4 v6 h-4 z M64 42 h4 v6 h-4 z M56 54 h4 v6 h-4 z M64 54 h4 v6 h-4 z M78 42 h4 v6 h-4 z M86 42 h4 v6 h-4 z M78 54 h4 v6 h-4 z M86 54 h4 v6 h-4 z M2 72 q6 -4 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 M8 78 q6 -4 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0' }),
  detallada('Berlín', 'DE', 'octogono', 'pizarra', {
    alias: ['Berlin'],
    trazos: 'M4 34 H96 V42 H4 Z M30 26 H70 V34 H30 Z M44 26 V20 L50 14 L56 20 V26 M6 42 V80 M10 42 V80 M23 42 V80 M27 42 V80 M40 42 V80 M44 42 V80 M56 42 V80 M60 42 V80 M73 42 V80 M77 42 V80 M90 42 V80 M94 42 V80',
    finos: 'M4 38 H96 M34 30 H66 M46 14 L42 10 M54 14 L58 10 M5 46 H11 M22 46 H28 M39 46 H45 M55 46 H61 M72 46 H78 M89 46 H95' }),
  detallada('Atenas', 'GR', 'circulo', 'anil', {
    alias: ['Athens', 'Athina'],
    trazos: 'M2 80 H98 M6 76 H94 M10 72 H90 M10 40 H90 V34 H10 Z M8 34 L50 16 L92 34 M14 72 V40 M24 72 V40 M34 72 V40 M44 72 V40 M56 72 V40 M66 72 V40 M76 72 V40 M86 72 V40',
    finos: 'M2 80 V76 H6 M98 80 V76 H94 M6 76 V72 H10 M94 76 V72 H90 M30 30 L50 22 L70 30 M12 37 H88' }),
  detallada('Lisboa', 'PT', 'octogono', 'ocre', {
    alias: ['Lisbon'],
    trazos: 'M14 80 V62 H86 V80 M36 62 V36 H64 V62 M34 36 H66 V30 H34 Z M42 30 V14 H58 V30',
    finos: 'M42 14 V10 H46 V14 M50 14 V10 H54 V14 M45 52 V46 Q50 40 55 46 V52 M40 58 H60 M18 62 V58 H22 V62 M30 62 V58 H34 V62 M66 62 V58 H70 V62 M78 62 V58 H82 V62 M47 26 V20 M53 26 V20 M20 70 V76 M80 70 V76 M33 30 Q35 24 37 30 M63 30 Q65 24 67 30' }),
  detallada('Praga', 'CZ', 'hexagono', 'morado', {
    alias: ['Prague', 'Praha'],
    trazos: 'M14 80 V30 L22 16 L30 30 V80 M30 64 H100 M30 70 Q42 58 54 70 Q66 58 78 70 Q90 58 100 70 M60 40 V26 L64 18 L68 26 V40 M76 40 V22 L80 10 L84 22 V40 M56 40 H90',
    finos: 'M18 30 H26 M22 16 V10 M19 44 V52 M25 44 V52 M18 80 V72 Q22 68 26 72 V80 M42 64 V58 M58 64 V58 M74 64 V58 M90 64 V58 M40 58 H44 M56 58 H60 M72 58 H76 M88 58 H92 M86 40 Q90 34 94 40' }),
  detallada('Estambul', 'TR', 'circulo', 'turquesa', {
    alias: ['Istanbul', 'Estanbul'],
    trazos: 'M28 52 Q50 20 72 52 M16 60 Q22 50 28 52 M72 52 Q78 50 84 60 M14 60 H86 V80 H14 Z M4 80 V26 H8 V80 M4 26 L6 14 L8 26 M92 80 V26 H96 V80 M92 26 L94 14 L96 26 M50 36 V28',
    finos: 'M3 44 H9 M91 44 H97 M3 58 H9 M91 58 H97 M22 66 V74 M32 66 V74 M42 66 V74 M58 66 V74 M68 66 V74 M78 66 V74 M30 52 H70',
    circulos: [c(50, 26, 1.5)] }),
  detallada('Nueva York', 'US', 'redondeado', 'verde', {
    alias: ['New York', 'New York City', 'NYC', 'Manhattan'],
    trazos: 'M36 80 V58 H64 V80 M32 80 H68 M42 58 L44 32 Q50 28 56 32 L58 58 M55 32 L62 10 M60 10 H64 L63 6 H61 Z',
    finos: 'M46 22 L43 17 M50 21 V15 M54 22 L57 17 M44 38 L39 46 M62 6 Q60 3 62 0 Q64 3 62 6 M70 80 V50 H76 V40 H82 V80 M84 80 V56 H92 V80 M6 80 V54 H14 V46 H20 V80 M22 80 V60 H28 V80 M40 64 H60',
    circulos: [c(50, 25, 4)] }),
  detallada('Tokio', 'JP', 'octogono', 'anil', {
    alias: ['Tokyo'],
    trazos: 'M0 72 L24 32 L28 35 L32 31 L36 35 L40 32 L62 66 M62 80 L72 14 M88 80 L78 14 M75 14 V4 M66 46 H84 V51 H66 Z M69 26 H81 V30 H69 Z',
    finos: 'M20 38 L24 41 L28 38 L32 42 L36 38 L40 41 L43 38 M65.5 58 H84.5 M64 68 H86 M65.5 58 L86 68 M84.5 58 L64 68 M67 51 L83 58 M83 51 L67 58 M70 30 L83 46 M80 30 L67 46 M72.5 15 L79.5 26 M77.5 15 L70.5 26 M62 80 Q75 70 88 80 M0 78 q5 -4 10 0 t10 0 t10 0 t10 0 t10 0 t10 0' }),
  detallada('Kioto', 'JP', 'circulo', 'rojo', {
    alias: ['Kyoto'],
    trazos: 'M12 18 Q50 8 88 18 L86 22 Q50 14 14 22 Z M20 32 H80 M27 22 V80 M33 22 V80 M67 22 V80 M73 22 V80 M47 22 V32 M53 22 V32',
    finos: 'M0 62 Q10 54 22 58 M78 58 Q90 54 100 62 M24 80 H36 M64 80 H76 M22 36 H78' }),
  detallada('El Cairo', 'EG', 'hexagono', 'ocre', {
    alias: ['Cairo', 'Giza', 'Guiza'],
    trazos: 'M14 80 L38 44 L62 80 M53.2 66.8 L70 36 L96 80 M0 80 L7 71 L14 80',
    finos: 'M38 44 L44 80 M70 36 L76 80 M84 4 V1 M94 14 H97 M76.9 6.9 L74.8 4.8 M91.1 6.9 L93.2 4.8 M30 56 H46 M24 66 H52',
    circulos: [c(84, 14, 6)] }),
  detallada('Marrakech', 'MA', 'redondeado', 'rojo', {
    alias: ['Marrakesh', 'Marraquech'],
    trazos: 'M40 80 V20 H60 V80 M44 20 V10 H56 V20 M50 10 V5',
    finos: 'M46 38 V30 Q50 25 54 30 V38 M46 58 V50 Q50 45 54 50 V58 M40 20 V17 H44 V20 M48 20 V17 H52 V20 M56 20 V17 H60 V20 M40 66 H60 M16 80 V58 M16 58 Q10 56 6 60 M16 58 Q22 56 26 60 M16 58 Q12 52 8 52 M16 58 Q20 52 24 52 M84 80 V62 M84 62 Q78 60 74 64 M84 62 Q90 60 94 64 M84 62 Q80 56 76 56 M84 62 Q88 56 92 56',
    circulos: [c(50, 3.2, 1.6)] }),
  detallada('Río de Janeiro', 'BR', 'circulo', 'verde', {
    alias: ['Rio de Janeiro', 'Rio'],
    trazos: 'M0 80 Q30 50 44 40 L56 40 Q70 50 100 80 M50 40 V20 M36 22 H64 M47 40 L50 26 L53 40',
    finos: 'M2 80 Q6 58 14 60 Q20 62 22 72 M60 78 q5 -3 10 0 t10 0 t10 0 t10 0 M50 9 V5 M40 11 L37 8 M60 11 L63 8',
    circulos: [c(50, 16, 3)] }),
  detallada('San Francisco', 'US', 'octogono', 'rojo', {
    trazos: 'M24 80 V14 M30 80 V14 M70 80 V14 M76 80 V14 M0 56 H100 M27 14 Q50 90 73 14 M0 40 Q16 44 27 14 M73 14 Q84 44 100 40',
    finos: 'M24 26 H30 M24 40 H30 M70 26 H76 M70 40 H76 M34 33.6 V56 M40 44.8 V56 M46 50.9 V56 M54 50.9 V56 M60 44.8 V56 M66 33.6 V56 M0 60 H100 M0 72 q5 -3 10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0' }),
  detallada('Sídney', 'AU', 'hexagono', 'turquesa', {
    alias: ['Sydney'],
    trazos: 'M10 70 Q20 30 40 34 L34 70 M30 70 Q42 22 64 28 L54 70 M52 70 Q66 30 86 40 L76 70 M4 70 H96 V76 H4 Z',
    finos: 'M20 52 L34 42 M40 46 L56 32 M62 54 L78 44 M0 80 q5 -3 10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0' }),
  detallada('Dubái', 'AE', 'redondeado', 'pizarra', {
    alias: ['Dubai'],
    trazos: 'M44 80 L46 40 L48 20 L50 0 L52 20 L54 40 L56 80 M38 80 V64 H44.8 M62 80 V64 H55.2',
    finos: 'M46 40 H54 M47 30 H53 M48 20 H52 M45 60 H55 M0 80 Q18 70 34 80 M66 80 Q82 68 100 80',
    circulos: [c(80, 20, 6)] }),
  detallada('Pekín', 'CN', 'octogono', 'rojo', {
    alias: ['Beijing', 'Pekin'],
    trazos: 'M30 24 Q50 12 70 24 Z M22 40 Q50 28 78 40 Z M14 56 Q50 44 86 56 Z M36 24 V35.5 M64 24 V35.5 M28 40 V52.2 M72 40 V52.2 M20 56 V64 M80 56 V64 M10 64 H90 V70 H10 Z M4 70 H96 V80 H4 Z M50 18 V10',
    finos: 'M32 58 V64 M44 58 V64 M56 58 V64 M68 58 V64 M40 42 V48 M50 42 V48 M60 42 V48 M10 67 H90',
    circulos: [c(50, 8.5, 1.5)] }),
  detallada('Bangkok', 'TH', 'circulo', 'ocre', {
    trazos: 'M50 0 L46 20 Q40 30 38 44 L30 56 L26 80 M50 0 L54 20 Q60 30 62 44 L70 56 L74 80 M8 80 L14 56 L20 80 M80 80 L86 56 L92 80',
    finos: 'M44 20 H56 M40 30 H60 M36 44 H64 M29 60 H71 M27 70 H73 M48 10 H52 M14 56 V52 M86 56 V52 M10 70 H18 M82 70 H90' })
];

const SENCILLAS = [
  // España
  sencilla('Valencia', 'ES', 'sun.max'),
  sencilla('Bilbao', 'ES', 'building.2'),
  sencilla('Málaga', 'ES', 'beach.umbrella', ['Malaga']),
  sencilla('San Sebastián', 'ES', 'fork.knife', ['Donostia', 'San Sebastian']),
  sencilla('Santiago de Compostela', 'ES', 'figure.walk', ['Santiago']),
  sencilla('Toledo', 'ES', 'crown'),
  sencilla('Salamanca', 'ES', 'books.vertical'),
  sencilla('Córdoba', 'ES', 'building.columns', ['Cordoba']),
  sencilla('Mérida', 'ES', 'theatermasks', ['Merida']),
  sencilla('Palma', 'ES', 'sailboat', ['Palma de Mallorca', 'Mallorca']),
  sencilla('Ibiza', 'ES', 'music.note', ['Eivissa']),
  sencilla('Tenerife', 'ES', 'mountain.2'),
  // Europa
  sencilla('Oporto', 'PT', 'wineglass', ['Porto']),
  sencilla('Milán', 'IT', 'building.2', ['Milano', 'Milan']),
  sencilla('Nápoles', 'IT', 'fork.knife', ['Napoli', 'Naples', 'Napoles']),
  sencilla('Viena', 'AT', 'music.note', ['Wien', 'Vienna']),
  sencilla('Budapest', 'HU', 'water.waves'),
  sencilla('Bruselas', 'BE', 'cup.and.saucer', ['Brussels', 'Bruxelles', 'Brussel']),
  sencilla('Brujas', 'BE', 'ferry', ['Brugge', 'Bruges']),
  sencilla('Dublín', 'IE', 'leaf', ['Dublin']),
  sencilla('Edimburgo', 'GB', 'crown', ['Edinburgh']),
  sencilla('Copenhague', 'DK', 'bicycle', ['Copenhagen', 'Kobenhavn', 'København']),
  sencilla('Estocolmo', 'SE', 'ferry', ['Stockholm']),
  sencilla('Oslo', 'NO', 'snowflake'),
  sencilla('Reikiavik', 'IS', 'sparkles', ['Reykjavik', 'Reykjavík']),
  sencilla('Cracovia', 'PL', 'crown', ['Krakow', 'Kraków', 'Cracow']),
  sencilla('Múnich', 'DE', 'fork.knife', ['Munich', 'München', 'Munchen']),
  sencilla('Zúrich', 'CH', 'mountain.2', ['Zurich']),
  sencilla('Niza', 'FR', 'beach.umbrella', ['Nice']),
  sencilla('Dubrovnik', 'HR', 'sailboat'),
  sencilla('Santorini', 'GR', 'sun.max', ['Santorin', 'Thira']),
  sencilla('La Valeta', 'MT', 'ferry', ['Valletta']),
  // Asia
  sencilla('Seúl', 'KR', 'building.2', ['Seoul', 'Seul']),
  sencilla('Singapur', 'SG', 'tree', ['Singapore']),
  sencilla('Hong Kong', 'HK', 'ferry'),
  sencilla('Bali', 'ID', 'leaf'),
  sencilla('Hanói', 'VN', 'bicycle', ['Hanoi']),
  sencilla('Agra', 'IN', 'building.columns'),
  // América
  sencilla('Ciudad de México', 'MX', 'sun.max', ['Mexico City', 'CDMX', 'Ciudad de Mexico']),
  sencilla('Buenos Aires', 'AR', 'music.note'),
  sencilla('Cuzco', 'PE', 'mountain.2', ['Cusco']),
  sencilla('La Habana', 'CU', 'car', ['Havana', 'Habana']),
  sencilla('Los Ángeles', 'US', 'camera', ['Los Angeles']),
  sencilla('Miami', 'US', 'beach.umbrella'),
  sencilla('Chicago', 'US', 'building.2'),
  sencilla('Toronto', 'CA', 'leaf'),
  // África
  sencilla('Ciudad del Cabo', 'ZA', 'mountain.2', ['Cape Town'])
];

/** Icono del sello genérico de cada país (si no está, un globo). */
const SIMBOLOS_PAIS = {
  ES: 'sun.max', PT: 'sailboat', IT: 'building.columns', FR: 'wineglass',
  GB: 'crown', IE: 'leaf', DE: 'tram', NL: 'bicycle', BE: 'cup.and.saucer',
  CH: 'mountain.2', AT: 'music.note', GR: 'sailboat', HR: 'sailboat', MT: 'ferry',
  CZ: 'crown', PL: 'crown', HU: 'water.waves', DK: 'bicycle', SE: 'tree',
  NO: 'snowflake', FI: 'tree', IS: 'sparkles', TR: 'moon.stars', MA: 'sun.max',
  EG: 'sun.max', JP: 'leaf', CN: 'building.columns', TH: 'sparkles', IN: 'building.columns',
  US: 'star', CA: 'leaf', MX: 'sun.max', AR: 'music.note', BR: 'leaf',
  PE: 'mountain.2', CU: 'music.note', AU: 'sun.max', NZ: 'mountain.2', ZA: 'mountain.2',
  AD: 'mountain.2', LU: 'crown', SI: 'mountain.2', SK: 'crown', RO: 'moon.stars'
};

export const CIUDADES = [...DETALLADAS, ...SENCILLAS].map((x) => ({ ...x, clave: `ciudad-${normalizarTexto(x.nombre)}` }));

const INDICE = new Map();
for (const x of CIUDADES) {
  INDICE.set(normalizarTexto(x.nombre), x);
  for (const a of x.alias) INDICE.set(normalizarTexto(a), x);
}

// ----- El sello de una escapada ------------------------------------------------------------

/** "Roma, Italia" -> "Roma" (lo que va antes de la coma), como en el iPhone. */
const tituloBusqueda = (destino) => String(destino || '').split(',')[0].trim();
const dos = (n) => String(n).padStart(2, '0');
const fechaCompleta = (f) => `${dos(f.getDate())}.${dos(f.getMonth() + 1)}.${f.getFullYear()}`;
const tintaDe = (texto) => LISTA_TINTAS[Number(semilla(texto) % BigInt(LISTA_TINTAS.length))];

/** La ciudad del catálogo para ese destino. Si el viaje es de otro país (Mérida de México), no vale. */
function ciudadDe(destino, pais) {
  const x = INDICE.get(normalizarTexto(tituloBusqueda(destino))) || INDICE.get(normalizarTexto(destino));
  if (!x) return null;
  const p = String(pais || '').trim().toUpperCase();
  return p && p !== x.pais ? null : x;
}

/**
 * El sello de una escapada (o null si no tiene destino). Mismo resultado que
 * CatalogoSellos.sello(para:) del iPhone.
 */
export function selloDe(e) {
  const ciudadTexto = tituloBusqueda(e.destino);
  const pais = String(e.paisCodigo || '').trim().toUpperCase();
  const s = semilla(e.id);
  const ciudad = ciudadDe(e.destino, pais);
  if (ciudad) {
    return {
      clave: ciudad.clave, titulo: ciudad.nombre, subtitulo: null, fecha: fechaCompleta(e.fechaInicio),
      forma: ciudad.forma, tinta: ciudad.tinta, dibujo: ciudad.dibujo, simbolo: ciudad.simbolo, semilla: s
    };
  }
  if (pais) {
    const np = nombrePais(pais);
    const mismo = normalizarTexto(np) === normalizarTexto(ciudadTexto);
    return {
      clave: `pais-${pais}`, titulo: np, subtitulo: ciudadTexto && !mismo ? ciudadTexto : null,
      fecha: String(e.fechaInicio.getFullYear()), forma: 'perforado', tinta: tintaDe(pais),
      dibujo: null, simbolo: SIMBOLOS_PAIS[pais] || 'globe.europe.africa', semilla: s
    };
  }
  if (!ciudadTexto) return null;
  return {
    clave: `lugar-${normalizarTexto(ciudadTexto)}`, titulo: ciudadTexto, subtitulo: null,
    fecha: String(e.fechaInicio.getFullYear()), forma: 'perforado', tinta: tintaDe(ciudadTexto),
    dibujo: null, simbolo: 'globe.europe.africa', semilla: s
  };
}

/** El sello de una ciudad que aún no tenéis (sin fecha), para verlo en gris. */
export function selloDeMuestra(x) {
  return {
    clave: x.clave, titulo: x.nombre, subtitulo: null, fecha: '··.··.····', forma: x.forma,
    tinta: x.tinta, dibujo: x.dibujo, simbolo: x.simbolo, semilla: semilla(x.nombre)
  };
}

export const descripcionSello = (s) => `Sello de ${s.titulo}${s.subtitulo ? `, ${s.subtitulo}` : ''}, ${s.fecha}`;

// ----- El dibujo (SVG de 200 × 200, centro en 100, 100) ----------------------------------------

const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
const MONO = 'ui-monospace, "SF Mono", Consolas, "Courier New", monospace';

let lienzoMedidas = null;
/** Tamaño de letra para que el texto quepa en `ancho` (como el iPhone: encoge, nunca crece). */
function tamanoQueCabe(texto, tamano, ancho, peso, familia) {
  try {
    lienzoMedidas ||= document.createElement('canvas').getContext('2d');
    lienzoMedidas.font = `${peso} ${tamano}px ${familia}`;
    const medido = lienzoMedidas.measureText(texto).width;
    return medido > ancho && medido > 0 ? Math.max(6, (tamano * ancho) / medido) : tamano;
  } catch {
    return tamano;
  }
}

const escXml = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

function poligono(lados, radio, inicio) {
  const puntos = [];
  for (let i = 0; i < lados; i++) {
    const a = inicio + (i * 2 * Math.PI) / lados;
    puntos.push(`${(100 + Math.cos(a) * radio).toFixed(2)},${(100 + Math.sin(a) * radio).toFixed(2)}`);
  }
  return `<polygon points="${puntos.join(' ')}"`;
}

/** La silueta del sello (abierta: se cierra con los atributos que se le pongan). */
function silueta(forma, r) {
  switch (forma) {
    case 'redondeado': {
      const m = r * 0.92;
      return `<rect x="${100 - m}" y="${100 - m}" width="${m * 2}" height="${m * 2}" rx="${r * 0.26}"`;
    }
    case 'octogono': return poligono(8, r / Math.cos(Math.PI / 8), Math.PI / 8);
    case 'hexagono': return poligono(6, r * 1.09, 0);
    default: return `<circle cx="100" cy="100" r="${r}"`;
  }
}

function texto(t, x, y, tamano, ancho, peso, familia, tinta) {
  const s = tamanoQueCabe(t, tamano, ancho, peso, familia);
  return `<text x="${x}" y="${y}" font-family='${familia}' font-size="${s.toFixed(2)}" font-weight="${peso}" fill="${tinta}" stroke="none" text-anchor="middle" dominant-baseline="central">${escXml(t)}</text>`;
}

function icono(nombre, cx, cy, tinta) {
  const ic = ICONOS[nombre] || ICONOS['globe.europe.africa'];
  const circulos = (ic.c || []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  return `<g transform="translate(${cx - 25} ${cy - 25})" stroke="${tinta}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${ic.d}"/>${circulos}</g>`;
}

let contador = 0;

/**
 * El sello en SVG. `lado` en píxeles; `id` único para la máscara (si hay varios en la página).
 * Para el dibujo en lienzo (revista, anuario) se usa `imagenSello`.
 */
export function svgSello(s, lado = 120) {
  const tinta = colorTinta(s.tinta);
  const giro = Number(s.semilla % 13n) - 6;
  const mascara = `ms${++contador}`;
  let dentro = '';

  // Borde: doble, con la línea de fuera algo cortada (como un sello de goma).
  if (s.forma === 'perforado') {
    dentro += `<circle cx="100" cy="100" r="88" stroke-width="6" stroke-linecap="round" stroke-dasharray="0.1 8.6"/>`;
    dentro += `<circle cx="100" cy="100" r="79" stroke-width="1.5"/>`;
  } else {
    dentro += `${silueta(s.forma, 88)} stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="60 3 24 2 90 4" stroke-dashoffset="${Number(s.semilla % 97n)}"/>`;
    dentro += `${silueta(s.forma, 80)} stroke-width="1.2"/>`;
  }

  // Cartela con el nombre.
  dentro += `<rect x="56" y="38" width="88" height="20" rx="3" stroke-width="1.5"/>`;
  dentro += texto(s.titulo, 100, 48.5, 14, 82, 700, SERIF, tinta);

  if (s.dibujo) {
    // Monumento: la caja de 100 × 80 va en (47.5, 62) a ×1,05.
    const d = s.dibujo;
    dentro += `<g transform="translate(47.5 62) scale(1.05)" stroke-linecap="round" stroke-linejoin="round">`;
    dentro += `<path d="${d.trazos}" stroke-width="2.2"/>`;
    if (d.finos) dentro += `<path d="${d.finos}" stroke-width="1.2"/>`;
    for (const [x, y, r] of d.circulos || []) dentro += `<circle cx="${x}" cy="${y}" r="${r}" stroke-width="1.6"/>`;
    dentro += '</g>';
  } else if (s.clave.startsWith('pais-')) {
    if (s.subtitulo) dentro += texto(s.subtitulo, 100, 71, 12, 100, 600, SERIF, tinta);
    dentro += icono(s.simbolo, 100, 113, tinta);
  } else {
    dentro += icono(s.simbolo, 100, 104, tinta);
  }

  // Suelo (no en el de país) y la fecha en su recuadro.
  if (!s.clave.startsWith('pais-')) dentro += `<path d="M44 149 H156" stroke-width="2" stroke-linecap="round"/>`;
  dentro += `<rect x="68" y="155" width="64" height="15" rx="2" stroke-width="1.3"/>`;
  dentro += texto(s.fecha, 100, 163, 9.5, 58, 600, MONO, tinta);

  // Tinta gastada: puntitos sin tinta y una franja con menos presión (siempre los mismos).
  const g = generador(s.semilla);
  let gastado = '';
  for (let i = 0; i < 90; i++) {
    const angulo = g() * 2 * Math.PI;
    const distancia = Math.sqrt(g()) * 94;
    const radio = 0.5 + g() * 1.4;
    gastado += `<circle cx="${(100 + Math.cos(angulo) * distancia).toFixed(2)}" cy="${(100 + Math.sin(angulo) * distancia).toFixed(2)}" r="${radio.toFixed(2)}"/>`;
  }
  const y0 = 30 + g() * 140;
  const y1 = y0 + (g() - 0.5) * 60;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${lado}" height="${lado}" role="img" aria-label="${escXml(descripcionSello(s))}">
  <defs><mask id="${mascara}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="240" height="240">
    <rect x="-20" y="-20" width="240" height="240" fill="#fff"/>
    <g fill="#000">${gastado}</g>
    <path d="M0 ${y0.toFixed(2)} L200 ${y1.toFixed(2)}" stroke="#000" stroke-opacity="0.2" stroke-width="26"/>
  </mask></defs>
  <g transform="rotate(${giro} 100 100)">
    <g mask="url(#${mascara})" opacity="0.93" fill="none" stroke="${tinta}">${dentro}</g>
  </g>
</svg>`;
}

/** El sello como imagen (para dibujarlo en un lienzo). Promesa de HTMLImageElement o null. */
export function imagenSello(s, lado = 600) {
  return new Promise((listo) => {
    const url = URL.createObjectURL(new Blob([svgSello(s, lado)], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { listo(img); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    img.onerror = () => { listo(null); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

// ----- Pasaporte (como Pasaporte de PasaporteSellos.swift) ----------------------------------

/**
 * Los sellos de los viajes ya vividos, del primero al último. Si habéis ido dos veces al
 * mismo sitio, sale una vez con todos sus viajes. [{ sello, escapadas }]
 */
export function sellosPasaporte(escapadas, yaVivida) {
  const grupos = new Map();
  for (const e of escapadas.filter(yaVivida).sort((a, b) => a.fechaInicio - b.fechaInicio)) {
    const s = selloDe(e);
    if (!s) continue;
    if (!grupos.has(s.clave)) grupos.set(s.clave, { sello: s, escapadas: [] });
    grupos.get(s.clave).escapadas.push(e);
  }
  return [...grupos.values()];
}

/** Ciudades del catálogo que aún no tenéis (primero las detalladas). */
export function ciudadesQueFaltan(conseguidos) {
  const tengo = new Set(conseguidos.map((x) => x.sello.clave));
  return CIUDADES.filter((x) => !tengo.has(x.clave));
}
