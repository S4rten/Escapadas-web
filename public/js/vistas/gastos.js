// ============================================================================
// GASTOS: resumen (total, presupuesto y cuentas entre vosotros), gastos por día
// y pagos para saldar (como VistaGastos.swift y VistaSaldar.swift).
// ============================================================================

import { nube, gastosDe, pagosDe, guardar, cambiar, borrar, nombreDe, nombreDePareja, reemplazarCampos, repartoEntreVarios, esEmpresa } from '../nube.js';
import * as empresa from './gastosEmpresa.js';
import { sesion } from '../sesion.js';
import { esc, dinero, fechaLarga, inicioDelDia, redondear2, combinando } from '../util.js';
import {
  CATEGORIAS_GASTO, iconoCategoria, nuevoGasto, nuevoPago, resumenGastos, DIVISAS, diaDelViaje, haEmpezado,
  participantes, cuentasGrupo, unirNombres
} from '../modelos.js';
import { abrirFormulario, confirmar, borrarConDeshacer } from '../ui.js';
import { divisas, actualizarDivisas, tasaAEuros } from '../divisas.js';
import { vacio } from './comunes.js';

function tarjetaResumen(e, gastos, pagos) {
  const r = resumenGastos(gastos, sesion.miId, pagos);
  const pareja = nombreDePareja(sesion.miId);
  let saldo;
  if (Math.abs(r.saldo) < 0.01) saldo = '🤝 Estáis en paz';
  else if (r.saldo > 0) saldo = `💚 ${esc(pareja)} te debe <b>${esc(dinero(r.saldo))}</b>`;
  else saldo = `🧡 Le debes <b>${esc(dinero(-r.saldo))}</b> a ${esc(pareja)}`;

  let presupuesto = '';
  if (e.presupuesto > 0) {
    const pct = Math.min(100, (r.total / e.presupuesto) * 100);
    const pasado = r.total > e.presupuesto;
    presupuesto = `
      <div class="barra-progreso ${pasado ? 'pasada' : ''}"><div style="width:${pct.toFixed(1)}%"></div></div>
      <div class="nota" style="margin:0">${pasado
        ? `Os habéis pasado ${esc(dinero(r.total - e.presupuesto))} del presupuesto (${esc(dinero(e.presupuesto))})`
        : `Quedan ${esc(dinero(e.presupuesto - r.total))} de ${esc(dinero(e.presupuesto))}`}</div>`;
  }

  return `
    <div class="tarjeta">
      <div class="nota" style="margin:0">Total gastado</div>
      <div class="cifra">${esc(dinero(r.total))}</div>
      ${presupuesto}
      <div style="display:flex;gap:16px;margin-top:12px;flex-wrap:wrap">
        <div><div class="nota" style="margin:0">Pagado por ti</div><b>${esc(dinero(r.pagadoPorMi))}</b></div>
        <div><div class="nota" style="margin:0">Pagado por ${esc(pareja)}</div><b>${esc(dinero(r.total - r.pagadoPorMi))}</b></div>
        <div><div class="nota" style="margin:0">Tu parte</div><b>${esc(dinero(r.miParte))}</b></div>
      </div>
      <p style="margin:12px 0 0">${saldo}</p>
      <div class="acciones" style="margin-bottom:0">
        <button class="principal" data-accion="nuevoGasto" data-escapada="${esc(e.id)}">＋ Añadir gasto</button>
        ${Math.abs(r.saldo) >= 0.01 && nube.miembros.length > 1 ? `<button data-accion="saldar" data-escapada="${esc(e.id)}">🤝 Saldar cuentas</button>` : ''}
      </div>
    </div>`;
}

// ----- Grupo de amigos (como en el iPhone) ------------------------------------------------

/** IDs de los miembros del grupo (si aún no han llegado, solo tú). */
export const idsMiembros = () => (nube.miembros.length ? nube.miembros.map((m) => m.id) : [sesion.miId]);

/** Nombre de alguien del grupo («Ana (tú)» si eres tú). */
export function nombreEnGrupo(id, { conTu = false } = {}) {
  const m = nube.miembros.find((x) => x.id === id);
  const nombre = m?.nombre || (id === sesion.miId ? sesion.miNombre || 'Tú' : 'Alguien');
  return conTu && id === sesion.miId ? `${nombre} (tú)` : nombre;
}

/** «Entre Ana y Luis» o «Solo de Ana» (vacío si es entre todos). */
function textoEntre(g) {
  const todos = idsMiembros();
  const entre = participantes(g, todos);
  if (entre.length === todos.length && todos.every((id) => entre.includes(id))) return '';
  if (entre.length === 1) return `Solo de ${nombreEnGrupo(entre[0])}`;
  return `Entre ${unirNombres(entre.map((id) => nombreEnGrupo(id)))}`;
}

function tarjetaGrupo(e, gastos, pagos) {
  const c = cuentasGrupo(gastos, pagos, idsMiembros());
  // Tú primero; después, por nombre.
  const personas = [...c.personas].sort((a, b) => (a.id === sesion.miId ? -1 : b.id === sesion.miId ? 1
    : nombreEnGrupo(a.id).localeCompare(nombreEnGrupo(b.id), 'es')));

  let presupuesto = '';
  if (e.presupuesto > 0) {
    const pct = Math.min(100, (c.total / e.presupuesto) * 100);
    const pasado = c.total > e.presupuesto;
    presupuesto = `
      <div class="barra-progreso ${pasado ? 'pasada' : ''}"><div style="width:${pct.toFixed(1)}%"></div></div>
      <div class="nota" style="margin:0">${pasado
        ? `Os habéis pasado ${esc(dinero(c.total - e.presupuesto))} del presupuesto (${esc(dinero(e.presupuesto))})`
        : `Quedan ${esc(dinero(e.presupuesto - c.total))} de ${esc(dinero(e.presupuesto))}`}</div>`;
  }

  const pildora = (saldo) => {
    if (Math.abs(saldo) < 0.005) return '<span class="pildora-saldo en-paz">En paz</span>';
    return saldo > 0
      ? `<span class="pildora-saldo le-deben">Le deben ${esc(dinero(saldo))}</span>`
      : `<span class="pildora-saldo debe">Debe ${esc(dinero(-saldo))}</span>`;
  };

  return `
    <div class="tarjeta">
      <div class="nota" style="margin:0">Total gastado</div>
      <div class="cifra">${esc(dinero(c.total))}</div>
      <div class="nota" style="margin:0 0 8px">Entre ${personas.length} ${personas.length === 1 ? 'persona' : 'personas'}</div>
      ${presupuesto}
      <div class="cuentas-grupo">
        ${personas.map((p) => `
          <div class="caja-persona">
            <div class="titulo">${esc(nombreEnGrupo(p.id, { conTu: true }))}</div>
            <div class="sub">Ha pagado ${esc(dinero(p.pagado))} · Le toca ${esc(dinero(p.toca))}</div>
            ${pildora(p.saldo)}
          </div>`).join('')}
      </div>
      <div class="acciones" style="margin-bottom:0">
        <button class="principal" data-accion="nuevoGasto" data-escapada="${esc(e.id)}">＋ Añadir gasto</button>
      </div>
    </div>
    ${c.pagos.length ? `
      <h2>Para quedar en paz</h2>
      <div class="lista">
        ${c.pagos.map((p) => `
          <div class="fila">
            <div class="icono">🤝</div>
            <div class="cuerpo"><div class="titulo">${esc(nombreEnGrupo(p.deId))} → ${esc(nombreEnGrupo(p.aId))}</div></div>
            <div class="derecha" style="color:var(--texto);font-weight:600">${esc(dinero(p.importe))}</div>
            <button class="mini" data-accion="pagadoGrupo" data-escapada="${esc(e.id)}" data-de="${esc(p.deId)}" data-a="${esc(p.aId)}" data-importe="${p.importe}">Pagado</button>
          </div>`).join('')}
      </div>
      <p class="nota">Con estos pagos quedáis todos en paz. Pulsad «Pagado» cuando se haga (Bizum, transferencia…).</p>` : ''}`;
}

function filaGasto(g) {
  const original = g.codigoDivisa && g.codigoDivisa !== 'EUR' ? ` · ${dinero(g.importeOriginal, g.codigoDivisa)}` : '';
  if (repartoEntreVarios()) {
    const entre = textoEntre(g);
    return `
    <div class="fila pulsable" data-accion="editarGasto" data-id="${esc(g.id)}">
      <div class="icono">${iconoCategoria(g.categoria)}</div>
      <div class="cuerpo">
        <div class="titulo">${esc(g.concepto || 'Gasto')}${g.reservaId ? ' <span class="chip gris">Reserva</span>' : ''}</div>
        <div class="sub">Pagó ${esc(nombreEnGrupo(g.pagadoPorId))}${esc(original)}${entre ? ` · ${esc(entre)}` : ''}</div>
      </div>
      <div class="derecha" style="color:var(--texto);font-weight:600">${esc(dinero(g.importe))}</div>
    </div>`;
  }
  const reparto = Math.round(g.porcentajePagador ?? 50) !== 50 ? ` · reparto ${Math.round(g.porcentajePagador)}/${100 - Math.round(g.porcentajePagador)}` : '';
  return `
    <div class="fila pulsable" data-accion="editarGasto" data-id="${esc(g.id)}">
      <div class="icono">${iconoCategoria(g.categoria)}</div>
      <div class="cuerpo">
        <div class="titulo">${esc(g.concepto || 'Gasto')}${g.reservaId ? ' <span class="chip gris">Reserva</span>' : ''}</div>
        <div class="sub">Pagó ${esc(nombreDe(g.pagadoPorId, sesion.miId))}${esc(original)}${esc(reparto)}</div>
      </div>
      <div class="derecha" style="color:var(--texto);font-weight:600">${esc(dinero(g.importe))}</div>
    </div>`;
}

// ----- Presupuesto por categorías (como PresupuestoCategorias.swift) ----------------------
// El presupuesto se reparte entre comida, transporte, alojamiento, entradas y otros.
// Se guarda en `presupuestoCategorias` ({ "Comida": 120, … }) y se cambia con la
// misma regla que el presupuesto total: hasta el día antes de salir.

const NOMBRES_CATEGORIAS = CATEGORIAS_GASTO.map(([c]) => c);

/** Categoría de un gasto; las desconocidas cuentan como «Otros» (igual que su icono). */
const categoriaDe = (g) => (NOMBRES_CATEGORIAS.includes(g.categoria) ? g.categoria : 'Otros');

/** Lo que se guarda: categorías conocidas, cantidades mayores que 0 y redondeadas a céntimos. */
function repartoLimpio(reparto) {
  const r = {};
  for (const c of NOMBRES_CATEGORIAS) {
    const v = Number(reparto?.[c]);
    if (Number.isFinite(v) && v > 0) r[c] = redondear2(v);
  }
  return r;
}

const sumaReparto = (reparto) => Object.values(repartoLimpio(reparto)).reduce((t, v) => t + v, 0);
const presupuestoEditable = (e) => !haEmpezado(e);

/** Las categorías con algo gastado o previsto, en el orden de siempre. */
function filasCategorias(gastos, reparto) {
  const limpio = repartoLimpio(reparto);
  return CATEGORIAS_GASTO.map(([c, icono]) => {
    const gastado = gastos.filter((g) => categoriaDe(g) === c).reduce((t, g) => t + (g.importe || 0), 0);
    const previsto = limpio[c] || 0;
    return { categoria: c, icono, gastado, previsto, pasado: previsto > 0 && gastado > previsto + 0.005 };
  }).filter((f) => f.gastado > 0 || f.previsto > 0);
}

function colorCategoria(f) {
  if (f.pasado) return 'var(--rojo)';
  if (f.gastado / f.previsto > 0.8) return 'var(--naranja)';
  return 'var(--verde)';
}

function seccionCategorias(e, gastos) {
  const filas = filasCategorias(gastos, e.presupuestoCategorias);
  const hayReparto = Object.keys(repartoLimpio(e.presupuestoCategorias)).length > 0;
  const editable = presupuestoEditable(e);
  if (!filas.length && !(editable && e.presupuesto > 0)) return '';
  const total = gastos.reduce((t, g) => t + (g.importe || 0), 0);

  const htmlFila = (f) => {
    let sub;
    let barra = '';
    if (f.previsto > 0) {
      const color = colorCategoria(f);
      sub = `<div class="sub" style="color:${color};font-weight:600">${f.pasado
        ? `Os habéis pasado ${esc(dinero(f.gastado - f.previsto))}`
        : `Quedan ${esc(dinero(f.previsto - f.gastado))}`}</div>`;
      barra = `<div class="barra-progreso" style="height:6px;margin:6px 0 0"><div style="width:${Math.min(100, (f.gastado / f.previsto) * 100).toFixed(1)}%;background:${color}"></div></div>`;
    } else {
      sub = '<div class="sub">Sin presupuesto propio</div>';
      // Sin límite propio: qué parte del total se ha ido en esta categoría.
      if (total > 0) barra = `<div class="barra-progreso" style="height:4px;margin:6px 0 0"><div style="width:${((f.gastado / total) * 100).toFixed(1)}%;background:var(--azul);opacity:.55"></div></div>`;
    }
    return `
      <div class="fila" style="display:block">
        <div style="display:flex;align-items:center;gap:12px">
          <div class="icono">${f.icono}</div>
          <div class="cuerpo">
            <div class="titulo" style="font-family:var(--serif)">${esc(f.categoria)}</div>
            ${sub}
          </div>
          <div class="derecha" style="text-align:right">
            <div style="font-family:var(--serif);font-weight:700;color:${f.pasado ? 'var(--rojo)' : 'var(--texto)'}">${esc(dinero(f.gastado))}</div>
            ${f.previsto > 0 ? `<div class="sub">de ${esc(dinero(f.previsto))}</div>` : ''}
          </div>
        </div>
        ${barra}
      </div>`;
  };

  let pie = '';
  if (hayReparto && e.presupuesto > 0) {
    const sinRepartir = e.presupuesto - sumaReparto(e.presupuestoCategorias);
    if (sinRepartir > 0.005) pie = `${dinero(sinRepartir)} del presupuesto sin asignar a ninguna categoría.`;
    else if (sinRepartir < -0.005) pie = `⚠️ Lo repartido supera el presupuesto total en ${dinero(-sinRepartir)}.`;
    else pie = 'Todo el presupuesto está repartido.';
  } else if (!hayReparto) {
    pie = 'Las barras azules muestran qué parte de lo gastado se va en cada categoría.';
  }

  return `
    <h2>Por categorías</h2>
    <div class="lista">
      ${filas.map(htmlFila).join('')}
      ${editable ? `<button class="fila pulsable" style="width:100%;text-align:left;color:var(--acento);font-weight:600" data-accion="repartirPresupuesto" data-escapada="${esc(e.id)}">📊 ${hayReparto ? 'Cambiar el reparto' : 'Repartir el presupuesto por categorías'}</button>` : ''}
    </div>
    ${pie ? `<p class="nota">${esc(pie)}</p>` : ''}`;
}

function abrirReparto(e) {
  const gastos = gastosDe(e.id);
  const actual = repartoLimpio(e.presupuestoCategorias);
  const hayReparto = Object.keys(actual).length > 0;
  const gastadoEn = (c) => gastos.filter((g) => categoriaDe(g) === c).reduce((t, g) => t + (g.importe || 0), 0);
  const leer = (v) => {
    const r = {};
    for (const c of NOMBRES_CATEGORIAS) r[c] = Math.max(0, v[`cat${c}`] || 0);
    return r;
  };
  const resumen = (v) => {
    const repartido = sumaReparto(leer(v));
    if (!(e.presupuesto > 0)) return `Repartido: ${dinero(repartido)}. Este viaje no tiene presupuesto total: cada categoría tendrá su propio límite.`;
    const queda = e.presupuesto - repartido;
    return `Repartido: ${dinero(repartido)} de ${dinero(e.presupuesto)}. ${queda >= -0.005
      ? `Sin asignar: ${dinero(Math.max(0, queda))}.`
      : `⚠️ Os pasáis del total en ${dinero(-queda)}.`}`;
  };
  const campos = CATEGORIAS_GASTO.map(([c, icono]) => {
    const gastado = gastadoEn(c);
    return {
      id: `cat${c}`, etiqueta: `${icono} ${c} (€)`, tipo: 'numero', valor: actual[c] || '', placeholder: 'Sin límite',
      ayuda: gastado > 0 ? `Gastado: ${dinero(gastado)}` : ''
    };
  });
  // La última fila lleva el resumen, que cambia al escribir.
  campos[campos.length - 1].ayudaDe = resumen;
  if (e.presupuesto > 0) {
    campos.push({
      id: 'rellenar', etiqueta: 'Poner lo que falta en «Otros»', tipo: 'check', valor: false,
      alCambiar(v, poner) {
        if (!v.rellenar) return;
        const queda = e.presupuesto - sumaReparto(leer(v));
        if (queda > 0.005) poner('catOtros', redondear2((v.catOtros || 0) + queda));
        poner('rellenar', false);
      }
    });
  }
  abrirFormulario({
    titulo: 'Repartir presupuesto',
    campos,
    nota: 'Dejad en blanco las categorías sin límite propio. Los precios de las reservas cuentan en Transporte o Alojamiento.',
    alGuardar(v) {
      reemplazarCampos('escapadas', e.id, { presupuestoCategorias: repartoLimpio(leer(v)) });
    },
    alBorrar: hayReparto ? () => { reemplazarCampos('escapadas', e.id, { presupuestoCategorias: {} }); } : null,
    textoBorrar: 'Quitar el reparto'
  });
}

export function pintar(e) {
  actualizarDivisas();
  const gastos = gastosDe(e.id);
  const pagos = pagosDe(e.id);
  // Empresa: aprobación, liquidación con la empresa, anticipos y CSV (gastosEmpresa.js).
  const deEmpresa = esEmpresa();
  const ctx = deEmpresa ? empresa.contexto(e) : null;
  const pintarFila = deEmpresa ? (g) => empresa.fila(g, ctx) : filaGasto;
  // En un grupo de amigos, las cuentas de todos (y sin «Saldar cuentas» de pareja).
  let html = deEmpresa ? empresa.tarjeta(e, ctx)
    : repartoEntreVarios() ? tarjetaGrupo(e, gastos, pagos) : tarjetaResumen(e, gastos, pagos);
  html += seccionCategorias(e, gastos);

  // Agrupados por día (el más reciente primero).
  const grupos = new Map();
  for (const g of gastos) {
    const clave = inicioDelDia(g.fecha).getTime();
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(g);
  }
  if (!gastos.length) {
    html += `<div class="lista">${vacio('Aún no hay gastos.')}</div>`;
  }
  for (const [clave, lista] of grupos) {
    const fecha = new Date(clave);
    const dia = diaDelViaje(e, fecha);
    const total = lista.reduce((t, g) => t + g.importe, 0);
    html += `<h2>${dia ? `Día ${dia} · ` : ''}${esc(fechaLarga(fecha))}<span style="float:right;text-transform:none">${esc(dinero(total))}</span></h2>
      <div class="lista">${lista.map(pintarFila).join('')}</div>`;
  }

  if (deEmpresa) html += empresa.seccionAnticipos(e);
  if (pagos.length && !deEmpresa) {
    html += `<h2>Pagos entre vosotros</h2><div class="lista">${pagos.map((p) => `
      <div class="fila">
        <div class="icono">🤝</div>
        <div class="cuerpo">
          <div class="titulo">${esc(repartoEntreVarios() ? nombreEnGrupo(p.deId) : nombreDe(p.deId, sesion.miId))} → ${esc(repartoEntreVarios() ? nombreEnGrupo(p.aId) : nombreDe(p.aId, sesion.miId))}</div>
          <div class="sub">${esc(fechaLarga(p.fecha))}</div>
        </div>
        <div class="derecha">${esc(dinero(p.importe))}</div>
        <button class="mini peligro" data-accion="borrarPago" data-id="${esc(p.id)}" title="Borrar pago">✕</button>
      </div>`).join('')}</div>
      <p class="nota">Los pagos para saldar no cuentan como gasto del viaje.</p>`;
  }
  if (divisas.fecha) {
    html += `<p class="nota">Tasas de cambio orientativas del ${esc(fechaLarga(divisas.fecha))}. Se pueden corregir a mano en cada gasto.</p>`;
  }
  return html;
}

// ----- Formulario de gasto --------------------------------------------------------------

/**
 * Gasto en un grupo de amigos: «¿Quién pagó?» y «Entre quiénes» (una casilla por persona,
 * con «Todos» y «Solo yo»). Se guarda repartoEntre (ordenada) y porcentajePagador = 50.
 */
function abrirGastoGrupo(g, nuevo, e) {
  const lista = [...new Set(['EUR', e.divisaDestino || 'EUR', g.codigoDivisa, ...DIVISAS])];
  const todos = idsMiembros();
  // Las personas: los miembros y, si un gasto antiguo tenía a alguien más, también.
  const personas = [...new Set([...todos, ...(g.repartoEntre || []), g.pagadoPorId].filter(Boolean))];
  const elegidos = new Set(nuevo ? todos : (g.repartoEntre?.length ? g.repartoEntre : participantes(g, todos)));
  const idCasilla = (i) => `entre${i}`;
  const seleccion = (v) => personas.filter((_, i) => v[idCasilla(i)]);
  const importeEuros = (v) => {
    const tasa = v.codigoDivisa === 'EUR' ? 1 : (v.tasaAEuros > 0 ? v.tasaAEuros : tasaAEuros(v.codigoDivisa) || 0);
    return (v.importeOriginal || 0) * tasa;
  };
  const pie = (v) => {
    const n = seleccion(v).length;
    if (!n) return 'Elegid al menos a una persona.';
    return `A cada uno le tocan ${dinero(redondear2(importeEuros(v) / n))} (${n} ${n === 1 ? 'persona' : 'personas'})`;
  };
  const casillas = personas.map((id, i) => ({
    id: idCasilla(i), etiqueta: nombreEnGrupo(id, { conTu: true }), tipo: 'check', valor: elegidos.has(id)
  }));
  casillas[casillas.length - 1].ayudaDe = pie;

  abrirFormulario({
    titulo: nuevo ? 'Nuevo gasto' : 'Gasto',
    campos: [
      { id: 'concepto', etiqueta: 'Concepto', tipo: 'texto', valor: g.concepto, placeholder: 'Ej: Cena en Trastevere' },
      { id: 'importeOriginal', etiqueta: 'Importe', tipo: 'numero', valor: g.importeOriginal || '' },
      {
        id: 'codigoDivisa', etiqueta: 'Divisa', tipo: 'select', valor: g.codigoDivisa, opciones: lista.map((d) => [d, d]),
        alCambiar(v, poner) {
          if (v.codigoDivisa === g.codigoDivisa && !nuevo) return;
          const t = tasaAEuros(v.codigoDivisa);
          if (t) poner('tasaAEuros', Math.round(t * 1e6) / 1e6);
        }
      },
      {
        id: 'tasaAEuros', etiqueta: '1 unidad = X €', tipo: 'numero', valor: g.tasaAEuros,
        si: (v) => v.codigoDivisa !== 'EUR', ayuda: 'Tasa orientativa: corrígela si en el banco te cobraron otra.'
      },
      {
        id: 'pagadoPorId', etiqueta: '¿Quién pagó?', tipo: 'select', valor: g.pagadoPorId || sesion.miId,
        opciones: personas.map((id) => [id, nombreEnGrupo(id, { conTu: true })])
      },
      ...casillas,
      { id: 'categoria', etiqueta: 'Categoría', tipo: 'select', valor: g.categoria, opciones: CATEGORIAS_GASTO.map(([c, i]) => [c, `${i} ${c}`]) },
      { id: 'fecha', etiqueta: 'Día', tipo: 'fecha', valor: g.fecha }
    ],
    nota: g.reservaId ? 'Este gasto es el precio de una reserva: el importe se cambia desde Reservas.' : '',
    alGuardar(v) {
      if (!v.concepto) return 'Escribe el concepto.';
      if (!(v.importeOriginal > 0)) return 'Pon el importe.';
      const tasa = v.codigoDivisa === 'EUR' ? 1 : (v.tasaAEuros > 0 ? v.tasaAEuros : tasaAEuros(v.codigoDivisa));
      if (!tasa) return 'Falta la tasa de cambio de esa divisa.';
      const entre = seleccion(v);
      if (!entre.length) return 'Elegid entre quiénes se reparte (al menos 1 persona).';
      const fecha = v.fecha ? combinando(v.fecha, g.fecha || new Date()) : g.fecha;
      const campos = {
        concepto: v.concepto,
        importeOriginal: redondear2(v.importeOriginal),
        codigoDivisa: v.codigoDivisa,
        tasaAEuros: tasa,
        importe: redondear2(v.importeOriginal * tasa),
        pagadoPorId: v.pagadoPorId,
        repartoEntre: [...entre].sort(),
        porcentajePagador: 50,
        categoria: v.categoria,
        fecha
      };
      if (nuevo) guardar('gastos', { ...g, ...campos });
      else cambiar('gastos', g.id, campos);
    },
    alBorrar: nuevo ? null : () => {
      if (!confirmar(`¿Borrar el gasto «${g.concepto}»?`)) return false;
      borrarConDeshacer('gastos', g.id, 'Gasto borrado');
    },
    textoBorrar: 'Borrar gasto'
  });

  // «Entre quiénes»: título y los botones «Todos» y «Solo yo» encima de las casillas.
  const m = document.getElementById('modal');
  const primera = m.querySelector(`[data-campo="${idCasilla(0)}"]`);
  if (!primera) return;
  const cabeza = document.createElement('div');
  cabeza.className = 'campo entre-quienes';
  cabeza.innerHTML = `<span class="etiqueta-entre">Entre quiénes</span>
    <button type="button" class="mini" data-entre="todos">Todos</button>
    <button type="button" class="mini" data-entre="yo">Solo yo</button>`;
  primera.before(cabeza);
  cabeza.addEventListener('click', (ev) => {
    const boton = ev.target.closest('[data-entre]');
    if (!boton) return;
    personas.forEach((id, i) => {
      const caja = m.querySelector(`#f-${idCasilla(i)}`);
      if (caja) caja.checked = boton.dataset.entre === 'todos' ? todos.includes(id) : id === sesion.miId;
    });
    m.querySelector('form').dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function abrirGasto(g, nuevo, e) {
  if (esEmpresa()) return empresa.abrirGasto(g, nuevo, e);
  if (repartoEntreVarios()) return abrirGastoGrupo(g, nuevo, e);
  const lista = [...new Set(['EUR', e.divisaDestino || 'EUR', g.codigoDivisa, ...DIVISAS])];
  const personas = nube.miembros.length ? nube.miembros : [{ id: sesion.miId, nombre: sesion.miNombre }];
  abrirFormulario({
    titulo: nuevo ? 'Nuevo gasto' : 'Gasto',
    campos: [
      { id: 'concepto', etiqueta: 'Concepto', tipo: 'texto', valor: g.concepto, placeholder: 'Ej: Cena en Trastevere' },
      { id: 'importeOriginal', etiqueta: 'Importe', tipo: 'numero', valor: g.importeOriginal || '' },
      {
        id: 'codigoDivisa', etiqueta: 'Divisa', tipo: 'select', valor: g.codigoDivisa, opciones: lista.map((d) => [d, d]),
        alCambiar(v, poner) {
          // Al cambiar de divisa se pone su tasa (se puede corregir a mano).
          if (v.codigoDivisa === g.codigoDivisa && !nuevo) return;
          const t = tasaAEuros(v.codigoDivisa);
          if (t) poner('tasaAEuros', Math.round(t * 1e6) / 1e6);
        }
      },
      {
        id: 'tasaAEuros', etiqueta: '1 unidad = X €', tipo: 'numero', valor: g.tasaAEuros,
        si: (v) => v.codigoDivisa !== 'EUR', ayuda: 'Tasa orientativa: corrígela si en el banco te cobraron otra.'
      },
      { id: 'pagadoPorId', etiqueta: 'Pagó', tipo: 'select', valor: g.pagadoPorId, opciones: personas.map((m) => [m.id, m.id === sesion.miId ? `${m.nombre} (tú)` : m.nombre]) },
      {
        id: 'porcentajePagador', etiqueta: 'Parte de quien pagó (%)', tipo: 'numero', valor: g.porcentajePagador ?? 50,
        ayuda: '50 = a medias. 100 = lo paga entero quien pagó. 0 = todo es del otro.'
      },
      { id: 'categoria', etiqueta: 'Categoría', tipo: 'select', valor: g.categoria, opciones: CATEGORIAS_GASTO.map(([c, i]) => [c, `${i} ${c}`]) },
      { id: 'fecha', etiqueta: 'Día', tipo: 'fecha', valor: g.fecha }
    ],
    nota: g.reservaId ? 'Este gasto es el precio de una reserva: también se cambia desde Reservas en el iPhone.' : '',
    alGuardar(v) {
      if (!v.concepto) return 'Escribe el concepto.';
      if (!(v.importeOriginal > 0)) return 'Pon el importe.';
      const tasa = v.codigoDivisa === 'EUR' ? 1 : (v.tasaAEuros > 0 ? v.tasaAEuros : tasaAEuros(v.codigoDivisa));
      if (!tasa) return 'Falta la tasa de cambio de esa divisa.';
      const pct = Math.min(Math.max(Number.isFinite(v.porcentajePagador) ? v.porcentajePagador : 50, 0), 100);
      // Se conserva la hora original del gasto si solo cambia el día.
      const fecha = v.fecha ? combinando(v.fecha, g.fecha || new Date()) : g.fecha;
      const campos = {
        concepto: v.concepto,
        importeOriginal: redondear2(v.importeOriginal),
        codigoDivisa: v.codigoDivisa,
        tasaAEuros: tasa,
        importe: redondear2(v.importeOriginal * tasa),
        pagadoPorId: v.pagadoPorId,
        porcentajePagador: pct,
        categoria: v.categoria,
        fecha
      };
      if (nuevo) guardar('gastos', { ...g, ...campos });
      else cambiar('gastos', g.id, campos);
    },
    alBorrar: nuevo ? null : () => {
      if (!confirmar(`¿Borrar el gasto «${g.concepto}»?`)) return false;
      borrarConDeshacer('gastos', g.id, 'Gasto borrado');
    },
    textoBorrar: 'Borrar gasto'
  });
}

export const acciones = {
  ...empresa.acciones,

  nuevoGasto(el) {
    const e = nube.datos.escapadas.find((x) => x.id === el.dataset.escapada);
    if (!e) return;
    // Durante el viaje, hoy; si no, el primer día.
    const hoy = new Date();
    const fecha = diaDelViaje(e, hoy) ? hoy : combinando(e.fechaInicio, hoy);
    const g = nuevoGasto(e.id, sesion.miId, fecha);
    if (e.divisaDestino && e.divisaDestino !== 'EUR' && tasaAEuros(e.divisaDestino)) {
      g.codigoDivisa = e.divisaDestino;
      g.tasaAEuros = tasaAEuros(e.divisaDestino);
    }
    abrirGasto(g, true, e);
  },

  editarGasto(el) {
    const g = nube.datos.gastos.find((x) => x.id === el.dataset.id);
    const e = g && nube.datos.escapadas.find((x) => x.id === g.escapadaId);
    if (g && e) abrirGasto(g, false, e);
  },

  saldar(el) {
    const e = nube.datos.escapadas.find((x) => x.id === el.dataset.escapada);
    if (!e) return;
    const r = resumenGastos(gastosDe(e.id), sesion.miId, pagosDe(e.id));
    const pareja = nube.miembros.find((m) => m.id !== sesion.miId);
    if (!pareja) return;
    const yoPago = r.saldo < 0;
    const deId = yoPago ? sesion.miId : pareja.id;
    const aId = yoPago ? pareja.id : sesion.miId;
    abrirFormulario({
      titulo: 'Saldar cuentas',
      textoGuardar: 'Registrar',
      campos: [
        { id: 'importe', etiqueta: `${nombreDe(deId, sesion.miId)} paga a ${nombreDe(aId, sesion.miId)} (€)`, tipo: 'numero', valor: Math.round(Math.abs(r.saldo) * 100) / 100 }   // igual que en el iPhone
      ],
      nota: 'Apunta aquí cuando uno le pase el dinero al otro (Bizum, transferencia…). No cuenta como gasto del viaje.',
      alGuardar(v) {
        if (!(v.importe > 0)) return 'Pon el importe.';
        guardar('pagos', nuevoPago(e.id, deId, aId, redondear2(v.importe)));
      }
    });
  },

  /** Grupo: «Luis → Ana 23,40 €» ya pagado: se apunta como un pago (como Saldar cuentas). */
  pagadoGrupo(el) {
    const importe = Number(el.dataset.importe);
    if (!(importe > 0)) return;
    const de = nombreEnGrupo(el.dataset.de);
    const a = nombreEnGrupo(el.dataset.a);
    if (!confirmar(`¿${de} ya le ha pagado ${dinero(importe)} a ${a}?\n\nSe apunta como un pago entre vosotros (no cuenta como gasto del viaje).`)) return;
    guardar('pagos', nuevoPago(el.dataset.escapada, el.dataset.de, el.dataset.a, redondear2(importe)));
  },

  repartirPresupuesto(el) {
    const e = nube.datos.escapadas.find((x) => x.id === el.dataset.escapada);
    if (e && presupuestoEditable(e)) abrirReparto(e);
  },

  borrarPago(el) {
    if (confirmar('¿Borrar este pago?')) borrarConDeshacer('pagos', el.dataset.id, 'Pago borrado');
  }
};
