// ============================================================================
// REGALOS TÍPICOS DEL DESTINO (como RegalosTipicos.swift): «💡 Típico de Lisboa:
// azulejos, conservas…». Salen de tres sitios, sin repetir:
//  · La guía de Wikivoyage de la ciudad (negritas de la sección Comprar).
//  · Una lista propia por zonas de España (Toledo, Galicia, Asturias…).
//  · Una lista propia por países.
// ============================================================================

import { normalizarTexto } from './modelos.js';

const ESPANA_GENERAL = ['Turrón', 'Jamón o embutido de la zona', 'Queso de la zona', 'Aceite de oliva', 'Vino de la zona', 'Dulces típicos'];

const z = (claves, cosas) => ({ claves, cosas });
const ZONAS_ESPANA = [
  z(['toledo'], ['Mazapán de Toledo', 'Damasquinado', 'Espada toledana', 'Cerámica de Talavera']),
  z(['segovia', 'la granja'], ['Ponche segoviano', 'Judiones de La Granja', 'Cristal de La Granja']),
  z(['avila'], ['Yemas de Santa Teresa', 'Judías de El Barco']),
  z(['salamanca'], ['Jamón de Guijuelo', 'Farinato', 'Lentejas de La Armuña', 'Joyería charra']),
  z(['leon', 'astorga', 'ponferrada', 'bierzo'], ['Cecina de León', 'Mantecadas de Astorga', 'Botillo del Bierzo']),
  z(['burgos'], ['Morcilla de Burgos', 'Queso de Burgos', 'Vino de Ribera del Duero']),
  z(['valladolid', 'penafiel'], ['Vino de Ribera del Duero o Rueda', 'Queso de oveja']),
  z(['soria'], ['Mantequilla de Soria', 'Torreznos de Soria']),
  z(['cuenca'], ['Alajú', 'Resolí', 'Cerámica conquense']),
  z(['guadalajara', 'siguenza', 'alcarria'], ['Miel de la Alcarria', 'Bizcochos borrachos']),
  z(['albacete'], ['Navaja de Albacete', 'Queso manchego']),
  z(['ciudad real', 'almagro', 'la mancha', 'consuegra'], ['Queso manchego', 'Berenjenas de Almagro', 'Encaje de bolillos']),
  z(['madrid'], ['Caramelos de violeta', 'Rosquillas de San Isidro', 'Abanico', 'Barquillos']),
  z(['barcelona'], ['Cava', 'Fuet', 'Baldosa de Gaudí (panot)']),
  z(['girona', 'costa brava', 'figueres', 'cadaques'], ['Ratafía', 'Xuixo de Girona']),
  z(['tarragona', 'reus', 'salou', 'priorat'], ['Vino del Priorat', 'Avellanas de Reus', 'Vermut de Reus']),
  z(['valencia'], ['Horchata embotellada', 'Fartons', 'Arroz de Valencia', 'Cerámica de Manises', 'Abanico']),
  z(['alicante', 'benidorm', 'jijona', 'xixona'], ['Turrón de Jijona y de Alicante', 'Peladillas']),
  z(['murcia', 'cartagena'], ['Pimentón de Murcia', 'Vino de Jumilla', 'Conservas de Murcia']),
  z(['sevilla'], ['Abanico', 'Mantón de Manila', 'Tortas de aceite', 'Azulejo de Triana', 'Aceite de oliva']),
  z(['cordoba'], ['Vino de Montilla-Moriles', 'Cuero cordobés', 'Filigrana de plata', 'Pastel cordobés']),
  z(['granada', 'alhambra', 'alpujarra'], ['Cerámica de Fajalauza', 'Taracea', 'Piononos de Santa Fe', 'Farol granadino']),
  z(['malaga', 'marbella', 'nerja', 'ronda'], ['Vino dulce de Málaga', 'Pasas de Málaga', 'Aceite de oliva']),
  z(['cadiz', 'jerez', 'sanlucar', 'tarifa', 'vejer', 'conil'], ['Vino de Jerez', 'Manzanilla de Sanlúcar', 'Atún de almadraba en conserva', 'Tocino de cielo']),
  z(['huelva', 'aracena', 'jabugo', 'isla cristina'], ['Jamón ibérico de Jabugo', 'Mojama', 'Vino del Condado']),
  z(['jaen', 'ubeda', 'baeza', 'cazorla'], ['Aceite de oliva virgen extra', 'Cerámica de Úbeda']),
  z(['caceres', 'trujillo', 'merida', 'badajoz', 'extremadura', 'plasencia', 'la vera'], ['Torta del Casar', 'Pimentón de la Vera', 'Jamón ibérico de Extremadura']),
  z(['santiago', 'compostela', 'galicia', 'coruna', 'vigo', 'lugo', 'pontevedra', 'ourense', 'sanxenxo', 'rias baixas', 'cambados'],
    ['Tarta de Santiago', 'Queso tetilla', 'Licor café', 'Azabache', 'Albariño', 'Conservas de marisco']),
  z(['asturias', 'oviedo', 'gijon', 'llanes', 'cangas de onis', 'covadonga', 'cudillero'], ['Sidra', 'Queso de Cabrales', 'Fabada en lata', 'Carbayones']),
  z(['cantabria', 'santander', 'santillana', 'comillas', 'laredo', 'potes', 'santona', 'san vicente de la barquera'],
    ['Sobaos pasiegos', 'Quesadas', 'Anchoas de Santoña', 'Orujo de Liébana']),
  z(['san sebastian', 'donostia', 'bilbao', 'vitoria', 'pais vasco', 'euskadi', 'getaria', 'hondarribia', 'zarautz'],
    ['Txakoli', 'Queso Idiazabal', 'Pastel vasco', 'Anchoas del Cantábrico', 'Boina vasca']),
  z(['pamplona', 'navarra', 'olite', 'tudela'], ['Pimientos del piquillo', 'Pacharán', 'Queso Roncal', 'Espárragos de Navarra']),
  z(['logrono', 'rioja', 'haro'], ['Vino de Rioja', 'Fardelejos', 'Pimientos asados']),
  z(['zaragoza', 'huesca', 'teruel', 'aragon', 'jaca', 'albarracin'], ['Frutas de Aragón', 'Adoquines del Pilar', 'Jamón de Teruel', 'Melocotón de Calanda']),
  // Las islas, de la más concreta a la más general: «La Palma» antes que «Palma» (Mallorca).
  z(['tenerife', 'gran canaria', 'lanzarote', 'fuerteventura', 'la palma', 'canarias', 'las palmas', 'la gomera'],
    ['Mojo picón', 'Ron miel', 'Queso canario', 'Productos de aloe vera', 'Vino de Lanzarote']),
  z(['menorca', 'mahon', 'ciutadella'], ['Queso de Mahón', 'Avarcas', 'Gin de Menorca']),
  z(['ibiza', 'eivissa', 'formentera'], ['Hierbas ibicencas', 'Sal de Ibiza']),
  z(['mallorca', 'palma', 'soller', 'baleares'], ['Ensaimada', 'Sobrasada', 'Perlas de Mallorca', 'Siurell'])
];

const POR_PAIS = {
  PT: ['Azulejo', 'Conservas de sardinas', 'Vino de Oporto', 'Gallo de Barcelos', 'Artículos de corcho', 'Ginjinha'],
  FR: ['Macarons', 'Quesos franceses', 'Vino o champán', 'Mostaza de Dijon', 'Jabón de Marsella', 'Galletas de mantequilla'],
  IT: ['Limoncello', 'Pasta artesanal', 'Aceite de oliva', 'Cafetera moka y café', 'Cerámica pintada', 'Parmesano'],
  GB: ['Té inglés', 'Shortbread', 'Mermelada', 'Taza o tetera', 'Whisky escocés'],
  IE: ['Whiskey irlandés', 'Jersey de lana Aran', 'Licor de crema irlandesa', 'Té irlandés'],
  DE: ['Jarra de cerveza', 'Lebkuchen', 'Gominolas Haribo', 'Mostaza alemana', 'Vino Riesling'],
  AT: ['Bombones Mozartkugeln', 'Tarta Sacher en caja', 'Barquillos Manner', 'Vino Grüner Veltliner'],
  CH: ['Chocolate suizo', 'Navaja suiza', 'Queso Gruyère', 'Cencerro'],
  BE: ['Bombones belgas', 'Galletas speculoos', 'Cerveza belga', 'Encaje de Brujas'],
  NL: ['Stroopwafels', 'Queso Gouda o Edam', 'Bulbos de tulipán', 'Cerámica azul de Delft', 'Zuecos en miniatura'],
  LU: ['Vino del Mosela', 'Cerámica de Villeroy & Boch'],
  DK: ['Galletas danesas de mantequilla', 'Regaliz', 'Piezas de LEGO'],
  SE: ['Caballito de Dala', 'Caramelos y regaliz', 'Pan crujiente (knäckebröd)'],
  NO: ['Jersey noruego', 'Queso marrón (brunost)', 'Figura de trol', 'Salmón ahumado'],
  FI: ['Chocolate Fazer', 'Regaliz salado (salmiakki)', 'Taza de los Mumin', 'Diseño Marimekko'],
  IS: ['Jersey de lana (lopapeysa)', 'Sal islandesa', 'Chocolate islandés'],
  EE: ['Mazapán de Tallin', 'Licor Vana Tallinn'],
  LV: ['Bálsamo negro de Riga', 'Ámbar'],
  LT: ['Ámbar', 'Lino lituano'],
  CZ: ['Cristal de Bohemia', 'Marionetas', 'Granates', 'Becherovka', 'Obleas de Karlovy Vary'],
  PL: ['Cerámica de Bolesławiec', 'Ámbar', 'Vodka polaco', 'Galletas de jengibre de Toruń'],
  HU: ['Pimentón húngaro', 'Vino Tokaji', 'Pálinka', 'Salami húngaro', 'Bordados'],
  SI: ['Miel eslovena', 'Sal de Piran', 'Encaje de Idrija'],
  HR: ['Corbata croata', 'Aceite de oliva', 'Lavanda de Hvar', 'Licor marrasquino', 'Corazón de Licitar'],
  BG: ['Productos de rosa de Bulgaria', 'Rakia'],
  GR: ['Aceite de oliva', 'Miel griega', 'Ouzo', 'Ojo griego (mati)', 'Pistachos de Egina', 'Jabón de aceite de oliva'],
  MT: ['Encaje maltés', 'Cristal de Malta', 'Licor de chumbera (bajtra)'],
  TR: ['Delicias turcas (lokum)', 'Té y vasos turcos', 'Especias', 'Ojo turco (nazar)', 'Café turco'],
  MA: ['Aceite de argán', 'Babuchas', 'Lámpara de metal', 'Especias', 'Tetera y té', 'Cerámica'],
  EG: ['Papiro', 'Esencias y perfumes', 'Algodón egipcio', 'Figuras de alabastro', 'Especias'],
  JO: ['Productos del mar Muerto', 'Arena de colores de Petra'],
  AE: ['Dátiles', 'Perfume de oud', 'Café árabe'],
  US: ['Dulces y snacks americanos', 'Camiseta de una universidad', 'Salsa barbacoa', 'Taza de la ciudad'],
  CA: ['Sirope de arce', 'Galletas de arce', 'Vino de hielo', 'Salmón ahumado'],
  MX: ['Tequila o mezcal', 'Alebrijes', 'Artesanía de barro', 'Vainilla', 'Chocolate de Oaxaca'],
  CU: ['Ron cubano', 'Puros', 'Café cubano'],
  DO: ['Larimar', 'Ron dominicano', 'Mamajuana', 'Café', 'Puros'],
  CO: ['Café colombiano', 'Mochila wayúu', 'Aguardiente', 'Sombrero vueltiao'],
  PE: ['Pisco', 'Prendas de alpaca', 'Chocolate peruano', 'Café peruano'],
  AR: ['Mate y bombilla', 'Dulce de leche', 'Alfajores', 'Vino Malbec', 'Artículos de cuero'],
  BR: ['Café brasileño', 'Cachaça', 'Chanclas Havaianas', 'Cintas del Señor de Bonfim'],
  JP: ['Té matcha', 'KitKat de sabores', 'Palillos', 'Sake', 'Papelería japonesa'],
  KR: ['Cosmética coreana', 'Té de ginseng', 'Palillos de metal'],
  CN: ['Té chino', 'Seda', 'Abanico', 'Palillos'],
  TH: ['Seda tailandesa', 'Pantalones de elefantes', 'Pasta de curry', 'Bálsamo de tigre'],
  VN: ['Café vietnamita y filtro phin', 'Sombrero cónico (nón lá)', 'Laca vietnamita'],
  ID: ['Batik', 'Café de Indonesia', 'Artesanía de madera'],
  IN: ['Especias', 'Té de la India', 'Pashmina', 'Incienso'],
  AU: ['Galletas Tim Tam', 'Vegemite', 'Bumerán'],
  NZ: ['Miel de manuka', 'Lana merino']
};

/** Como mucho 10 ideas: primero las de la ciudad (Wikivoyage), luego la zona o el país. */
export function sugerenciasRegalos(e, guia) {
  const lista = [];
  const anadir = (cosas) => {
    for (const c of cosas || []) {
      const clave = normalizarTexto(c);
      if (clave && !lista.some((x) => normalizarTexto(x) === clave)) lista.push(c);
    }
  };
  anadir(guia?.comprar);
  const destino = ` ${normalizarTexto(`${e.destino} ${e.titulo}`)} `;
  const pais = (e.paisCodigo || '').toUpperCase();
  if (pais === 'ES' || !pais) {
    const zona = ZONAS_ESPANA.find((zz) => zz.claves.some((k) => destino.includes(` ${k} `)));
    if (zona) anadir(zona.cosas);
    else if (pais === 'ES') anadir(ESPANA_GENERAL);
  }
  if (pais !== 'ES' && POR_PAIS[pais]) anadir(POR_PAIS[pais]);
  return lista.slice(0, 10);
}

/** "Lisboa" de "Lisboa, Portugal". */
export function lugarRegalos(e) {
  const primero = (e.destino || '').split(',')[0].trim();
  return primero || e.titulo;
}
