// ============================================================================
// GASTOS DE EMPRESA (solo espacios de empresa, como en el iPhone):
//   - resumen: total, lo pagado con la tarjeta de la empresa, «N por aprobar»,
//     «N fuera de política» y la liquidación de cada viajero con la empresa;
//   - cada gasto con su aprobación (los gestores aprueban o rechazan desde la fila),
//     tarjeta de empresa, centro de coste y justificantes;
//   - anticipos, reembolsos y devoluciones (solo gestores);
//   - exportar los gastos del viaje a CSV.
// En empresa los gastos NO se reparten: cada uno lo adelanta alguien o lo paga la empresa.
// ============================================================================

import {
  nube, gastosDe, anticiposDe, alojamientosDe, billetesDe, guardar, cambiar, borrar,
  soyGestor, borrarGastoConJustificantes
} from '../nube.js';
import { sesion } from '../sesion.js';
import { esc, dinero, fechaMedia, redondear2, combinando } from '../util.js';
import {
  CATEGORIAS_GASTO, iconoCategoria, DIVISAS, aprobacionDe, APROBACIONES, TIPOS_ANTICIPO, tipoAnticipo,
  nuevoAnticipo, liquidacionEmpresa, fueraDePolitica, csvGastos
} from '../modelos.js';
import { abrirFormulario, confirmar, aviso } from '../ui.js';
import { tasaAEuros } from '../divisas.js';
import { viajeros } from './visados.js';

// ----- Datos ---------------------------------------------------------------------------------

function nombre(id, { conTu = false } = {}) {
  const m = nube.miembros.find((x) => x.id === id);
  const n = m?.nombre || (id === sesion.miId ? sesion.miNombre || 'Tú' : 'Alguien');
  return conTu && id === sesion.miId ? `${n} (tú)` : n;
}

const politica = () => ({ dietaDiaria: nube.espacio.dietaDiaria || 0, hotelNoche: nube.espacio.hotelNoche || 0 });

/** Lo que hace falta para pintar los gastos de un viaje (se calcula una vez). */
export function contexto(e) {
  const gastos = gastosDe(e.id);
  return { gastos, fuera: fueraDePolitica(e, gastos, alojamientosDe(e.id), politica()) };
}

// ----- Resumen y liquidación -----------------------------------------------------------------

function textoSaldo(id, saldo) {
  const yo = id === sesion.miId;
  if (Math.abs(saldo) < 0.005) return ['en-paz', 'En paz con la empresa'];
  if (saldo > 0) return ['le-deben', yo ? `La empresa te debe ${dinero(saldo)}` : `La empresa le debe ${dinero(saldo)} a ${nombre(id)}`];
  return ['debe', yo ? `Devuelves ${dinero(-saldo)} a la empresa` : `${nombre(id)} devuelve ${dinero(-saldo)}`];
}

export function tarjeta(e, ctx) {
  const { gastos, fuera } = ctx;
  const total = gastos.reduce((t, g) => t + (g.importe || 0), 0);
  const conTarjeta = gastos.filter((g) => g.pagoEmpresa && aprobacionDe(g) !== 'rechazado').reduce((t, g) => t + (g.importe || 0), 0);
  const porAprobar = gastos.filter((g) => aprobacionDe(g) === '').length;
  const liquidacion = liquidacionEmpresa(viajeros(e), gastos, anticiposDe(e.id));
  // Tú primero; después, en el orden de la liquidación.
  liquidacion.sort((a, b) => (a.id === sesion.miId ? -1 : b.id === sesion.miId ? 1 : 0));

  let presupuesto = '';
  if (e.presupuesto > 0) {
    const pct = Math.min(100, (total / e.presupuesto) * 100);
    const pasado = total > e.presupuesto;
    presupuesto = `
      <div class="barra-progreso ${pasado ? 'pasada' : ''}"><div style="width:${pct.toFixed(1)}%"></div></div>
      <div class="nota" style="margin:0">${pasado
        ? `Os habéis pasado ${esc(dinero(total - e.presupuesto))} del presupuesto (${esc(dinero(e.presupuesto))})`
        : `Quedan ${esc(dinero(e.presupuesto - total))} de ${esc(dinero(e.presupuesto))}`}</div>`;
  }

  return `
    <div class="tarjeta">
      <div class="nota" style="margin:0">Total gastado</div>
      <div class="cifra">${esc(dinero(total))}</div>
      <div class="nota" style="margin:0 0 8px">💳 ${esc(dinero(conTarjeta))} con la tarjeta de la empresa</div>
      ${porAprobar || fuera.size ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
        ${porAprobar ? `<span class="chip naranja">${porAprobar} por aprobar</span>` : ''}
        ${fuera.size ? `<span class="chip rojo">${fuera.size} fuera de política</span>` : ''}
      </div>` : ''}
      ${presupuesto}
      <div class="cuentas-grupo">
        ${liquidacion.map((p) => {
          const [clase, texto] = textoSaldo(p.id, p.saldo);
          const partes = [`Adelantado ${dinero(p.adelantado)}`];
          if (p.anticipado) partes.push(`anticipos ${dinero(p.anticipado)}`);
          if (p.reembolsado) partes.push(`reembolsado ${dinero(p.reembolsado)}`);
          if (p.devuelto) partes.push(`devuelto ${dinero(p.devuelto)}`);
          return `
          <div class="caja-persona">
            <div class="titulo">${esc(nombre(p.id, { conTu: true }))}</div>
            <div class="sub">${esc(partes.join(' · '))}</div>
            <span class="pildora-saldo ${clase}">${esc(texto)}</span>
          </div>`;
        }).join('') || '<div class="nota" style="margin:0">Aún no hay nadie con gastos.</div>'}
      </div>
      <div class="acciones" style="margin-bottom:0">
        <button class="principal" data-accion="nuevoGasto" data-escapada="${esc(e.id)}">＋ Añadir gasto</button>
        ${soyGestor() ? `<button data-accion="nuevoAnticipo" data-escapada="${esc(e.id)}">💶 Anticipo o reembolso</button>` : ''}
        <button data-accion="exportarCsv" data-escapada="${esc(e.id)}"${gastos.length ? '' : ' disabled'}>⬇️ Exportar gastos a CSV</button>
      </div>
    </div>
    ${politica().dietaDiaria || politica().hotelNoche ? `<p class="nota">Política: ${[
      politica().dietaDiaria ? `dieta ${dinero(politica().dietaDiaria)}/día` : '',
      politica().hotelNoche ? `hotel ${dinero(politica().hotelNoche)}/noche` : ''
    ].filter(Boolean).join(' · ')}. Fuera de política solo se avisa.</p>` : ''}`;
}

// ----- Una fila de gasto ---------------------------------------------------------------------

const CHIP_APROBACION = { '': 'naranja', aprobado: 'verde', rechazado: 'rojo' };

export function fila(g, ctx) {
  const estado = aprobacionDe(g);
  const original = g.codigoDivisa && g.codigoDivisa !== 'EUR' ? ` · ${dinero(g.importeOriginal, g.codigoDivisa)}` : '';
  const justificantes = billetesDe(g.id).length;
  const sub = [
    g.pagoEmpresa ? '💳 Tarjeta de la empresa' : `Adelantó ${nombre(g.pagadoPorId)}`,
    g.centroCoste ? `🏷️ ${g.centroCoste}` : ''
  ].filter(Boolean).join(' · ') + original;
  const botonesGestor = soyGestor() ? `
      ${estado !== 'aprobado' ? `<button class="mini" data-accion="aprobarGasto" data-id="${esc(g.id)}" data-valor="aprobado" title="Aprobar">✓</button>` : ''}
      ${estado !== 'rechazado' ? `<button class="mini peligro" data-accion="aprobarGasto" data-id="${esc(g.id)}" data-valor="rechazado" title="Rechazar">✕</button>` : ''}` : '';
  return `
    <div class="fila pulsable" data-accion="editarGasto" data-id="${esc(g.id)}" style="${estado === 'rechazado' ? 'opacity:.6' : ''}">
      <div class="icono">${iconoCategoria(g.categoria)}</div>
      <div class="cuerpo">
        <div class="titulo">${esc(g.concepto || 'Gasto')}
          <span class="chip ${CHIP_APROBACION[estado]}">${APROBACIONES[estado]}</span>
          ${ctx.fuera.has(g.id) ? '<span class="chip rojo">Fuera de política</span>' : ''}
          ${g.reservaId ? '<span class="chip gris">Reserva</span>' : ''}
        </div>
        <div class="sub">${esc(sub)}</div>
      </div>
      <button class="mini" data-accion="verBilletes" data-reserva="${esc(g.id)}" data-escapada="${esc(g.escapadaId)}"
        data-titulo="${esc(`Justificante · ${g.concepto || 'Gasto'}`)}" title="Justificantes">📎${justificantes ? ` ${justificantes}` : ''}</button>
      ${botonesGestor}
      <div class="derecha" style="color:var(--texto);font-weight:600">${esc(dinero(g.importe))}</div>
    </div>`;
}

// ----- Anticipos y reembolsos ------------------------------------------------------------------

export function seccionAnticipos(e) {
  const lista = anticiposDe(e.id);
  if (!lista.length && !soyGestor()) return '';
  const gestor = soyGestor();
  return `
    <h2>Anticipos y reembolsos</h2>
    <div class="lista">
      ${lista.length ? lista.map((a) => {
        const [, icono, etiqueta] = TIPOS_ANTICIPO.find(([t]) => t === tipoAnticipo(a));
        return `
        <div class="fila ${gestor ? 'pulsable' : ''}" ${gestor ? `data-accion="editarAnticipo" data-id="${esc(a.id)}"` : ''}>
          <div class="icono">${icono}</div>
          <div class="cuerpo">
            <div class="titulo">${esc(etiqueta)} · ${esc(nombre(a.personaId, { conTu: true }))}</div>
            <div class="sub">${esc(fechaMedia(a.fecha))}${a.nota ? ` · ${esc(a.nota)}` : ''}</div>
          </div>
          <div class="derecha" style="color:var(--texto);font-weight:600">${esc(dinero(Number(a.importe) || 0))}</div>
        </div>`;
      }).join('') : '<div class="fila vacia">Sin anticipos ni reembolsos.</div>'}
    </div>
    <p class="nota">${gestor ? 'Solo los gestores apuntan anticipos, reembolsos y devoluciones.' : 'Los apuntan los gestores.'}</p>`;
}

function personasAnticipo(e) {
  const liquidacion = liquidacionEmpresa(viajeros(e), gastosDe(e.id), anticiposDe(e.id)).map((p) => p.id);
  return [...new Set([...liquidacion, ...nube.miembros.map((m) => m.id)])];
}

function abrirAnticipo(a, nuevo, e) {
  const personas = [...new Set([...personasAnticipo(e), a.personaId].filter(Boolean))];
  abrirFormulario({
    titulo: nuevo ? 'Anticipo o reembolso' : 'Movimiento',
    campos: [
      { id: 'tipo', etiqueta: 'Qué es', tipo: 'select', valor: tipoAnticipo(a), opciones: TIPOS_ANTICIPO.map(([t, i, n, d]) => [t, `${i} ${n} · ${d}`]) },
      { id: 'personaId', etiqueta: 'Persona', tipo: 'select', valor: a.personaId, opciones: personas.map((id) => [id, nombre(id, { conTu: true })]) },
      { id: 'importe', etiqueta: 'Importe (€)', tipo: 'numero', valor: a.importe || '' },
      { id: 'fecha', etiqueta: 'Día', tipo: 'fecha', valor: a.fecha },
      { id: 'nota', etiqueta: 'Nota (opcional)', tipo: 'texto', valor: a.nota }
    ],
    alGuardar(v) {
      if (!soyGestor()) return 'Solo un gestor puede apuntarlo.';
      if (!v.personaId) return 'Elige la persona.';
      if (!(v.importe > 0)) return 'Pon el importe.';
      const campos = {
        tipo: TIPOS_ANTICIPO.some(([t]) => t === v.tipo) ? v.tipo : 'anticipo',
        personaId: v.personaId,
        importe: redondear2(v.importe),
        fecha: v.fecha ? combinando(v.fecha, a.fecha || new Date()) : (a.fecha || new Date()),
        nota: v.nota || ''
      };
      if (nuevo) guardar('anticipos', { ...a, ...campos });
      else cambiar('anticipos', a.id, campos);
    },
    alBorrar: nuevo ? null : () => {
      if (!soyGestor() || !confirmar('¿Borrar este movimiento?')) return false;
      borrar('anticipos', a.id);
    },
    textoBorrar: 'Borrar'
  });
}

// ----- Formulario de gasto -------------------------------------------------------------------

export function abrirGasto(g, nuevo, e) {
  const gestor = soyGestor();
  const lista = [...new Set(['EUR', e.divisaDestino || 'EUR', g.codigoDivisa, ...DIVISAS])];
  const personas = [...new Set([...viajeros(e), ...nube.miembros.map((m) => m.id), g.pagadoPorId].filter(Boolean))];
  const aprobado = aprobacionDe(g) === 'aprobado';
  const campos = [
    { id: 'concepto', etiqueta: 'Concepto', tipo: 'texto', valor: g.concepto, placeholder: 'Ej: Taxi al aeropuerto' },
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
    { id: 'pagoEmpresa', etiqueta: '💳 Pagado con la tarjeta de la empresa', tipo: 'check', valor: !!g.pagoEmpresa, ayuda: 'No se reembolsa a nadie.' },
    {
      id: 'pagadoPorId', etiqueta: '¿Quién lo adelantó?', tipo: 'select', valor: g.pagadoPorId || sesion.miId,
      opciones: personas.map((id) => [id, nombre(id, { conTu: true })]), si: (v) => !v.pagoEmpresa,
      ayuda: 'La empresa se lo devuelve (sale en su liquidación).'
    },
    { id: 'centroCoste', etiqueta: 'Centro de coste o proyecto', tipo: 'texto', valor: g.centroCoste || '', placeholder: 'Opcional' },
    { id: 'categoria', etiqueta: 'Categoría', tipo: 'select', valor: g.categoria, opciones: CATEGORIAS_GASTO.map(([c, i]) => [c, `${i} ${c}`]) },
    { id: 'fecha', etiqueta: 'Día', tipo: 'fecha', valor: g.fecha }
  ];
  if (gestor) {
    campos.push({
      id: 'aprobacion', etiqueta: 'Aprobación', tipo: 'select', valor: aprobacionDe(g),
      opciones: Object.entries(APROBACIONES)
    });
  }
  const notas = [];
  if (g.reservaId) notas.push('Este gasto es el precio de una reserva: el importe se cambia desde Reservas.');
  if (!gestor && !nuevo) {
    notas.push(aprobado
      ? 'Está aprobado: si cambias el importe, quién lo adelantó o la tarjeta, vuelve a «pendiente». No lo puedes borrar.'
      : 'Si cambias el importe, quién lo adelantó o la tarjeta, vuelve a «pendiente».');
  }

  abrirFormulario({
    titulo: nuevo ? 'Nuevo gasto' : 'Gasto',
    campos,
    nota: notas.join(' '),
    alGuardar(v) {
      if (!v.concepto) return 'Escribe el concepto.';
      if (!(v.importeOriginal > 0)) return 'Pon el importe.';
      const tasa = v.codigoDivisa === 'EUR' ? 1 : (v.tasaAEuros > 0 ? v.tasaAEuros : tasaAEuros(v.codigoDivisa));
      if (!tasa) return 'Falta la tasa de cambio de esa divisa.';
      const fecha = v.fecha ? combinando(v.fecha, g.fecha || new Date()) : g.fecha;
      const datos = {
        concepto: v.concepto,
        importeOriginal: redondear2(v.importeOriginal),
        codigoDivisa: v.codigoDivisa,
        tasaAEuros: tasa,
        importe: redondear2(v.importeOriginal * tasa),
        pagoEmpresa: !!v.pagoEmpresa,
        pagadoPorId: v.pagoEmpresa ? (g.pagadoPorId || sesion.miId) : v.pagadoPorId,
        centroCoste: v.centroCoste || '',
        repartoEntre: [],            // en empresa no se reparte
        categoria: v.categoria,
        fecha
      };
      if (gestor) {
        datos.aprobacion = v.aprobacion === 'aprobado' || v.aprobacion === 'rechazado' ? v.aprobacion : '';
      } else if (nuevo) {
        datos.aprobacion = '';
      } else if (datos.importe !== g.importe || datos.pagadoPorId !== g.pagadoPorId || datos.pagoEmpresa !== !!g.pagoEmpresa) {
        // Quien no es gestor cambia algo de dinero: vuelve a pendiente en la MISMA escritura.
        datos.aprobacion = '';
      }
      if (nuevo) guardar('gastos', { ...g, ...datos });
      else cambiar('gastos', g.id, datos);
    },
    alBorrar: nuevo || (!gestor && aprobado) ? null : () => {
      const n = billetesDe(g.id).length;
      if (!confirmar(`¿Borrar el gasto «${g.concepto}»?${n ? `\n\nTambién se borra${n === 1 ? ' su justificante' : `n sus ${n} justificantes`}.` : ''}\n\nNo se puede deshacer.`)) return false;
      borrarGastoConJustificantes(g.id);
    },
    textoBorrar: 'Borrar gasto'
  });
}

// ----- CSV -----------------------------------------------------------------------------------

function exportarCsv(e) {
  const ctx = contexto(e);
  const texto = csvGastos(e, ctx.gastos, {
    fuera: ctx.fuera,
    nombre: (id) => nombre(id),
    justificantes: (id) => billetesDe(id).length
  });
  const limpio = String(e.titulo || 'viaje').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'viaje';
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `Gastos-${limpio}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ----- Acciones ------------------------------------------------------------------------------

const buscarEscapada = (id) => nube.datos.escapadas.find((x) => x.id === id);

export const acciones = {
  aprobarGasto(el) {
    if (!soyGestor()) return;
    const g = nube.datos.gastos.find((x) => x.id === el.dataset.id);
    if (!g) return;
    const valor = el.dataset.valor === 'aprobado' || el.dataset.valor === 'rechazado' ? el.dataset.valor : '';
    cambiar('gastos', g.id, { aprobacion: valor });
    aviso(valor === 'aprobado' ? 'Gasto aprobado' : valor === 'rechazado' ? 'Gasto rechazado' : 'Gasto pendiente');
  },

  nuevoAnticipo(el) {
    const e = buscarEscapada(el.dataset.escapada);
    if (!e || !soyGestor()) return;
    const personas = personasAnticipo(e);
    abrirAnticipo(nuevoAnticipo(e.id, personas[0] || sesion.miId, sesion.miId), true, e);
  },

  editarAnticipo(el) {
    const a = nube.datos.anticipos.find((x) => x.id === el.dataset.id);
    const e = a && buscarEscapada(a.escapadaId);
    if (a && e && soyGestor()) abrirAnticipo(a, false, e);
  },

  exportarCsv(el) {
    const e = buscarEscapada(el.dataset.escapada);
    if (e) exportarCsv(e);
  }
};
