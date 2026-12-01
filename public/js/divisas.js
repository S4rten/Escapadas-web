// ============================================================================
// DIVISAS: tasas de cambio orientativas (la misma fuente que el iPhone).
// Se guardan en el navegador y se refrescan cada 12 horas.
// ============================================================================

const CLAVE = 'escapadas_tasas_v1';
const URL_TASAS = 'https://open.er-api.com/v6/latest/EUR';

function leerGuardadas() {
  try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch { return null; }
}

export const divisas = {
  tasas: leerGuardadas()?.tasas || {},          // unidades de cada divisa por 1 €
  fecha: leerGuardadas()?.fecha ? new Date(leerGuardadas().fecha) : null,
  cargando: false,
  error: ''
};

export async function actualizarDivisas(forzar = false) {
  if (divisas.cargando) return;
  if (!forzar && divisas.fecha && Date.now() - divisas.fecha.getTime() < 12 * 3600 * 1000) return;
  divisas.cargando = true;
  divisas.error = '';
  try {
    const r = await fetch(URL_TASAS);
    const json = await r.json();
    if (json.result !== 'success' || !json.rates) throw new Error('respuesta rara');
    divisas.tasas = json.rates;
    divisas.fecha = new Date();
    try { localStorage.setItem(CLAVE, JSON.stringify({ tasas: divisas.tasas, fecha: divisas.fecha.toISOString() })); } catch { /* nada */ }
  } catch {
    divisas.error = 'No se pudieron actualizar las tasas. Se usan las últimas guardadas.';
  } finally {
    divisas.cargando = false;
    window.dispatchEvent(new Event('escapadas:repintar'));
  }
}

/** 1 unidad de `codigo` = X euros (null si no se sabe). */
export function tasaAEuros(codigo) {
  if (codigo === 'EUR') return 1;
  const porEuro = divisas.tasas[codigo];
  return porEuro ? 1 / porEuro : null;
}
