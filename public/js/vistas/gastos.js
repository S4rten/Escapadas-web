// ============================================================================
// GASTOS: resumen (total, presupuesto y cuentas entre vosotros), gastos por día
// y pagos para saldar (como VistaGastos.swift y VistaSaldar.swift).
// ============================================================================

import { nube, gastosDe, pagosDe, guardar, cambiar, borrar, nombreDe, nombreDePareja } from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, dinero, fechaLarga, inicioDelDia, redondear2, combinando } from '../util.js';
import { CATEGORIAS_GASTO, iconoCategoria, nuevoGasto, nuevoPago, resumenGastos, DIVISAS, diaDelViaje } from '../modelos.js';
import { abrirFormulario, confirmar } from '../ui.js';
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

function filaGasto(g) {
  const original = g.codigoDivisa && g.codigoDivisa !== 'EUR' ? ` · ${dinero(g.importeOriginal, g.codigoDivisa)}` : '';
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

export function pintar(e) {
  actualizarDivisas();
  const gastos = gastosDe(e.id);
  const pagos = pagosDe(e.id);
  let html = tarjetaResumen(e, gastos, pagos);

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
      <div class="lista">${lista.map(filaGasto).join('')}</div>`;
  }

  if (pagos.length) {
    html += `<h2>Pagos entre vosotros</h2><div class="lista">${pagos.map((p) => `
      <div class="fila">
        <div class="icono">🤝</div>
        <div class="cuerpo">
          <div class="titulo">${esc(nombreDe(p.deId, sesion.miId))} → ${esc(nombreDe(p.aId, sesion.miId))}</div>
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

function abrirGasto(g, nuevo, e) {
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
      borrar('gastos', g.id);
    },
    textoBorrar: 'Borrar gasto'
  });
}

export const acciones = {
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
        { id: 'importe', etiqueta: `${nombreDe(deId, sesion.miId)} paga a ${nombreDe(aId, sesion.miId)} (€)`, tipo: 'numero', valor: redondear2(Math.abs(r.saldo)) }
      ],
      nota: 'Apunta aquí cuando uno le pase el dinero al otro (Bizum, transferencia…). No cuenta como gasto del viaje.',
      alGuardar(v) {
        if (!(v.importe > 0)) return 'Pon el importe.';
        guardar('pagos', nuevoPago(e.id, deId, aId, redondear2(v.importe)));
      }
    });
  },

  borrarPago(el) {
    if (confirmar('¿Borrar este pago?')) borrar('pagos', el.dataset.id);
  }
};
