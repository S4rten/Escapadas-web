// ============================================================================
// LOCALIZAR EL DESTINO de una escapada (como hace el iPhone al guardarla):
// coordenadas, país y moneda. Usa el buscador de lugares de Open-Meteo y, para
// regiones y costas que no conoce, el de OpenStreetMap (gratis y sin clave).
// Solo se envía el nombre del destino.
// ============================================================================

import { normalizarTexto } from './modelos.js';
import { buscarDirecciones } from './cerca.js';

/** Moneda de cada país (los que no salen aquí se quedan con la que tuvieran). */
const MONEDA_PAIS = {
  // Zona euro y países que usan el euro
  AT: 'EUR', BE: 'EUR', BG: 'EUR', CY: 'EUR', DE: 'EUR', EE: 'EUR', ES: 'EUR', FI: 'EUR', FR: 'EUR',
  GR: 'EUR', HR: 'EUR', IE: 'EUR', IT: 'EUR', LT: 'EUR', LU: 'EUR', LV: 'EUR', MT: 'EUR', NL: 'EUR',
  PT: 'EUR', SI: 'EUR', SK: 'EUR', AD: 'EUR', MC: 'EUR', SM: 'EUR', VA: 'EUR', ME: 'EUR', XK: 'EUR',
  // Resto de Europa
  GB: 'GBP', CH: 'CHF', LI: 'CHF', CZ: 'CZK', HU: 'HUF', PL: 'PLN', DK: 'DKK', SE: 'SEK', NO: 'NOK',
  IS: 'ISK', RO: 'RON', RS: 'RSD', BA: 'BAM', AL: 'ALL', MK: 'MKD', UA: 'UAH', MD: 'MDL', GE: 'GEL',
  AM: 'AMD', AZ: 'AZN', TR: 'TRY', GI: 'GIP',
  // África y Oriente Medio
  MA: 'MAD', TN: 'TND', EG: 'EGP', ZA: 'ZAR', KE: 'KES', TZ: 'TZS', SN: 'XOF', CV: 'CVE', MU: 'MUR',
  SC: 'SCR', NA: 'NAD', AE: 'AED', QA: 'QAR', OM: 'OMR', JO: 'JOD', IL: 'ILS', SA: 'SAR', BH: 'BHD', KW: 'KWD',
  // América
  US: 'USD', CA: 'CAD', MX: 'MXN', CU: 'CUP', DO: 'DOP', CR: 'CRC', PA: 'USD', GT: 'GTQ', CO: 'COP',
  PE: 'PEN', AR: 'ARS', BR: 'BRL', CL: 'CLP', UY: 'UYU', BO: 'BOB', EC: 'USD', PY: 'PYG', VE: 'VES',
  JM: 'JMD', BS: 'BSD', PR: 'USD', SV: 'USD', HN: 'HNL', NI: 'NIO', BZ: 'BZD',
  // Asia y Oceanía
  JP: 'JPY', CN: 'CNY', KR: 'KRW', TH: 'THB', VN: 'VND', ID: 'IDR', MY: 'MYR', SG: 'SGD', PH: 'PHP',
  IN: 'INR', LK: 'LKR', NP: 'NPR', MV: 'MVR', HK: 'HKD', MO: 'MOP', TW: 'TWD', KH: 'KHR', LA: 'LAK',
  MM: 'MMK', UZ: 'UZS', KZ: 'KZT', AU: 'AUD', NZ: 'NZD', FJ: 'FJD', PF: 'XPF'
};

export const monedaDePais = (iso) => MONEDA_PAIS[(iso || '').toUpperCase()] || null;

/**
 * Busca el destino ("Roma", "Roma, Italia", "Oporto, Portugal"). Devuelve
 * { latitud, longitud, paisCodigo } o null si no lo encuentra.
 */
export async function localizarDestino(destino) {
  const partes = String(destino || '').split(',').map((p) => p.trim()).filter(Boolean);
  if (!partes.length) return null;
  const nombre = partes[0];
  const pista = normalizarTexto(partes.slice(1).join(' '));
  try {
    const url = 'https://geocoding-api.open-meteo.com/v1/search?count=10&language=es&format=json&name=' + encodeURIComponent(nombre);
    const r = await fetch(url);
    if (!r.ok) return null;
    const json = await r.json();
    const lista = json.results || [];
    if (!lista.length) return null;
    // Si se escribió el país o la región ("Roma, Italia"), se prefiere el que encaje.
    // Si no, el primero del buscador, salvo que haya en España una región, provincia o
    // ciudad de más de 10.000 habitantes con ese mismo nombre (como el iPhone, que busca
    // desde vuestra región): «Toledo» es el de España y no el de Ohio, «Mérida», el de
    // Extremadura, y «Asturias», la de aquí.
    const espanola = lista.find((x) => {
      const tipo = String(x.feature_code || '');
      return (x.country_code || '').toUpperCase() === 'ES'
        && (tipo.startsWith('ADM') || (tipo.startsWith('PPL') && (x.population || 0) >= 10000))
        && normalizarTexto(x.name) === normalizarTexto(nombre);
    });
    let elegido = (pista && lista.find((x) =>
      [x.country, x.admin1, x.admin2, x.country_code].some((t) => t && normalizarTexto(t).includes(pista))
    )) || espanola;
    // Este buscador solo conoce ciudades y pueblos: para una región o una costa
    // («Asturias», «Galicia», «Costa Brava») da aldeas de otros países. Si lo primero
    // que sale es un pueblecito, se pregunta al buscador de OpenStreetMap, que sí las conoce.
    if (!elegido && (lista[0].population || 0) < 20000) {
      const osm = await buscarDirecciones(destino, 1);
      if (osm && osm[0]) return { latitud: osm[0].lat, longitud: osm[0].lon, paisCodigo: osm[0].pais };
    }
    elegido ||= lista[0];
    return {
      latitud: elegido.latitude,
      longitud: elegido.longitude,
      paisCodigo: (elegido.country_code || '').toUpperCase()
    };
  } catch {
    return null;
  }
}
