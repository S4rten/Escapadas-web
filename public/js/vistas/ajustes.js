// ============================================================================
// AJUSTES: sincronización, tu nombre, código del espacio, miembros, seguridad
// (cerrar el espacio, peticiones y accesos), divisas y salir (como VistaAjustes.swift).
// ============================================================================

import {
  nube, registrarMiembro, cambiarCierre, revocarAcceso, desconectar, hayPareja, esGrupo, guardarDatosEspacio
} from '../nube.js';
import { sesion, tituloEspacio, emojiEspacio } from '../sesion.js';
import { esc, recortado, fechaMedia, fechaLarga, hora } from '../util.js';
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

export function pintar() {
  const [color, estado] = textoEstado();
  const accesos = [...nube.datos.accesos].sort((a, b) => (a.creadoEn || 0) - (b.creadoEn || 0));

  const grupo = esGrupo();
  const varios = sesion.espacios.length > 1;

  return `
    ${varios ? `<div class="kicker-espacio">Ajustes</div><h1>${esc(emojiEspacio(nube.espacio))} ${esc(tituloEspacio(nube.espacio))}</h1>` : '<h1>Ajustes</h1>'}

    <h2>Este espacio</h2>
    <div class="lista">
      <div class="fila">
        <div class="en-linea" style="flex:1">
          <input type="text" id="aj-emoji" data-conservar value="${esc(nube.espacio.emoji)}" placeholder="${esc(emojiEspacio({ tipo: nube.espacio.tipo }))}" maxlength="4" aria-label="Emoji del espacio" style="width:64px;text-align:center">
          <input type="text" id="aj-titulo" data-conservar value="${esc(nube.espacio.titulo)}" placeholder="${esc(tituloEspacio({ tipo: nube.espacio.tipo }))}" aria-label="Título del espacio" data-enter="guardarDatosEspacio">
          <button class="mini" data-accion="guardarDatosEspacio">Guardar</button>
        </div>
      </div>
      <div class="fila">
        <div class="icono">${grupo ? '🍻' : '💑'}</div>
        <div class="cuerpo"><div class="titulo">${grupo ? 'Grupo de amigos' : 'En pareja'}</div>
          <div class="sub">${grupo ? 'Los gastos se reparten entre varias personas.' : 'Los gastos se reparten entre los dos.'}</div></div>
        ${grupo ? '' : '<button class="mini" data-accion="convertirEnGrupo">Convertir en grupo de amigos</button>'}
      </div>
    </div>
    <p class="nota">El título y el emoji los veis todos (también en los iPhones). Vacíos, se usan los de siempre.</p>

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
        <button class="mini" data-accion="copiarCodigo">📋 ${grupo ? 'Compartir código con el grupo' : 'Copiar'}</button>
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
      ? `<p class="nota">${grupo ? 'Aún no se ha unido nadie más. Compartid el código de arriba con el grupo.' : 'Aún no se ha unido tu pareja. Pásale el código de arriba.'}</p>` : ''}

    <h2>Seguridad</h2>
    ${htmlSolicitudes()}
    <div class="lista">
      <div class="fila">
        <div class="icono">${nube.espacioCerrado ? '🔒' : '🔓'}</div>
        <div class="cuerpo"><label for="aj-cerrado">Cerrar a dispositivos nuevos</label></div>
        <input type="checkbox" id="aj-cerrado" ${nube.espacioCerrado ? 'checked' : ''} data-cambio="cambiarCierre">
      </div>
      ${accesos.map((a) => `
        <div class="fila">
          <div class="icono">${/navegador/i.test(a.nombre || '') ? '💻' : '📱'}</div>
          <div class="cuerpo">
            <div class="titulo">${esc(a.nombre || 'Sin nombre')}</div>
            <div class="sub">Desde el ${esc(fechaMedia(a.creadoEn))}</div>
          </div>
          ${a.id === nube.uid ? '<span class="chip">Este navegador</span>'
            : `<button class="mini peligro" data-accion="quitarAcceso" data-id="${esc(a.id)}">Quitar</button>`}
        </div>`).join('')}
    </div>
    <p class="nota">${nube.espacioCerrado
      ? '🔒 Cerrado: aunque alguien tenga el código, no podrá entrar. Un dispositivo nuevo puede pedir permiso: aquí y en Próximas sale su petición, con un número para comprobar que es vuestro.'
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

    <h2>Salir</h2>
    <div class="lista">
      <div class="fila"><button class="peligro" data-accion="salirEspacio">Salir de este espacio en este navegador</button></div>
    </div>
    <p class="nota">No borra ningún viaje: siguen en la nube y en los iPhones. Podrás volver a entrar con el código.${varios ? ' Se abrirá el siguiente espacio de la lista.' : ''}</p>`;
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
    cambiarCierre(el.checked);
  },
  guardarEtiqueta(el) {
    try { localStorage.setItem(CLAVE_ETIQUETA, el.value); } catch { /* lleno */ }
    aviso('Etiqueta guardada');
  },
  quitarAcceso(el) {
    const a = nube.datos.accesos.find((x) => x.id === el.dataset.id);
    if (!a) return;
    if (confirmar(`¿Quitar el acceso a «${a.nombre || 'este dispositivo'}»?\n\nDejará de ver y editar vuestros viajes. Si el espacio está abierto, podrá volver a entrar con el código.`)) {
      revocarAcceso(a);
    }
  },
  actualizarTasas() {
    actualizarDivisas(true);
    window.dispatchEvent(new Event('escapadas:repintar'));
  },
  salirEspacio() {
    if (!confirmar(`¿Salir de este espacio en este navegador?\n\nApunta el código ${sesion.codigo} antes de salir para poder volver a entrar.`)) return;
    desconectar();
    sesion.salir();
    location.hash = '#/';
    // Si queda otro espacio, se abre ese; si no, la bienvenida.
    window.dispatchEvent(new Event(sesion.estaConfigurada ? 'escapadas:conectar' : 'escapadas:repintar'));
  },
  guardarDatosEspacio() {
    const titulo = recortado(document.getElementById('aj-titulo')?.value) || '';
    const emoji = recortado(document.getElementById('aj-emoji')?.value) || '';
    guardarDatosEspacio({ titulo, emoji });
    aviso('Espacio guardado');
  },
  convertirEnGrupo() {
    if (esGrupo()) return;
    if (!confirmar('¿Convertir este espacio en un grupo de amigos?\n\nLos gastos se repartirán entre varias personas y se calculará quién paga a quién. No se puede volver a «En pareja».')) return;
    guardarDatosEspacio({ tipo: 'grupo' });
    aviso('Ahora es un grupo de amigos');
  }
};
