// ============================================================================
// AJUSTES: sincronización, tu nombre, código del espacio, miembros, seguridad
// (cerrar el espacio, peticiones y accesos), divisas y salir (como VistaAjustes.swift).
// ============================================================================

import {
  nube, registrarMiembro, cambiarCierre, revocarAcceso, desconectar, hayPareja, esGrupo, guardarDatosEspacio,
  esEmpresa, soyGestor, esGestorUid, cambiarGestor,
  soyAdmin, puedoHacermeAdmin, hacermeAdmin, pasarAdmin, borrarEspacioEntero
} from '../nube.js';
import { sesion, tituloEspacio, emojiEspacio } from '../sesion.js';
import { esc, recortado, fechaMedia, fechaLarga, hora, dinero } from '../util.js';
import { confirmar, aviso } from '../ui.js';
import { htmlSolicitudes } from './comunes.js';
import { divisas, actualizarDivisas } from '../divisas.js';
import { ETIQUETAS_DGT, CLAVE_ETIQUETA, etiquetaActual } from '../zonasTrafico.js';

function textoEstado() {
  if (!navigator.onLine) return ['var(--naranja)', 'Sin conexión: los cambios se guardan aquí y se suben al volver.'];
  if (nube.estado === 'error') return ['var(--rojo)', nube.mensajeError];
  if (nube.pendientes) return ['var(--naranja)', 'Subiendo cambios…'];
  if (nube.estado === 'enVivo') return ['var(--verde)', 'Sincronizado con la nube'];
  return ['var(--naranja)', 'Conectando…'];
}

/** Empresa: dieta por día y hotel por noche (0 o vacío = sin límite). Solo la cambian los gestores. */
function htmlPolitica(manda) {
  const { dietaDiaria, hotelNoche } = nube.espacio;
  const valor = (n) => (n > 0 ? String(n) : '');
  const texto = (n) => (n > 0 ? dinero(n) : 'Sin límite');
  return `
    <h2>Política de gastos</h2>
    <div class="lista">
      ${manda ? `
      <div class="fila">
        <div class="cuerpo"><label for="aj-dieta">🍽️ Dieta por día (€)</label></div>
        <input type="number" id="aj-dieta" data-conservar min="0" step="0.01" value="${esc(valor(dietaDiaria))}" placeholder="Sin límite" class="estrecho" style="width:120px">
      </div>
      <div class="fila">
        <div class="cuerpo"><label for="aj-hotel">🛏️ Hotel por noche (€)</label></div>
        <input type="number" id="aj-hotel" data-conservar min="0" step="0.01" value="${esc(valor(hotelNoche))}" placeholder="Sin límite" class="estrecho" style="width:120px">
      </div>
      <div class="fila"><button class="mini" data-accion="guardarPolitica">Guardar política</button></div>` : `
      <div class="fila"><div class="cuerpo">🍽️ Dieta por día</div><div class="derecha">${esc(texto(dietaDiaria))}</div></div>
      <div class="fila"><div class="cuerpo">🛏️ Hotel por noche</div><div class="derecha">${esc(texto(hotelNoche))}</div></div>`}
    </div>
    <p class="nota">Lo que se pase sale en Gastos como «Fuera de política» (solo es un aviso). La dieta cuenta la comida de cada persona por día. Vacío = sin límite.${manda ? '' : ' La cambia un gestor.'}</p>`;
}

export function pintar() {
  const [color, estado] = textoEstado();
  const accesos = [...nube.datos.accesos].sort((a, b) => (a.creadoEn || 0) - (b.creadoEn || 0));

  const grupo = esGrupo();
  const empresa = esEmpresa();
  // En empresa solo un gestor cambia título/emoji, cierra el espacio y quita accesos.
  const manda = soyGestor();
  const admin = soyAdmin();
  const varios = sesion.espacios.length > 1;

  return `
    ${varios ? `<div class="kicker-espacio">Ajustes</div><h1>${esc(emojiEspacio(nube.espacio))} ${esc(tituloEspacio(nube.espacio))}</h1>` : '<h1>Ajustes</h1>'}

    <h2>Este espacio</h2>
    <div class="lista">
      ${!manda ? `<div class="fila"><div class="icono">${esc(emojiEspacio(nube.espacio))}</div>
        <div class="cuerpo"><div class="titulo">${esc(tituloEspacio(nube.espacio))}</div><div class="sub">El título y el emoji los cambia un gestor.</div></div></div>` : `<div class="fila">
        <div class="en-linea" style="flex:1">
          <input type="text" id="aj-emoji" data-conservar value="${esc(nube.espacio.emoji)}" placeholder="${esc(emojiEspacio({ tipo: nube.espacio.tipo }))}" maxlength="4" aria-label="Emoji del espacio" style="width:64px;text-align:center">
          <input type="text" id="aj-titulo" data-conservar value="${esc(nube.espacio.titulo)}" placeholder="${esc(tituloEspacio({ tipo: nube.espacio.tipo }))}" aria-label="Título del espacio" data-enter="guardarDatosEspacio">
          <button class="mini" data-accion="guardarDatosEspacio">Guardar</button>
        </div>
      </div>`}
      ${empresa ? `<div class="fila">
        <div class="icono">💼</div>
        <div class="cuerpo"><div class="titulo">Viajes de empresa</div>
          <div class="sub">Los gastos se reparten entre varias personas. Los gestores deciden quién viaja y siguen los visados.${manda ? ' Tú eres gestor.' : ''}</div></div>
      </div>` : `<div class="fila">
        <div class="icono">${grupo ? '🍻' : '💑'}</div>
        <div class="cuerpo"><div class="titulo">${grupo ? 'Grupo de amigos' : 'En pareja'}</div>
          <div class="sub">${grupo ? 'Los gastos se reparten entre varias personas.' : 'Los gastos se reparten entre los dos.'}</div></div>
        ${grupo ? '' : '<button class="mini" data-accion="convertirEnGrupo">Convertir en grupo de amigos</button>'}
      </div>`}
      ${empresa && manda ? `<div class="fila pulsable" data-accion="abrir" data-href="#/visados">
        <div class="icono">🛂</div><div class="cuerpo">Visados del equipo</div><div class="derecha">›</div>
      </div>` : ''}
    </div>
    <p class="nota">El título y el emoji los veis todos (también en los iPhones). Vacíos, se usan los de siempre.</p>
    ${empresa ? htmlPolitica(manda) : ''}

    <h2>Sincronización</h2>
    <div class="lista">
      <div class="fila"><span class="punto" style="width:10px;height:10px;border-radius:50%;background:${color}"></span>
        <div class="cuerpo">${esc(estado)}</div></div>
    </div>

    <h2>Fechas especiales</h2>
    <div class="lista">
      <div class="fila pulsable" data-accion="abrir" data-href="#/fechas">
        <div class="icono">💝</div>
        <div class="cuerpo">Aniversarios, cumpleaños…</div>
        <div class="derecha">${nube.datos.fechasEspeciales.length || ''} ›</div>
      </div>
    </div>
    <p class="nota">Os avisa en Próximas cuando falte poco, para planear una escapada.</p>

    <h2>Vuestro coche</h2>
    <div class="lista">
      <div class="fila">
        <div class="cuerpo"><label for="aj-etiqueta">Etiqueta de la DGT</label></div>
        <select id="aj-etiqueta" class="estrecho" data-cambio="guardarEtiqueta" style="width:auto">
          ${ETIQUETAS_DGT.map(([v, t]) => `<option value="${v}" ${etiquetaActual() === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}
        </select>
      </div>
    </div>
    <p class="nota">Para avisaros de las zonas de bajas emisiones (ZBE) cuando vais en vuestro coche. Está en la pegatina del parabrisas o en la web de la DGT con la matrícula. Se guarda solo en este navegador.</p>

    <h2>Este navegador</h2>
    <div class="lista">
      <div class="fila">
        <div class="en-linea" style="flex:1">
          <input type="text" id="aj-nombre" data-conservar value="${esc(sesion.miNombre)}" placeholder="Tu nombre" data-enter="guardarNombre">
          <button class="mini" data-accion="guardarNombre">Guardar</button>
        </div>
      </div>
      <div class="fila"><div class="cuerpo">Tu ID</div><div class="derecha" style="font-family:ui-monospace,monospace;font-size:13px">${esc(sesion.miId.slice(0, 8))}</div></div>
    </div>
    <p class="nota">Si eliges tu nombre al entrar, este navegador usa tu mismo ID que el iPhone: así los gastos y las tareas son los mismos.</p>

    <h2>Código del espacio</h2>
    <div class="lista">
      <div class="fila">
        <div class="cuerpo codigo">${esc(sesion.codigo)}</div>
        <button class="mini" data-accion="copiarCodigo">📋 ${empresa ? 'Compartir código con el equipo' : grupo ? 'Compartir código con el grupo' : 'Copiar'}</button>
      </div>
    </div>
    <p class="nota">No lo publiquéis. Cuando estéis todos dentro, cerrad el espacio aquí debajo y nadie más podrá entrar aunque tenga el código.</p>

    <h2>Miembros</h2>
    <div class="lista">
      ${nube.miembros.length ? nube.miembros.map((m) => `
        <div class="fila"><div class="icono">${m.id === sesion.miId ? '🙋' : '👤'}</div>
          <div class="cuerpo">${esc(m.nombre)}</div>${m.id === sesion.miId ? '<span class="chip">Tú</span>' : ''}</div>`).join('')
        : '<div class="fila vacia">Cargando…</div>'}
    </div>
    ${!hayPareja(sesion.miId) && nube.miembros.length
      ? `<p class="nota">${empresa ? 'Aún no se ha unido nadie más. Compartid el código de arriba con el equipo.' : grupo ? 'Aún no se ha unido nadie más. Compartid el código de arriba con el grupo.' : 'Aún no se ha unido tu pareja. Pásale el código de arriba.'}</p>` : ''}

    <h2>Seguridad</h2>
    ${htmlSolicitudes()}
    <div class="lista">
      <div class="fila">
        <div class="icono">${nube.espacioCerrado ? '🔒' : '🔓'}</div>
        <div class="cuerpo"><label for="aj-cerrado">Cerrar a dispositivos nuevos</label></div>
        <input type="checkbox" id="aj-cerrado" ${nube.espacioCerrado ? 'checked' : ''} data-cambio="cambiarCierre" ${manda ? '' : 'disabled title="Solo un gestor"'}>
      </div>
      ${accesos.map((a) => {
        const gestor = empresa && esGestorUid(a.id);
        const ultimoGestor = gestor && nube.espacio.gestores.length <= 1;
        const esAdmin = a.id === nube.espacio.admin;
        return `
        <div class="fila">
          <div class="icono">${/navegador/i.test(a.nombre || '') ? '💻' : '📱'}</div>
          <div class="cuerpo">
            <div class="titulo">${esc(a.nombre || 'Sin nombre')} ${esAdmin ? '<span class="chip">Admin</span>' : ''} ${gestor ? '<span class="chip">Gestor</span>' : ''}</div>
            <div class="sub">Desde el ${esc(fechaMedia(a.creadoEn))}</div>
          </div>
          ${empresa && manda && !ultimoGestor
            ? `<button class="mini" data-accion="cambiarGestor" data-id="${esc(a.id)}" data-gestor="${gestor ? '0' : '1'}">${gestor ? 'Quitar gestor' : 'Hacer gestor'}</button>` : ''}
          ${admin && !esAdmin ? `<button class="mini" data-accion="pasarAdmin" data-id="${esc(a.id)}">Hacer admin</button>` : ''}
          ${a.id === nube.uid ? '<span class="chip">Este navegador</span>'
            : manda && !esAdmin ? `<button class="mini peligro" data-accion="quitarAcceso" data-id="${esc(a.id)}">Quitar</button>` : ''}
        </div>`;
      }).join('')}
      ${puedoHacermeAdmin() ? `<div class="fila">
        <div class="icono">🛡️</div>
        <div class="cuerpo"><div class="titulo">Este espacio no tiene admin</div>
          <div class="sub">El admin es el único que puede borrar el espacio entero.</div></div>
        <button class="mini" data-accion="hacermeAdmin">Hacerme admin del espacio</button>
      </div>` : ''}
    </div>
    ${empresa ? `<p class="nota">${manda
      ? 'Los gestores cierran el espacio, aceptan peticiones, quitan accesos, deciden quién viaja y pueden borrar viajes. Siempre queda al menos un gestor.'
      : 'Cerrar el espacio, aceptar peticiones y quitar accesos lo hace un gestor.'}</p>` : ''}
    <p class="nota">${nube.espacioCerrado
      ? '🔒 Cerrado: aunque alguien tenga el código, no podrá entrar. Un dispositivo nuevo puede pedir permiso: aquí y en Próximas sale su petición, con un número para comprobar que es vuestro.'
      : empresa
        ? '🔓 Abierto: cualquiera con el código puede unirse. Un espacio de empresa no se cierra solo: un gestor debe cerrarlo cuando esté todo el equipo dentro.'
      : grupo
        ? '🔓 Abierto: cualquiera con el código puede unirse. Un grupo no se cierra solo: cerradlo cuando estéis todos dentro.'
      : nube.cierreAutomatico
        ? '🔓 Abierto: cualquiera con el código puede unirse. Ya se cerró solo una vez; ahora lo habéis abierto vosotros y no se volverá a cerrar solo.'
        : '🔓 Abierto: cualquiera con el código puede unirse. Se cerrará solo en cuanto estéis los dos dentro.'}</p>

    <h2>Divisas</h2>
    <div class="lista">
      <div class="fila">
        <div class="cuerpo">
          <div class="titulo">Tasas de cambio</div>
          <div class="sub">${divisas.fecha ? `Actualizadas el ${esc(fechaLarga(divisas.fecha))} a las ${esc(hora(divisas.fecha))}` : 'Sin descargar todavía'}</div>
          ${divisas.error ? `<div class="sub" style="color:var(--naranja)">${esc(divisas.error)}</div>` : ''}
        </div>
        <button class="mini" data-accion="actualizarTasas" ${divisas.cargando ? 'disabled' : ''}>${divisas.cargando ? 'Actualizando…' : '🔄 Actualizar'}</button>
      </div>
    </div>
    <p class="nota">Las tasas son orientativas y se pueden corregir a mano en cada gasto.</p>

    ${admin && navigator.onLine ? `
    <h2>Admin del espacio</h2>
    <div class="lista">
      <div class="fila"><button class="peligro" data-accion="borrarEspacioEntero" ${nube.borrandoEspacio ? 'disabled' : ''}>${nube.borrandoEspacio ? 'Borrando el espacio…' : '🗑️ Borrar el espacio entero'}</button></div>
    </div>
    <p class="nota">Eres el admin. Borra de la nube todos los viajes, gastos, fotos, billetes y demás, y saca a todos: no se puede deshacer.</p>` : ''}

    <h2>Salir</h2>
    <div class="lista">
      <div class="fila"><button class="peligro" data-accion="salirEspacio">Salir de este espacio en este navegador</button></div>
    </div>
    <p class="nota">No borra ningún viaje: siguen en la nube y en los iPhones. Podrás volver a entrar con el código.${varios ? ' Se abrirá el siguiente espacio de la lista.' : ''}</p>`;
}

/** Quita el espacio abierto de este navegador y abre el siguiente (o la bienvenida). */
export function quitarEspacioDeAqui() {
  desconectar();
  sesion.salir();
  location.hash = '#/';
  // Si queda otro espacio, se abre ese; si no, la bienvenida.
  window.dispatchEvent(new Event(sesion.estaConfigurada ? 'escapadas:conectar' : 'escapadas:repintar'));
}

export const acciones = {
  guardarNombre() {
    const nombre = recortado(document.getElementById('aj-nombre')?.value);
    if (!nombre) return;
    sesion.cambiarNombre(nombre);
    registrarMiembro(sesion.miId, sesion.miNombre);
    aviso('Nombre guardado');
  },
  async copiarCodigo() {
    try {
      await navigator.clipboard.writeText(sesion.codigo);
      aviso('Código copiado');
    } catch {
      aviso('No se pudo copiar: selecciónalo y cópialo a mano');
    }
  },
  cambiarCierre(el) {
    if (!soyGestor()) {
      el.checked = nube.espacioCerrado;
      return;
    }
    cambiarCierre(el.checked);
  },
  cambiarGestor(el) {
    const a = nube.datos.accesos.find((x) => x.id === el.dataset.id);
    if (!a) return;
    const hacer = el.dataset.gestor === '1';
    const yo = a.id === nube.uid;
    const pregunta = hacer
      ? `¿Hacer gestor a «${a.nombre || 'este dispositivo'}»?\n\nPodrá cerrar el espacio, aceptar peticiones, quitar accesos, decidir quién viaja y borrar viajes.`
      : `¿Quitar de gestor a «${a.nombre || 'este dispositivo'}»?${yo ? '\n\nEres tú: dejarás de poder hacer cosas de gestor desde este navegador.' : ''}`;
    if (!confirmar(pregunta)) return;
    if (!cambiarGestor(a.id, hacer)) aviso('Siempre tiene que quedar al menos un gestor');
  },
  guardarEtiqueta(el) {
    try { localStorage.setItem(CLAVE_ETIQUETA, el.value); } catch { /* lleno */ }
    aviso('Etiqueta guardada');
  },
  quitarAcceso(el) {
    const a = nube.datos.accesos.find((x) => x.id === el.dataset.id);
    if (!a || !soyGestor()) return;
    if (confirmar(`¿Quitar el acceso a «${a.nombre || 'este dispositivo'}»?\n\nDejará de ver y editar vuestros viajes. Si el espacio está abierto, podrá volver a entrar con el código.`)) {
      revocarAcceso(a);
    }
  },
  actualizarTasas() {
    actualizarDivisas(true);
    window.dispatchEvent(new Event('escapadas:repintar'));
  },
  salirEspacio() {
    // El admin con más accesos: que antes pase el admin, o nadie podrá borrar el espacio.
    const notaAdmin = soyAdmin() && nube.datos.accesos.some((a) => a.id !== nube.uid)
      ? '\n\nEres el admin: antes pásaselo a otro iPhone en Seguridad o nadie podrá borrar el espacio.' : '';
    if (!confirmar(`¿Salir de este espacio en este navegador?${notaAdmin}\n\nApunta el código ${sesion.codigo} antes de salir para poder volver a entrar.`)) return;
    quitarEspacioDeAqui();
  },
  pasarAdmin(el) {
    const a = nube.datos.accesos.find((x) => x.id === el.dataset.id);
    if (!a || !soyAdmin()) return;
    if (!confirmar(`¿Hacer admin a «${a.nombre || 'este dispositivo'}»?\n\nSerá el único que pueda borrar el espacio entero. Tú dejarás de poder hacerlo.`)) return;
    pasarAdmin(a.id);
  },
  hacermeAdmin() {
    if (!confirmar('¿Hacerte admin del espacio?\n\nSerás el único que pueda borrar el espacio entero.')) return;
    hacermeAdmin();
  },
  async borrarEspacioEntero() {
    if (!soyAdmin() || nube.borrandoEspacio) return;
    if (!navigator.onLine) return aviso('Hace falta conexión para borrar el espacio');
    const titulo = tituloEspacio(nube.espacio);
    if (!confirmar(`¿Borrar el espacio «${titulo}» entero?\n\nSe borran de la nube todos los viajes, gastos, fotos, billetes y demás, y se saca a todos. No se puede deshacer.`)) return;
    if (!confirmar(`¿Seguro? Es la última confirmación.\n\n«${titulo}» desaparecerá para todos los que lo usan.`)) return;
    if (await borrarEspacioEntero()) {
      quitarEspacioDeAqui();
      aviso('Espacio borrado');
    }
  },
  guardarPolitica() {
    if (!esEmpresa() || !soyGestor()) return;
    const leer = (id) => {
      const n = Number(String(document.getElementById(id)?.value || '').replace(',', '.'));
      return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
    };
    guardarDatosEspacio({ dietaDiaria: leer('aj-dieta'), hotelNoche: leer('aj-hotel') });
    aviso('Política guardada');
  },
  guardarDatosEspacio() {
    if (!soyGestor()) return;
    const titulo = recortado(document.getElementById('aj-titulo')?.value) || '';
    const emoji = recortado(document.getElementById('aj-emoji')?.value) || '';
    guardarDatosEspacio({ titulo, emoji });
    aviso('Espacio guardado');
  },
  convertirEnGrupo() {
    if (esGrupo() || esEmpresa()) return;
    if (!confirmar('¿Convertir este espacio en un grupo de amigos?\n\nLos gastos se repartirán entre varias personas y se calculará quién paga a quién. No se puede volver a «En pareja».')) return;
    guardarDatosEspacio({ tipo: 'grupo' });
    aviso('Ahora es un grupo de amigos');
  }
};
