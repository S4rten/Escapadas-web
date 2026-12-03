// ============================================================================
// «▶️ VER VUESTRO AÑO» (solo web): el anuario como un pase de páginas a pantalla
// completa, cada dato en una página de un color, con animaciones (las cifras cuentan
// hacia arriba, los planes saltan, los sellos caen uno a uno).
//  · Pasa solo cada 6 s (se para con ❚❚ o con la barra espaciadora).
//  · Flechas ‹ › o del teclado, tocar a la izquierda o a la derecha, Escape para salir.
//  · Con «reducir movimiento» del sistema no hay animaciones ni pase automático.
// ============================================================================

import { esc } from '../util.js';
import { mediaValoracion } from '../modelos.js';
import { svgSello } from '../sellos.js';
import { urlFoto } from '../fotos.js';
import { colorViaje } from './revista.js';
import { textoTiposDePlanes, retoDestacado } from './anuarioAncho.js';
import { nombrePais } from './estadisticas.js';

const DURACION = 6000;
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const plural = (n, uno, varios) => (n === 1 ? uno : varios);

/** Las páginas del pase (las que no tienen datos no salen). */
function paginas(r, urlAnuario) {
  const lista = [];
  const fotos = r.viajes.map((e, i) => r.archivos[i]).filter(Boolean).slice(0, 6);

  lista.push({
    color: '#1f1b16',
    fondo: fotos.length ? `<div class="pase-mosaico" style="grid-template-columns:repeat(${[1, 1, 2, 3, 2, 3, 3][fotos.length]}, 1fr)">${fotos.map((a) => `<img src="${esc(urlFoto(a, 500))}" alt="">`).join('')}</div>` : '',
    html: `<div class="kicker aparece">Nuestras escapadas</div>
      <div class="pase-cursiva aparece">Vuestro</div>
      <div class="pase-enorme aparece"><span data-contar="${r.ano}" data-desde="${r.ano - 12}">${r.ano}</span></div>
      <div class="pase-grande aparece">en escapadas</div>
      <div class="pase-nota aparece">Tocad o pulsad → para seguir</div>`,
    lectura: `Vuestro ${r.ano} en escapadas.`
  });

  const n = r.viajes.length;
  lista.push({
    color: '#ff6b4a',
    html: `<div class="pase-grande aparece">Este año os escapasteis</div>
      <div class="pase-enorme aparece"><span data-contar="${n}">${n}</span> ${plural(n, 'vez', 'veces')}</div>
      <div class="pase-chips">${r.viajes.map((e, i) => `<span class="aparece" style="--retardo:${0.9 + i * 0.18}s;--c:${colorViaje(e)}">${esc(e.titulo)} · ${MESES_CORTOS[e.fechaInicio.getMonth()]}</span>`).join('')}</div>`,
    lectura: `Este año os escapasteis ${n} ${plural(n, 'vez', 'veces')}: ${r.viajes.map((e) => e.titulo).join(', ')}.`
  });

  const banderas = [...new Set(r.viajes.map((e) => String(e.paisCodigo || '').trim().toUpperCase()).filter(Boolean))];
  lista.push({
    color: '#2f80ed',
    html: `<div class="pase-grande aparece">Pasasteis</div>
      <div class="pase-enorme aparece"><span data-contar="${r.dias}">${r.dias}</span> ${plural(r.dias, 'día', 'días')}</div>
      <div class="pase-grande aparece">fuera de casa${r.paises ? `, en ${r.paises} ${plural(r.paises, 'país', 'países')}` : ''}</div>
      ${banderas.length ? `<div class="pase-chips">${banderas.map((b, i) => `<span class="salta" style="--retardo:${1 + i * 0.2}s;--c:#2f80ed">${esc(nombrePais(b) || b)}</span>`).join('')}</div>` : ''}`,
    lectura: `Pasasteis ${r.dias} días fuera de casa${r.paises ? `, en ${r.paises} ${plural(r.paises, 'país', 'países')}` : ''}.`
  });

  if (r.mes) {
    const maximo = Math.max(1, ...r.porMes);
    lista.push({
      color: '#27ae60',
      html: `<div class="pase-grande aparece">Vuestro mes más viajero fue</div>
        <div class="pase-enorme aparece">${esc(r.mes)}</div>
        <div class="pase-meses" aria-hidden="true">${r.porMes.map((d, i) => `
          <div class="${i === r.mesNumero ? 'activo' : ''}"><i style="--alto:${Math.max(4, (d / maximo) * 100)}%;--retardo:${0.6 + i * 0.06}s"></i><span>${MESES_CORTOS[i][0].toUpperCase()}</span></div>`).join('')}</div>`,
      lectura: `Vuestro mes más viajero fue ${r.mes}.`
    });
  }

  const media = r.mejor && mediaValoracion(r.mejor.valoracion);
  if (media) {
    const i = r.viajes.indexOf(r.mejor);
    const archivo = i >= 0 ? r.archivos[i] : '';
    const cita = (r.mejor.momentoFavorito || '').trim();
    lista.push({
      color: colorViaje(r.mejor),
      fondo: archivo ? `<img class="pase-foto" src="${esc(urlFoto(archivo, 1280))}" alt="">` : '',
      html: `<div class="kicker aparece">La mejor del año</div>
        <div class="pase-enorme aparece">${esc(r.mejor.titulo)}</div>
        <div class="pase-estrellas aparece">★ <span data-contar="${media.toFixed(1)}" data-decimales="1">${media.toFixed(1).replace('.', ',')}</span></div>
        ${cita ? `<div class="pase-cita aparece">«${esc(cita)}»</div>` : ''}`,
      lectura: `La mejor del año: ${r.mejor.titulo}, ${media.toFixed(1).replace('.', ',')} estrellas.`
    });
  }

  if (r.planesLista.length) {
    const np = r.planesLista.length;
    lista.push({
      color: '#8e44ad',
      html: `<div class="pase-grande aparece">Y además, sin hacer la maleta…</div>
        <div class="pase-enorme aparece"><span data-contar="${np}">${np}</span> ${plural(np, 'plan de un día', 'planes de un día')}</div>
        <div class="pase-emojis" aria-hidden="true">${r.planesLista.slice(0, 24).map((p, i) => `<span class="salta" style="--retardo:${0.9 + i * 0.09}s">${esc(p.emoji || '🎭')}</span>`).join('')}</div>
        <div class="pase-nota aparece" style="--retardo:1.6s">${esc(textoTiposDePlanes(r.planesLista))}</div>`,
      lectura: `Y además, ${np} ${plural(np, 'plan de un día', 'planes de un día')}: ${textoTiposDePlanes(r.planesLista)}.`
    });
  }

  if (r.retosHechos.length) {
    const nr = r.retosHechos.length;
    const d = retoDestacado(r.retosHechos);
    lista.push({
      color: '#e08a00',
      html: `<div class="pase-enorme aparece"><span data-contar="${nr}">${nr}</span> ${plural(nr, 'reto', 'retos')}</div>
        <div class="pase-grande aparece">${plural(nr, 'completado', 'completados')}</div>
        <div class="pase-cita aparece" style="--retardo:1s">«${esc(d.texto)}»</div>
        <div class="pase-nota aparece" style="--retardo:1.3s">— en ${esc(d.viaje)}</div>`,
      lectura: `${nr} ${plural(nr, 'reto completado', 'retos completados')}. El destacado: ${d.texto}, en ${d.viaje}.`
    });
  }

  if (r.sellos.length) {
    lista.push({
      color: '#f6f2ec',
      claro: true,
      html: `<div class="kicker aparece">Vuestro pasaporte</div>
        <div class="pase-sellos">${r.sellos.slice(0, 6).map((s, i) => `<div class="cae" style="--retardo:${0.5 + i * 0.45}s;--giro:${[-8, 6, -3, 9, -6, 3][i]}deg">${svgSello(s, 130)}</div>`).join('')}</div>
        <div class="pase-grande aparece" style="--retardo:${0.8 + Math.min(6, r.sellos.length) * 0.45}s">${r.sellosNuevos === 0 ? 'Este año repetisteis destinos' : `${r.sellosNuevos} ${plural(r.sellosNuevos, 'sello nuevo', 'sellos nuevos')}`}</div>`,
      lectura: `Vuestro pasaporte: ${r.sellos.map((s) => s.titulo).join(', ')}.`
    });
  }

  lista.push({
    color: '#1f1b16',
    html: `<div class="pase-cursiva aparece">¡Por un ${r.ano + 1}</div>
      <div class="pase-grande aparece">lleno de escapadas!</div>
      <div class="pase-acciones aparece" style="--retardo:.8s">
        ${urlAnuario ? `<a class="boton principal" href="${urlAnuario}" download="Anuario - Escapadas ${r.ano}.png">⬇️ Descargar el anuario</a>` : ''}
        <button type="button" data-pase="otra">↺ Verlo otra vez</button>
        <button type="button" data-pase="cerrar">Cerrar</button>
      </div>`,
    lectura: `¡Por un ${r.ano + 1} lleno de escapadas!`
  });
  return lista;
}

/** Las cifras cuentan hacia arriba (de 0, o de `data-desde`, al valor). */
export function contar(raiz, sinMovimiento) {
  for (const el of raiz.querySelectorAll('[data-contar]')) {
    const fin = Number(el.dataset.contar);
    const decimales = Number(el.dataset.decimales || 0);
    const desde = Number(el.dataset.desde || 0);
    const pintar = (v) => { el.textContent = v.toFixed(decimales).replace('.', ','); };
    if (sinMovimiento) { pintar(fin); continue; }
    const inicio = performance.now();
    const dura = 1100;
    const paso = (t) => {
      if (!el.isConnected) return;
      const k = Math.min(1, (t - inicio) / dura);
      pintar(desde + (fin - desde) * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(paso);
    };
    pintar(desde);
    setTimeout(() => requestAnimationFrame(paso), 350);
  }
}

/** Abre el pase del año. `r`: el resumen del año (pasaporte.js). */
export function abrirPaseAno(r, urlAnuario = '') {
  const lista = paginas(r, urlAnuario);
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const antes = document.activeElement;
  const capa = document.createElement('div');
  capa.className = `pase-ano${sinMovimiento ? ' sin-movimiento' : ''}`;
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.setAttribute('aria-label', `Vuestro ${r.ano} en escapadas`);
  capa.innerHTML = `
    <div class="pase-barras">${lista.map(() => '<i><b></b></i>').join('')}</div>
    <button type="button" class="pase-boton pase-cerrar" data-pase="cerrar" aria-label="Cerrar">✕</button>
    <button type="button" class="pase-boton pase-pausa" data-pase="pausa" aria-label="Pausar">❚❚</button>
    <div class="pase-escena"></div>
    <button type="button" class="pase-boton pase-ant" data-pase="ant" aria-label="Anterior">‹</button>
    <button type="button" class="pase-boton pase-sig" data-pase="sig" aria-label="Siguiente">›</button>
    <div class="solo-lectores" aria-live="polite"></div>`;
  document.body.append(capa);
  document.body.style.overflow = 'hidden';

  const escena = capa.querySelector('.pase-escena');
  const barras = [...capa.querySelectorAll('.pase-barras b')];
  let actual = -1;
  let pausado = sinMovimiento;
  let restante = DURACION;
  let empezo = 0;
  let reloj = null;

  const parar = () => { clearTimeout(reloj); reloj = null; };
  const programar = () => {
    parar();
    if (pausado || actual >= lista.length - 1) return;
    empezo = performance.now();
    reloj = setTimeout(() => ir(actual + 1), restante);
  };
  const pintarBarras = () => {
    barras.forEach((b, i) => {
      b.style.transition = 'none';
      b.style.width = i < actual ? '100%' : '0%';
    });
    const b = barras[actual];
    if (!b) return;
    if (pausado || sinMovimiento) {
      b.style.width = `${(1 - restante / DURACION) * 100}%`;
      if (sinMovimiento || actual === lista.length - 1) b.style.width = '100%';
      return;
    }
    b.style.width = `${(1 - restante / DURACION) * 100}%`;
    void b.offsetWidth;                                           // para que arranque la transición
    b.style.transition = `width ${restante}ms linear`;
    b.style.width = '100%';
  };

  function ir(i) {
    if (i < 0 || i >= lista.length) return;
    actual = i;
    restante = DURACION;
    const p = lista[i];
    capa.style.setProperty('--color-pase', p.color);
    capa.classList.toggle('claro', !!p.claro);
    escena.innerHTML = `${p.fondo ? `<div class="pase-fondo">${p.fondo}</div>` : ''}<div class="pase-pagina">${p.html}</div>`;
    capa.querySelector('[aria-live]').textContent = `Página ${i + 1} de ${lista.length}. ${p.lectura}`;
    capa.querySelector('.pase-ant').disabled = i === 0;
    capa.querySelector('.pase-sig').disabled = i === lista.length - 1;
    contar(escena, sinMovimiento);
    pintarBarras();
    programar();
  }

  const pausar = (si) => {
    if (si && !pausado && reloj) restante = Math.max(0, restante - (performance.now() - empezo));
    pausado = si;
    const b = capa.querySelector('[data-pase="pausa"]');
    b.textContent = pausado ? '▶︎' : '❚❚';
    b.setAttribute('aria-label', pausado ? 'Seguir' : 'Pausar');
    pintarBarras();
    programar();
  };

  const cerrar = () => {
    parar();
    document.removeEventListener('keydown', tecla, true);
    capa.classList.add('cerrando');
    document.body.style.overflow = '';
    setTimeout(() => capa.remove(), 200);
    antes?.focus?.();
  };

  function tecla(ev) {
    if (ev.key === 'Escape') { ev.preventDefault(); cerrar(); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); ir(actual + 1); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); ir(actual - 1); }
    else if (ev.key === ' ' && !ev.target.closest?.('button, a')) { ev.preventDefault(); pausar(!pausado); }
    else if (ev.key === 'Tab') {
      // El foco no sale del pase.
      const enfocables = [...capa.querySelectorAll('button:not(:disabled), a[href]')];
      const i = enfocables.indexOf(document.activeElement);
      if (ev.shiftKey && i <= 0) { ev.preventDefault(); enfocables.at(-1).focus(); }
      else if (!ev.shiftKey && i === enfocables.length - 1) { ev.preventDefault(); enfocables[0].focus(); }
    }
  }
  document.addEventListener('keydown', tecla, true);

  capa.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-pase]');
    if (b) {
      const que = b.dataset.pase;
      if (que === 'cerrar') cerrar();
      else if (que === 'pausa') pausar(!pausado);
      else if (que === 'ant') ir(actual - 1);
      else if (que === 'sig') ir(actual + 1);
      else if (que === 'otra') ir(0);
      return;
    }
    if (ev.target.closest('a')) return;
    // Tocar a la izquierda: atrás; a la derecha: adelante (como las historias).
    if (ev.clientX < window.innerWidth * 0.3) ir(actual - 1);
    else ir(actual + 1);
  });
  requestAnimationFrame(() => capa.classList.add('visible'));
  ir(0);
  capa.querySelector('.pase-sig').focus();
}
