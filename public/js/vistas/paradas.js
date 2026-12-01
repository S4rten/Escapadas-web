// ============================================================================
// PARADAS POR EL CAMINO (4ª tanda; como ParadasCamino.swift del iPhone).
// Si vais en coche, se traza la ruta y, cada 40-60 km, se buscan en Wikipedia los
// sitios con más historia cerca de la carretera: pueblos con encanto, castillos,
// monasterios, miradores, cascadas… Cada parada se puede guardar en las ideas,
// pasar a un día del Plan o abrir en el mapa.
// La ruta la calcula OSRM (el servicio de rutas libre de OpenStreetMap; el iPhone
// usa Apple Maps). La dirección de salida se guarda solo en este navegador.
// ============================================================================

import { ideasDe, guardar, escapada as buscarEscapada } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc } from '../util.js';
import { nuevaIdea, normalizarTexto } from '../modelos.js';
import {
  metrosEntre, textoMinutos, urlIr, posicionActual, textoSinUbicacion, buscarDirecciones, wikipediaCerca
} from '../cerca.js';
import { lugarRegalos } from '../regalosTipicos.js';
import { htmlMapa } from '../mapas.js';
import { pasarAlPlan } from './plan.js';
import { aviso as avisar } from '../ui.js';

const CLAVE_SALIDA = 'escapadas_paradas_salida_v1';

const estado = {
  escapadaId: '', vuelta: false, desdeUbicacion: true, cambiando: false,
  resultadosDir: [], buscandoDir: false, avisoDir: '',
  buscando: false, hechos: 0, total: 0, paradas: [], resumenRuta: '', aviso: '', busqueda: 0, extremos: null
};
const repintar = () => window.dispatchEvent(new Event('escapadas:repintar'));

function salidaGuardada() {
  try {
    const s = JSON.parse(localStorage.getItem(CLAVE_SALIDA) || 'null');
    return s && Number.isFinite(s.latitud) && Number.isFinite(s.longitud) ? s : null;
  } catch {
    return null;
  }
}

// ----- Wikipedia --------------------------------------------------------------------------

const FUERA = [
  'estacion', 'autovia', 'autopista', 'carretera', 'area de servicio', 'poligono', 'hospital',
  'colegio', 'instituto', 'universidad', 'aeropuerto', 'aerodromo', 'central nuclear', 'central termica',
  'subestacion', 'linea ', 'comarca', 'provincia', 'partido judicial', 'mancomunidad', 'diocesis',
  'lista de', 'batalla', 'historia de', 'elecciones', 'club ', 'equipo', 'empresa', 'fabrica',
  'circunscripcion', 'distrito', 'barrio', 'urbanizacion', 'rio ', 'arroyo', 'canal de', 'tunel'
];

const DESTACADOS = [
  [['castillo', 'fortaleza', 'alcazar', 'alcazaba', 'muralla', 'torre del homenaje'], 26, '🏰'],
  [['conjunto historico', 'casco historico', 'villa medieval', 'patrimonio de la humanidad', 'pueblos mas bonitos', 'bien de interes cultural'], 26, '🏘️'],
  [['monasterio', 'abadia', 'catedral', 'colegiata', 'santuario', 'basilica'], 22, '⛪️'],
  [['mirador', 'cascada', 'salto de agua', 'garganta', 'desfiladero', 'canon', 'parque natural', 'parque nacional', 'lago', 'laguna', 'cueva', 'gruta', 'nacimiento del'], 22, '🏞️'],
  [['puente romano', 'acueducto', 'yacimiento', 'ruinas', 'romano', 'romana', 'dolmen', 'castro'], 18, '🏛️'],
  [['playa', 'cala'], 12, '🏖️'],
  [['museo'], 8, '🖼️'],
  [['ermita', 'iglesia'], 5, '⛪️'],
  [['municipio', 'localidad', 'pueblo', 'villa ', 'aldea'], 6, '🏘️']
];

/** Sitios cerca de un punto de la ruta. null = Wikipedia no ha contestado. */
async function sitiosWikipedia(c, km, destino) {
  const paginas = await wikipediaCerca(c.lat, c.lon, { radio: 9000, limite: 25, idioma: 'es', foto: 200, info: true });
  if (paginas === null) return null;
  const ciudadDestino = normalizarTexto(String(destino).split(',')[0]);
  const lista = [];
  for (const pagina of paginas) {
    const co = pagina.coordinates?.[0];
    if (!pagina.title || !co) continue;
    const descripcion = pagina.description || '';
    const resumen = (pagina.extract || '').trim();
    const cabecera = ` ${normalizarTexto(`${pagina.title} ${descripcion}`)} `;
    const texto = `${cabecera}${normalizarTexto(resumen.slice(0, 300))} `;
    if (normalizarTexto(pagina.title) === ciudadDestino) continue;
    if (FUERA.some((x) => cabecera.includes(x))) continue;

    // Lo conocido que es (el tamaño del artículo) y lo bonito que suena.
    const largo = pagina.length || 1500;
    let puntos = Math.log(Math.max(1000, largo)) * 10;
    let emoji = '📍';
    let mejorExtra = 0;
    for (const [palabras, extra, e] of DESTACADOS) {
      if (extra > mejorExtra && palabras.some((x) => texto.includes(x))) {
        mejorExtra = extra;
        emoji = e;
      }
    }
    puntos += mejorExtra;
    const distancia = metrosEntre(c, { lat: co.lat, lon: co.lon }) / 1000;
    puntos -= distancia * 2;
    // Artículos pequeños sin nada especial: no merecen la parada.
    if (mejorExtra < 8 && largo < 6000) continue;
    lista.push({
      id: `wiki-${pagina.pageid}`, nombre: pagina.title, descripcion, resumen: resumen || descripcion, emoji,
      lat: co.lat, lon: co.lon, kmDesdeSalida: km, desvioKm: distancia * 1.3,
      foto: pagina.thumbnail?.source || '', enlace: `https://es.m.wikipedia.org/?curid=${pagina.pageid}`, puntos
    });
  }
  return lista;
}

// ----- Búsqueda ----------------------------------------------------------------------------

async function buscarParadas(a, b, destino) {
  const esta = ++estado.busqueda;
  Object.assign(estado, { buscando: true, paradas: [], aviso: '', resumenRuta: '', hechos: 0, total: 0, extremos: [a, b] });
  repintar();
  const terminar = (texto) => {
    if (esta !== estado.busqueda) return;
    if (texto) estado.aviso = texto;
    estado.buscando = false;
    repintar();
  };

  // 1) La ruta en coche.
  let ruta = null;
  try {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon.toFixed(6)},${a.lat.toFixed(6)};${b.lon.toFixed(6)},${b.lat.toFixed(6)}?overview=full&geometries=geojson`);
    const json = await r.json();
    if (json.code === 'Ok') ruta = json.routes?.[0];
  } catch { /* sin conexión */ }
  if (esta !== estado.busqueda) return;
  if (!ruta) return terminar('No se ha encontrado una ruta en coche (o el servicio de rutas no contesta). Probad otra vez en un rato.');
  const km = ruta.distance / 1000;
  estado.resumenRuta = `${Math.round(km)} km · ${textoMinutos(Math.round(ruta.duration / 60))} sin paradas`;
  if (ruta.distance < 30000) return terminar('Está muy cerca: no hace falta parar por el camino.');

  // 2) Puntos de la ruta cada 40 km (60 km en viajes largos), sin el principio ni el final.
  const coords = (ruta.geometry?.coordinates || []).map(([lon, lat]) => ({ lat, lon }));
  const paso = ruta.distance > 600000 ? 60000 : 40000;
  const margen = Math.min(25000, ruta.distance * 0.12);
  let muestras = [];
  let acumulado = 0;
  let siguiente = margen;
  for (let i = 1; i < coords.length; i++) {
    acumulado += metrosEntre(coords[i - 1], coords[i]);
    if (acumulado >= siguiente && acumulado <= ruta.distance - margen) {
      muestras.push({ punto: coords[i], km: acumulado / 1000 });
      siguiente += paso;
    }
  }
  if (!muestras.length && coords.length) muestras.push({ punto: coords[Math.floor(coords.length / 2)], km: km / 2 });
  muestras = muestras.slice(0, 14);
  estado.total = muestras.length;
  repintar();

  // 3) Lo mejor de Wikipedia cerca de cada punto (uno detrás de otro, sin saturar).
  const encontradas = [];
  let fallidos = 0;
  for (const m of muestras) {
    const cerca = await sitiosWikipedia(m.punto, m.km, destino);
    if (esta !== estado.busqueda) return;
    estado.hechos++;
    if (!cerca) {
      fallidos++;
      repintar();
      continue;
    }
    // La mejor de cada tramo y, si está en otro sitio (a más de 2 km), la segunda.
    const ordenadas = cerca.sort((x, y) => y.puntos - x.puntos)
      .filter((p) => !encontradas.some((q) => q.id === p.id || q.nombre === p.nombre));
    const primera = ordenadas[0];
    if (primera) {
      encontradas.push(primera);
      const segunda = ordenadas.slice(1).find((p) => metrosEntre(p, primera) > 2000);
      if (segunda) encontradas.push(segunda);
    }
    estado.paradas = [...encontradas].sort((x, y) => x.kmDesdeSalida - y.kmDesdeSalida);
    repintar();
  }
  if (!encontradas.length) {
    return terminar(fallidos
      ? 'Wikipedia no contesta ahora (está muy ocupada o no hay conexión). Probad otra vez en un rato.'
      : 'No he encontrado sitios destacados cerca de la ruta.');
  }
  terminar(fallidos ? `En ${fallidos} ${fallidos === 1 ? 'tramo' : 'tramos'} Wikipedia no ha contestado: si buscáis otra vez, pueden salir más paradas.` : '');
}

// ----- Pantalla ----------------------------------------------------------------------------

function filaParada(p, e) {
  const enIdeas = ideasDe(e.id).some((idea) => (idea.latitud != null && idea.longitud != null
    && metrosEntre({ lat: idea.latitud, lon: idea.longitud }, p) < 60)
    || normalizarTexto(idea.texto).includes(normalizarTexto(p.nombre)));
  return `
    <div class="fila" style="align-items:flex-start">
      ${p.foto
        ? `<img src="${esc(p.foto)}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:10px;flex:none">`
        : `<div style="width:56px;height:56px;border-radius:10px;background:var(--linea);display:grid;place-items:center;font-size:28px;flex:none">${esc(p.emoji)}</div>`}
      <div class="cuerpo">
        <div class="titulo" style="font-weight:600">${esc(p.emoji)} ${esc(p.nombre)}</div>
        <div class="sub">Hacia el km ${Math.round(p.kmDesdeSalida)} · desvío de unos ${Math.max(1, Math.round(p.desvioKm * 2))} km</div>
        ${p.resumen ? `<div class="sub" style="color:inherit">${esc(p.resumen)}</div>` : ''}
        <div class="acciones" style="margin:6px 0 0">
          <a class="boton mini" href="${esc(urlIr(p.lat, p.lon, 'driving'))}" target="_blank" rel="noopener noreferrer">🚗 Ir ↗</a>
          <a class="boton mini" href="${esc(p.enlace)}" target="_blank" rel="noopener noreferrer">Wikipedia ↗</a>
          <button class="mini" data-accion="parIdea" data-escapada="${esc(e.id)}" data-id="${esc(p.id)}" ${enIdeas ? 'disabled' : ''}>${enIdeas ? '✓ En ideas' : '💡 A ideas'}</button>
          <button class="mini" data-accion="parAlPlan" data-escapada="${esc(e.id)}" data-id="${esc(p.id)}">📅 Al plan</button>
        </div>
      </div>
    </div>`;
}

export function pintar(e) {
  const salida = salidaGuardada();
  if (estado.escapadaId !== e.id) {
    Object.assign(estado, {
      escapadaId: e.id, vuelta: false, desdeUbicacion: !salida, cambiando: false, resultadosDir: [], avisoDir: '',
      buscando: false, paradas: [], resumenRuta: '', aviso: '', extremos: null
    });
    estado.busqueda++;
  }
  const lugar = lugarRegalos(e);
  const sinDestino = e.latitud == null || e.longitud == null;
  const nombreSalida = estado.desdeUbicacion ? 'donde estás ahora' : (salida?.nombre || 'la dirección elegida');

  let html = `
    <h2>Ruta en coche</h2>
    <div class="tarjeta">
      <div class="segmentado">
        <button type="button" class="${!estado.vuelta ? 'activa' : ''}" data-accion="parSentido" data-valor="0">A la ida</button>
        <button type="button" class="${estado.vuelta ? 'activa' : ''}" data-accion="parSentido" data-valor="1">A la vuelta</button>
      </div>
      <div class="nota" style="margin:0 0 6px">${estado.vuelta ? 'Volvéis a' : 'Salís de'}</div>
      <div class="segmentado">
        <button type="button" class="${estado.desdeUbicacion ? 'activa' : ''}" data-accion="parDesde" data-valor="1">📍 Donde estoy ahora</button>
        <button type="button" class="${!estado.desdeUbicacion ? 'activa' : ''}" data-accion="parDesde" data-valor="0">🏠 ${esc(salida?.nombre || 'Otra dirección')}</button>
      </div>`;

  if (!estado.desdeUbicacion) {
    if (salida && !estado.cambiando) {
      html += `<div class="fila" style="padding-left:0"><div class="cuerpo">🏠 ${esc(salida.nombre)}</div>
        <button class="enlace" data-accion="parCambiarDir">Cambiar</button></div>`;
    } else {
      html += `
        <div class="en-linea">
          <input type="text" id="par-direccion" data-conservar placeholder="Busca la dirección (ej: vuestra casa)" data-enter="parBuscarDir">
          <button class="mini" data-accion="parBuscarDir" ${estado.buscandoDir ? 'disabled' : ''}>${estado.buscandoDir ? 'Buscando…' : 'Buscar'}</button>
        </div>
        ${estado.avisoDir ? `<p class="nota" style="color:var(--naranja)">${esc(estado.avisoDir)}</p>` : ''}
        ${estado.resultadosDir.length ? `<div class="lista" style="margin-top:8px">${estado.resultadosDir.map((r, i) => `
          <div class="fila pulsable" data-accion="parElegirDir" data-i="${i}">
            <div class="cuerpo"><div class="titulo">${esc(r.nombre)}</div>${r.detalle ? `<div class="sub">${esc(r.detalle)}</div>` : ''}</div>
          </div>`).join('')}</div>` : ''}`;
    }
  }

  html += `
      <button class="principal ancho" style="margin-top:12px" data-accion="parBuscar" data-escapada="${esc(e.id)}"
        ${estado.buscando || sinDestino || (!estado.desdeUbicacion && !salida) ? 'disabled' : ''}>🚗 ${estado.buscando ? 'Buscando…' : 'Buscar paradas'}</button>
    </div>
    <p class="nota">${sinDestino
      ? 'El destino no está situado en el mapa: editad la escapada y guardadla otra vez.'
      : estado.vuelta
        ? `De ${esc(lugar)} a ${esc(nombreSalida)}.`
        : `De ${esc(nombreSalida)} a ${esc(lugar)}. La dirección se guarda solo en este navegador.`}</p>`;

  if (estado.aviso) html += `<p class="nota" style="color:var(--naranja)">${esc(estado.aviso)}</p>`;

  if (estado.buscando || estado.paradas.length || estado.resumenRuta) {
    html += `<h2>${estado.resumenRuta ? `Ruta: ${esc(estado.resumenRuta)}` : 'Paradas'}</h2><div class="lista">`;
    if (estado.buscando) {
      html += `<div class="fila vacia">⏳ ${estado.total ? `Mirando la ruta… (${estado.hechos} de ${estado.total} tramos)` : 'Trazando la ruta…'}</div>`;
    }
    html += estado.paradas.map((p) => filaParada(p, e)).join('');
    html += '</div>';
    if (estado.paradas.length) {
      const [a, b] = estado.extremos || [];
      const puntos = [];
      if (a) puntos.push({ lat: a.lat, lon: a.lon, etiqueta: '🏠', titulo: 'Salida', color: '#8e8e93' });
      estado.paradas.forEach((p, i) => puntos.push({ lat: p.lat, lon: p.lon, etiqueta: String(i + 1), titulo: `${i + 1}. ${p.nombre}`, sub: `Hacia el km ${Math.round(p.kmDesdeSalida)}` }));
      if (b) puntos.push({ lat: b.lat, lon: b.lon, etiqueta: '🏁', titulo: 'Llegada', color: '#34c759' });
      html += `<div class="tarjeta" style="padding:0;overflow:hidden;margin-top:12px">${htmlMapa(`paradas-${e.id}`, puntos, { alto: 300 })}</div>
        <p class="nota">Sitios con artículo en Wikipedia cerca de la carretera, en el orden del camino. El desvío es aproximado (ida y vuelta a la ruta). Ruta de OSRM (OpenStreetMap).</p>`;
    }
  }
  return html;
}

export const acciones = {
  parSentido(el) { estado.vuelta = el.dataset.valor === '1'; repintar(); },
  parDesde(el) { estado.desdeUbicacion = el.dataset.valor === '1'; repintar(); },
  parCambiarDir() { estado.cambiando = true; estado.resultadosDir = []; repintar(); },
  async parBuscarDir() {
    const texto = document.getElementById('par-direccion')?.value || '';
    if (texto.trim().length < 3) return;
    estado.buscandoDir = true;
    estado.avisoDir = '';
    repintar();
    const lista = await buscarDirecciones(texto, 5);
    estado.buscandoDir = false;
    estado.resultadosDir = lista || [];
    if (lista === null) estado.avisoDir = 'No se ha podido buscar (¿sin conexión?).';
    else if (!lista.length) estado.avisoDir = 'No he encontrado esa dirección. Probad con la calle, el número y la ciudad.';
    repintar();
  },
  parElegirDir(el) {
    const r = estado.resultadosDir[Number(el.dataset.i)];
    if (!r) return;
    try { localStorage.setItem(CLAVE_SALIDA, JSON.stringify({ nombre: r.nombre, latitud: r.lat, longitud: r.lon })); } catch { /* lleno */ }
    const input = document.getElementById('par-direccion');
    if (input) input.value = '';
    Object.assign(estado, { cambiando: false, resultadosDir: [], avisoDir: '' });
    repintar();
  },
  async parBuscar(el) {
    const e = buscarEscapada(el.dataset.escapada);
    if (!e || e.latitud == null || e.longitud == null) return;
    const destino = { lat: e.latitud, lon: e.longitud };
    let casa = null;
    if (estado.desdeUbicacion) {
      estado.aviso = '';
      estado.buscando = true;
      repintar();
      const p = await posicionActual();
      estado.buscando = false;
      if (p.lat == null) {
        estado.aviso = `${textoSinUbicacion(p)} Elegid «Otra dirección».`;
        repintar();
        return;
      }
      casa = p;
    } else {
      const s = salidaGuardada();
      if (s) casa = { lat: s.latitud, lon: s.longitud };
    }
    if (!casa) return;
    if (estado.vuelta) buscarParadas(destino, casa, e.destino);
    else buscarParadas(casa, destino, e.destino);
  },
  parIdea(el) {
    const p = estado.paradas.find((x) => x.id === el.dataset.id);
    const e = buscarEscapada(el.dataset.escapada);
    if (!p || !e) return;
    const idea = nuevaIdea(e.id, `🚗 Parada: ${p.nombre}`, sesion.miId);
    idea.latitud = p.lat;
    idea.longitud = p.lon;
    idea.direccion = p.descripcion || '';
    idea.enlace = p.enlace;
    idea.fuente = 'Web';
    guardar('ideas', idea);
    avisar('💡 Guardada en las ideas');
  },
  parAlPlan(el) {
    const p = estado.paradas.find((x) => x.id === el.dataset.id);
    const e = buscarEscapada(el.dataset.escapada);
    if (!p || !e) return;
    pasarAlPlan(e, { texto: `🚗 ${p.nombre}`, enlace: p.enlace, latitud: p.lat, longitud: p.lon, direccion: p.descripcion || '' });
  }
};
