# Nuestras Escapadas · versión web

La misma app del iPhone, para abrirla en Chrome (o en cualquier navegador).
Usa **la misma nube** (Firestore) y el **mismo código del espacio**: lo que añadáis en
la web sale en los iPhones y al revés.

No necesita compilarse: son archivos HTML, CSS y JavaScript dentro de `public/`.

## Rediseño para ordenador (estilo revista de viajes)

La web ya no parece una app de móvil estirada: está pensada para pantallas grandes
(y en el móvil se recoloca en una columna).

- **Portadas con la foto del destino** a toda la anchura (inicio y cada escapada), tarjetas con foto para las próximas escapadas y los recuerdos, y titulares con letra de revista. Las fotos son las de Wikidata/Wikipedia (Wikimedia Commons, con su crédito); solo se envía el nombre del destino. Las sorpresas nunca llevan foto.
- **El plan como horario**: los días en columnas, uno al lado de otro, y las horas hacia abajo.
  - **Arrastrad los planes con el ratón** a otro día o a otra hora (se redondea al cuarto de hora). Soltarlos en «Sin hora» les quita la hora.
  - **Arrastrad las ideas** (botón «💡 Ideas») al día y la hora que queráis.
  - **Doble clic** en una hora libre (o ＋ en el día) para añadir un plan.
  - Después de mover algo sale **«Deshacer»** unos segundos.
  - Los vuelos, trenes, hoteles, entradas y el coche salen en su hora, rayados: se tocan para editarlos.
  - Con el botón «☰ Lista» se vuelve a la lista de siempre.
- **Línea de tiempo** de cada escapada: vuelos, trenes, alojamiento, coche, entradas y planes en barras sobre los días, con la raya roja de «ahora».
- **Mapa grande del viaje**: los planes de cada día en su color, con filtro por día y la ruta en Google Maps.
- **Calendario** (arriba): el mes con todas las escapadas en barras de colores y las fechas especiales. **Arrastrad sobre los días** para crear una escapada con esas fechas.
- Arreglado: al escribir solo el destino («Toledo», «Mérida», «Asturias»…), ahora se prefiere el de España, como en el iPhone (antes podía salir Toledo de Ohio).

Todo lo que movéis o creáis se guarda en la nube y sale igual en los iPhones.

## Lo nuevo del iPhone, también en la web

- **Presupuesto por categorías** (pestaña Gastos › «Por categorías»): repartid el presupuesto entre comida, transporte, alojamiento, entradas y otros. Cada categoría tiene su barra: verde, ámbar desde el 80 % y roja si os pasáis. Sin reparto, una barra azul muestra qué parte del gasto se va en cada una. Se puede cambiar hasta el día antes de salir, como el presupuesto. Es el mismo dato que en el iPhone.
- **📰 La revista del viaje** (botón en la portada de cada escapada): una portada de revista con la foto del destino, los días, planes, retos y lo gastado, vuestro momento favorito y hasta tres fotos de retos. Se crea en el navegador (1080 × 1620) y se descarga como imagen o se guarda en PDF («Guardar como PDF» en la ventana de imprimir). No se sube a ningún sitio.
- **Transición zoom**: al abrir una escapada desde su tarjeta o su portada, la tarjeta crece hasta ser la portada de la ficha; al volver, se encoge. En navegadores sin «View Transitions» (o con menos movimiento activado), se cambia de pantalla sin animación.
- **Fotos de retos liberadas desde el iPhone** (Ajustes › Diagnóstico › Liberar espacio): el reto sigue como conseguido y pone «La foto ya no está en la nube».

### Varios espacios y grupos de amigos (como en el iPhone)

- **Varios espacios en el mismo navegador** (pareja, amigos…).
  - La lista está en `escapadas_espacios_v1`: `[{codigo, miId, miNombre, titulo, emoji, tipo}]`. El código abierto sigue en `escapadas_codigo_v2`, así que el espacio que ya había es el primero de la lista.
  - `miId` y `miNombre` van por espacio: «Soy X» solo cambia el ID de ESE espacio. Los espacios nuevos usan el ID base del navegador (`escapadas_mi_id_v2`).
  - Arriba, junto a la marca, el selector «emoji título ▾»: la lista de espacios, con ✓ en el abierto, y «＋ Añadir otro espacio» (`#/espacio-nuevo`), que crea o se une sin salir del actual.
  - Al cambiar de espacio se desconecta todo, se vacían los datos, se conecta el nuevo y se vuelve a Próximas.
  - «Salir de este espacio» lo quita de la lista y abre el siguiente; si no queda ninguno, sale la bienvenida.
  - Los sellos ya vistos y el aviso del anuario se guardan por espacio (`clave__CODIGO`). El primer espacio sigue leyendo las claves de antes.
  - Las reglas de Firestore no cambian: el mismo usuario anónimo se apunta en `accesos` de cada espacio.
- **Datos del espacio** (`parejas/{codigo}`): `tipo` («pareja» o «grupo»; sin campo, pareja), `titulo` y `emoji`.
  - Vacíos, se usan «Nuestras escapadas» 💑 o «Escapadas con amigos» 🍻.
  - Al crear un espacio se elige «En pareja» o «Grupo de amigos».
  - En Ajustes › Este espacio se cambian el título y el emoji, y se puede «Convertir en grupo de amigos» (solo de pareja a grupo, con confirmación).
  - Con más de un espacio, Próximas y Ajustes llevan el título del espacio.
- **Grupo de amigos** (solo con `tipo: "grupo"`; los de pareja no cambian):
  - Cada gasto puede llevar `repartoEntre` (IDs) y se reparte a partes iguales entre ellos. Sin lista, según `porcentajePagador`:
    - 100 → solo quien pagó;
    - 0 → todos menos quien pagó;
    - cualquier otro → todos.
  - Las cuentas están en `modelos.js` (`participantes`, `cuentasGrupo` y `pagosParaQuedarEnPaz`):
    - saldo = pagado − lo que le toca + pagos hechos − recibidos;
    - para quedar en paz se trabaja en céntimos, de mayor a menor, y el primer deudor paga al primer acreedor.
  - Pestaña Gastos:
    - el total y «Entre N personas»;
    - una caja por persona con «Le deben / Debe / En paz»;
    - «Para quedar en paz», con los pagos propuestos y un botón «Pagado» que apunta el pago;
    - en cada gasto, «Entre Ana y Luis» o «Solo de Ana».
    - No hay «Saldar cuentas» de pareja.
  - Formulario de gasto: «¿Quién pagó?» y «Entre quiénes» (casillas, «Todos» y «Solo yo», y «A cada uno le tocan X €»). Guarda `repartoEntre` ordenada y `porcentajePagador: 50`.
  - Reservas: solo «¿Quién pagó?» (se reparte entre todos; entre quiénes, en Gastos). La fila dice «· entre todos» o «· entre N».
  - En la lista, «Todos» en vez de «Los dos».
  - Un grupo no se cierra solo (el cierre automático es solo de pareja).
  - El botón del código es «Compartir código con el grupo».

### Espacios de empresa (como en el iPhone)

- **`tipo: "empresa"`** en `parejas/{codigo}`: «Viajes de empresa» 💼. Los gastos se reparten como en un grupo (`repartoEntreVarios()` en nube.js).
- **Gestores**: `gestores` es una lista de uid anónimos (los de `accesos/{uid}`). Quien crea la empresa desde la web se pone de primer gestor en el mismo `setDoc` que el tipo. `soyGestor()` es siempre true fuera de empresa.
  - Solo un gestor: cambia título y emoji, cierra el espacio, acepta o rechaza peticiones, quita accesos, decide quién viaja y borra viajes.
  - Ajustes › Seguridad: chip «Gestor» y «Hacer gestor / Quitar gestor» (`arrayUnion` / `arrayRemove`); nunca se queda sin gestores.
  - Un gestor del iPhone NO es gestor en la web hasta que su navegador (otro uid) está en `gestores`: se le hace desde Ajustes.
  - Una empresa no se cierra sola.
- **Quién viaja**: `Escapada.viajeros` (miIds; vacío = todo el equipo). En el formulario («Nuevo viaje» / «Editar viaje»), «Todo el equipo» y una casilla por persona, solo para gestores. Un viaje creado por quien no es gestor va con `viajeros: []`.
- **Visados** (colección `visados`, id `<escapadaId>_<personaId>`): EXACTAMENTE `id, escapadaId, personaId, estado, actualizadoEn, actualizadoPorId`, escritos enteros (sin merge). Nunca datos personales ni del pasaporte.
  - Estados y semáforo en `modelos.js` (`ESTADOS_VISADO`); desconocido o sin doc = «Sin revisar». El viaje va como su viajero más retrasado.
  - Herramienta del viaje `#/e/{id}/visados` (en lugar de «¿Y ahora qué?»): cada viajero con su estado; el gestor cambia el de cualquiera, cada viajero solo el suyo. Enlace a los requisitos de exteriores.gob.es del país.
  - Aviso rojo en la ficha si quedan visados sin resolver y faltan ≤ 30 días (gestor: todos; viajero: el suyo).
  - Panel «Visados del equipo» (`#/visados`) y su tarjeta en Próximas (en lugar de la hucha), solo para gestores.
- **Gastos de empresa** (`js/vistas/gastosEmpresa.js`; cálculos en `modelos.js`):
  - Campos nuevos de `gastos`: `pagoEmpresa`, `centroCoste`, `aprobacion` ("" pendiente / "aprobado" / "rechazado"). No se reparten: `repartoEntre: []`, sin «Saldar cuentas».
  - Solo un gestor aprueba o rechaza (desde la fila o el formulario). Si quien no es gestor cambia importe, quién lo adelantó o la tarjeta (o las personas desde Reservas), se pone `aprobacion: ""` en la misma escritura. Quien no es gestor no puede borrar un gasto aprobado.
  - Liquidación por viajero (`liquidacionEmpresa`): adelantado (sin tarjeta de empresa y no rechazado) − anticipos − reembolsos + devoluciones.
  - `anticipos` (id, escapadaId, personaId, tipo, importe, fecha, nota, creadoPorId): solo los gestores los escriben; se borran con el viaje.
  - Política en `parejas/{codigo}`: `dietaDiaria` y `hotelNoche` (0 = sin límite), en Ajustes y solo para gestores. «Fuera de política» solo avisa (`fueraDePolitica`).
  - Justificantes: billetes con `reservaId` = id del gasto (botón 📎 en cada gasto). Al borrar el gasto se borran también (billetes + billetesDatos).
  - «Exportar gastos a CSV» (`csvGastos`): «;», decimales con coma, fechas yyyy-MM-dd, BOM y \r\n.
- **Agenda**: en empresa, un plan puede ser reunión (`esReunion`, `contacto`, `notas`): 💼 y «Reunión · 👤 contacto · 📝 notas» en el Plan y el horario.
- **Nombres**: en empresa, las pestañas «Plan» y «Lista» se leen «Agenda» y «Checklist» (las rutas no cambian). En la lista: «Checklist del viaje», «Todo el equipo» y «¿Qué hay que preparar? (documentos, cargador, muestras…)».
- **Itinerario del viajero (PDF)** (`js/vistas/itinerario.js`, herramienta `#/e/{id}/itinerario`, en lugar de la revista): elegís el viajero (por defecto, tú si viajas) y sale el texto del iPhone: fechas, vuelos (hora local de cada aeropuerto), trenes, dónde dormís, emergencias, la agenda de cada día con las reuniones (📍 👤 📝), su visado, quién más viaja y los gestores. «Crear PDF» abre la ventana de imprimir con un documento A4 aparte (título en negrita de 18 pt y el resto a 11 pt; «Guardar como PDF»). También «Enviar como texto» (la hoja de compartir del navegador o, si no hay, se copia) y «Copiar».
- **Sin lo lúdico**: Deseos, huchas, sellos y pasaporte, anuario y su aviso, pestañas Retos y Recuerdo, Regalos, revista, sorpresa en los planes de un día y en los viajes. Las rutas `#/deseos`, `#/huchas`, `#/pasaporte` y `#/anuario` llevan a Próximas.

### Sellos, pasaporte y anuario (como en el iPhone)

- **La revista ahora es 9:16** (1080 × 1920, para historias) y, si el viaje ya está vivido, lleva su **sello** al lado de la frase.
- **Sellos** (`js/sellos.js`): los mismos que en el iPhone y con la misma «semilla», así que cada viaje tiene el mismo sello en los dos sitios. 73 ciudades del catálogo (26 con su monumento); el resto del mundo da el sello del país.
- **🛂 Pasaporte de sellos** (`#/pasaporte`, desde la tira de sellos en Recuerdos): todos los sellos, con «×2» si repetisteis destino. Pulsar un sello abre su escapada; con ↻ o el botón derecho se vuelve a sellar. «Ver los N que os faltan» enseña en gris las ciudades del catálogo que quedan.
- **¡Sello conseguido!**: la primera vez que abrís la web después de terminar una escapada (hasta 45 días después), cae su sello con una onda de tinta. Se apunta en cada navegador. Si tenéis «menos movimiento» activado, aparece sin animación.
- **📖 Vuestro año en escapadas** (`#/anuario`, botón en Recuerdos): portada 1080 × 1920 con escapadas, días fuera, países, retos, hasta seis sellos, la mejor valorada, el mes más viajero y lo gastado. Se elige el año y se descarga, se guarda en PDF o se comparte.
- Nunca cuentan las sorpresas que aún están ocultas para quien mira.

### Planes de un día (como en el iPhone)

- **Teatro, cine, una cena…**: planes sueltos, sin escapada. Llevan qué es (con su emoji), el día, la hora si la hay, el sitio y unas notas. No tienen retos, listas, sellos ni revista.
- El **＋ Añadir** de Próximas pregunta qué queréis crear: «Nueva escapada» o «Nuevo plan de un día».
- En Próximas, los planes van **mezclados con las escapadas por fecha** (como en el iPhone):
  - usan la misma plantilla que las escapadas: lo primero de la línea (escapada o plan) ocupa la portada grande con la cuenta atrás;
  - cada plan lleva una foto según su emoji: alta cocina o restaurantes de lujo para 🍽️, teatros para 🎭, salas de cine para 🎬, estadios para ⚽, etc. Son 42 fotos elegidas a mano en Wikimedia Commons, con licencia libre y su crédito (`FOTOS_PLAN` en `planes.js`). Cada plan coge siempre la misma, y si una foto no carga queda un degradado de color;
  - en la portada de un plan pone «Próximo plan», y una cuenta atrás de días, horas y minutos hasta la hora del plan (sin hora, hasta el principio del día); cuando llega, pone «¡Es hoy!»;
  - el resto va en «En el horizonte · Lo próximo», con la misma tarjeta para escapadas y planes («Faltan N días»);
  - el mismo día, primero el plan y después la escapada;
  - si solo hay planes, no sale el aviso de «sin escapadas»;
  - los pasados van plegados al final, en «Planes pasados (N)».
- En el «Este mes» del calendario también van mezclados por fecha.
- Al pulsar un plan se abre para verlo, cambiarlo o borrarlo (borrar pide confirmación).
- **📅 Añadir al calendario** guarda el plan y descarga un archivo `.ics`:
  - con hora, es un evento de 2 h con aviso 1 h antes;
  - sin hora, es un evento de todo el día.
  - el evento lleva siempre el mismo UID, y además SEQUENCE y LAST-MODIFIED: si se vuelve a descargar un plan cambiado, Google Calendar y el calendario de Apple lo actualizan en vez de duplicarlo;
  - si este navegador ya lo descargó, el botón dice «Actualizar en el calendario»;
  - al borrar un plan que se descargó, se recuerda que hay que borrarlo también del calendario (la web no puede).
- **El tiempo**: la portada de un plan con sitio, de hoy a 7 días vista, enseña la previsión (Open-Meteo). El sitio se busca una vez en OpenStreetMap y se guarda en el navegador.
- **Sitio exacto del iPhone**: si el plan se creó o se editó en el iPhone eligiendo el sitio en la lista de Apple Maps, `planes/{id}` lleva `latitud`, `longitud`, `direccion` y `lugarSituado`. La web los usa así (`sitioElegido(p)` en `planes.js`):
  - solo valen si las coordenadas son números y `lugarSituado` es igual al `lugar` actual (sin contar espacios). Si alguien cambia el texto del sitio, dejan de valer solos, sin borrar nada;
  - el tiempo usa esas coordenadas directamente, sin buscar el sitio por el nombre;
  - «🗺️ Ver en el mapa» y el `LOCATION` del `.ics` llevan «sitio, dirección», igual que el calendario del iPhone;
  - la web no tiene buscador de sitios: los planes creados aquí no llevan esos campos, y al editar se conservan (se guarda con merge).
- **Planes sorpresa** (como en el iPhone): campos `esSorpresa`, `pistaSorpresa` y `horasRevelarAntes` (1, 2, 3, 6, 12, 24 o 48; por defecto 3), más `creadoPorId`.
  - Se desvela en `(con hora: la hora; sin hora: el principio del día) − horasRevelarAntes`.
  - Hasta entonces, quien NO lo creó ve una copia tapada: «🎁 Plan sorpresa», sin sitio, sin coordenadas, sin foto y sin notas (solo «💡 Pista: …»), con el día, la hora y «Se desvela el sáb 14 dic a las 17:30». En la portada pone «Próximo plan · sorpresa».
  - Todo pasa por `vistaPlan()` (`planes.js`): Próximas, el calendario, el anuario y los planes pasados.
  - Al tocar una tapada sale un aviso con la pista y NO el formulario, porque guardar la copia machacaría el plan. La copia (`tapado`) nunca se guarda.
  - Se destapa sola: un temporizador hasta la próxima, y al volver a la pestaña.
  - En el formulario hay «🎁 Es una sorpresa», «Se desvela» y «Pista (opcional)». Si el plan no tenía `creadoPorId`, se pone el vuestro.
  - La novedad dice solo «apuntó un plan sorpresa (día)».
- **Deshacer al borrar**: en planes, gastos, pagos, ideas, la lista, regalos, deseos, opciones, movimientos de la hucha, fechas especiales y planes de la escapada, después de confirmar sale abajo «… borrado · Deshacer» durante 6 s. Deshacer vuelve a crear el documento con el mismo id y los mismos datos (`borrarConDeshacer` en `ui.js`).
- Los datos están en la colección `planes`, la misma que usa el iPhone.

### Anuario: aviso de fin de año y planes de un día

- Del 31 de diciembre al 15 de enero sale arriba en Próximas «📖 Ya está vuestro AAAA en escapadas», con un enlace al anuario. En el iPhone es una notificación. Se cierra con ✕.
- El anuario añade, debajo de las cifras, «y N planes de un día 🎭» con los planes ya pasados de ese año.
- Lectores de pantalla: el pasaporte, los sellos, el anuario, la cuenta atrás y los planes tienen las mismas frases que lee VoiceOver en el iPhone.
- **Anuario en pantalla grande** (`anuarioAncho.js`). Es la misma doble página apaisada que la revista y comparte con ella el selector «🖥️ Pantalla grande / 📱 Historia (9:16)».
  - A la izquierda, un mosaico con las fotos de los destinos y «Vuestro AAAA en escapadas».
  - A la derecha:
    - una cenefa que mezcla las de las ciudades visitadas;
    - las cifras del año, con los sellos estampados al lado;
    - el año mes a mes, con las escapadas en barras y los planes con su emoji;
    - los planes de un día por tipo y el reto completado destacado;
    - la mejor escapada, el mes más viajero y lo gastado.
- **Al abrir el anuario**, la cifras cuentan hacia arriba, los sellos caen uno a uno y la doble página se abre desde el lomo. Solo pasa la primera vez que se ve cada anuario, y no pasa si el sistema tiene activado «reducir movimiento».
- **▶️ Ver vuestro año** (`paseAno.js`) es un pase de páginas a pantalla completa, al estilo de un resumen anual.
  - Páginas: portada, veces que os escapasteis, días fuera y países, mes más viajero, la mejor, planes de un día, retos completados, sellos que caen y «¡Por un AAAA lleno de escapadas!» con el botón de descarga.
  - Pasa solo cada 6 s. Se para con ❚❚ o con la barra espaciadora.
  - Se maneja con las flechas o tocando a los lados, y se cierra con Escape.
- **En el calendario** de la web también salen:
  - como barra de un día con su emoji y su hora; los pasados, atenuados;
  - en la lista de «Este mes».
  
  Al pulsarlos se abren. En el lateral está el botón «＋ Nuevo plan de un día».

### La revista en pantalla grande (solo web)

- **🖥️ Pantalla grande**: una doble página apaisada (1920 × 1200).
  - A la izquierda, la foto con el título y las fotos de los retos colgadas como polaroids.
  - A la derecha, una cenefa típica del sitio (azulejos de Lisboa y Madrid, trencadís de Barcelona, grecas de Atenas, seigaiha de Japón…), la frase del lugar («Saudade», «De Madrid al cielo»…), los números, vuestro momento favorito y «Lo que no podía faltar» (bocata de calamares, pastel de nata…).
  - Si sobra sitio, una postal «Recuerdo de…».
- **📱 Historia (9:16)**: la portada de siempre, como la del iPhone.
- Cada navegador recuerda el formato elegido. Si no se ha elegido ninguno, sale apaisada en pantallas grandes y 9:16 en el móvil.
- **El sello va estampado encima del texto**, en tinta, como en un pasaporte, y no ocupa sitio propio.
- Lo típico está en `js/tipicos.js`: las 73 ciudades del catálogo de sellos y unos 40 países. Si el destino no está en la lista, se usa lo del país; y si tampoco está, «Lo mejor del viaje» con vuestros planes.
- La app del iPhone no cambia.

### Rendimiento (como en el iPhone)

- **Listas de cada escapada** (`vuelosDe`, `gastosDe`, `retosDe`, `billetesDe`, `aportacionesDe`…, en `nube.js`): se agrupan y ordenan una sola vez por cada cambio de esa colección, no en cada repintado.
  - La caché se rehace cuando llega la colección de la nube, cuando se cambia en el modo de prueba y al desconectar.
  - Cada llamada devuelve una copia de la lista, porque hay vistas que la reordenan.
  - El orden es exactamente el de antes.
- **Fotos de los retos en memoria**: como mucho unos 40 MB. Se sueltan primero las que hace más tiempo que no se ven (nunca la recién puesta) y se vuelven a descargar si hacen falta.
  - Si la descarga falla, por ejemplo sin conexión, no se marca como «sin foto»: se vuelve a probar a los 30 s.
  - Solo queda como «sin foto» si la nube dice que no existe.
- **El tiempo se guarda en el navegador** (`escapadas_tiempo_v1`): solo lo bajado hace menos de 17 días, y como mucho 30 sitios.
  - Al recargar, o sin red, se sigue viendo la última previsión.
  - Se vuelve a pedir pasadas 3 horas.

## Qué tiene (1ª tanda)

- Entrar con el código del espacio, elegir «Soy …» para usar tu mismo ID, y pedir permiso si el espacio está cerrado.
- Próximas: viaje en curso, cuenta atrás, el resto de escapadas y actividad reciente.
- Recuerdos: escapadas ya vividas con su valoración.
- Detalle de cada escapada:
  - **Plan**: planes por día (con hora, todo el día, enlace, hecho), junto a los vuelos, trenes, hoteles, entradas y coches de ese día.
  - **Reservas**: vuelos, trenes, alojamientos y entradas (añadir, editar y borrar).
  - **Lista**: ideas con 👍/👎 y «pasar al Plan»; maleta y tareas para uno o para los dos.
  - **Gastos**: total, presupuesto, quién debe a quién, gastos en otras divisas y saldar cuentas.
  - **Recuerdo**: valoración, momento favorito y recuerdo.
- Ajustes: nombre, código, miembros, cerrar el espacio, dejar entrar o quitar dispositivos, tasas de cambio y salir.

## 2ª tanda

- **Deseos** (pestaña de arriba): wishlist con 👍/👎, filtros por tipo, «Sorpréndeme» (sorteo con más papeletas para lo que más os apetece), convertir en escapada, cumplidos, y aviso de «Planeado» o «Ya lo vivisteis». El iPhone sigue localizando cada lugar en el mapa.
- **Hucha** (tarjeta en Próximas): objetivo, meter y sacar dinero, quién ha puesto qué, cuánto hace falta al mes y cuándo llegaréis.
- **Fechas especiales** (Ajustes): aniversarios y cumpleaños, con aviso en Próximas y «Planear una escapada para esa fecha».
- **Opciones** (pestaña del viaje): candidatos con precio y votos, la más barata, elegir, pasar a Reservas con su precio o al Plan.
- **Retos** (pestaña del viaje): retos de fotos, sugeridos, subir la foto (comprimida a menos de 750 KB, como en el iPhone), verla, descargarla o quitarla.
- **Regalos y encargos** (pestaña Lista): para quién, comprado, presupuesto, encargos que os pagan y «los mismos que la última vez».
- **Reservas**: ahora con precio por persona (va a Gastos, como en el iPhone) y coches de alquiler editables, con las horas propuestas según los vuelos.

## 3ª tanda

- **Mapa** (pestaña de arriba): todas las escapadas en un mapa de OpenStreetMap (sin clave), próximas en naranja y vividas en verde.
- **Mapa del día** (Plan): los planes numerados en orden y unidos por una línea, y la ruta en Google Maps.
- **Al crear o editar una escapada**, la web localiza el destino (mapa, país y moneda), como el iPhone. Usa el buscador de Open-Meteo y solo envía el nombre del destino.
- **Estadísticas** (desde Recuerdos): números, récords, por año y países visitados.
- **El destino** (Lista): ficha del país (enchufes, emergencias, conducción, propinas, documentación) y guía de Wikivoyage (del aeropuerto al centro, qué ver, qué comer), con ＋ para pasarlo a vuestras ideas.
- **Festivos** del destino en el Plan y en la ficha del país (date.nager.at).
- **Billetes** (Reservas): fotos de tarjetas de embarque, QR, fotos del coche… para verlos en grande, descargarlos o borrarlos.
- **Regalos típicos** (Lista › Regalos): «💡 Típico de…», para dárselo a alguien o apuntarlo como regalo.
- **Retos** (pestaña del viaje): reto sorpresa del día (el mismo que en los iPhones) y 10 retos sugeridos cada vez, con sitios reales cerca del destino.

## 4ª tanda

Botones nuevos arriba en cada escapada (y en el Plan del día de hoy):

- **🩺 Revisión del viaje**: repasa todo lo apuntado. Noches sin alojamiento, dos hoteles a la vez, escalas justas, planes que chocan con un vuelo o son a la vez, lluvia con planes al aire libre (Open-Meteo), planes de noche, festivos, días vacíos, billetes sin guardar, checklist, presupuesto, regalos y coche de alquiler. Si hay algo importante y falta menos de un mes, sale un aviso rojo en la ficha. Cada aviso se puede ignorar (solo en ese navegador). Los horarios de apertura de los sitios solo los revisa el iPhone.
- **Zonas para el coche** (dentro de la revisión, si vais en coche): ZTL de Italia, zonas de bajas emisiones y viñetas o peajes del país. Mira en OpenStreetMap si el centro, el hotel o la oficina del coche están dentro (puede tardar un minuto). La etiqueta de la DGT de vuestro coche va en Ajustes › Vuestro coche.
- **🎲 ¿Y ahora qué?**: sitios cerca que no tenéis ni en ideas, ni en el plan, ni en las entradas, ordenados según la hora, la lluvia y la distancia, con ruleta «Sorpréndeme», «Al plan de hoy» y «A ideas».
- **🆘 Necesito…**: baño, farmacia, cajero, súper o consigna más cercanos, con botón para buscar lo mismo en Google Maps.
- **🚗 Paradas por el camino** (si vais en coche): ruta desde donde estáis o desde una dirección guardada, y sitios con historia cerca de la carretera, en ideas o en el plan.

Para «aquí», el navegador pide permiso de ubicación la primera vez. Se usan servicios gratis y sin clave: OpenStreetMap (Nominatim y Overpass), OSRM (rutas), Wikipedia y Open-Meteo. A Nominatim se le envía el texto que buscáis y la dirección del hotel para situarlo en el mapa (como hace el iPhone con Apple Maps).

## Puesta en marcha (una sola vez)

### 1. Crear la «app web» en Firebase
1. [Consola de Firebase](https://console.firebase.google.com) › proyecto **nuestras-escapadas** › ⚙️ Configuración del proyecto.
2. En «Tus apps», pulsa **</>** (Web). Nombre: `Escapadas web`. Marca **«Configurar también Firebase Hosting»**.
3. Pulsa Registrar. Los datos que enseña **no hace falta copiarlos**: la web los coge sola al publicarse en Firebase Hosting.

### 2. Repositorio en GitHub
1. Crea un repositorio **privado** nuevo (por ejemplo `escapadas-web`).
2. Sube **todo** el contenido de esta carpeta, incluidas `.github/workflows/publicar.yml`, `.firebaserc` y `firebase.json`.

### 3. Permiso para que GitHub publique (cuenta de servicio)
1. [Google Cloud › IAM › Cuentas de servicio](https://console.cloud.google.com/iam-admin/serviceaccounts?project=nuestras-escapadas) › **Crear cuenta de servicio**.
2. Nombre: `github-hosting`. Roles (los que pide la acción oficial de Firebase):
   **Firebase Hosting Admin**, **Firebase Authentication Admin**, **Cloud Run Viewer** y **API Keys Viewer**.
3. Entra en la cuenta creada › pestaña **Claves** › Agregar clave › Crear clave nueva › **JSON**. Se descarga un archivo.
4. En GitHub: repositorio › Settings › Secrets and variables › Actions › **New repository secret**.
   - Nombre: `FIREBASE_SERVICE_ACCOUNT`
   - Valor: pega **todo** el contenido del archivo JSON.
5. Borra el archivo JSON de tu ordenador. **Nunca** lo subas al repositorio.

### 4. Publicar
Cada vez que subas cambios a `main`, GitHub Actions publica la web sola.
La primera vez puedes lanzarla a mano: Actions › «Publicar la web en Firebase Hosting» › Run workflow.

La web queda en **https://nuestras-escapadas.web.app**

### 5. Seguridad (recomendado)
- En [Google Cloud › Credenciales](https://console.cloud.google.com/apis/credentials?project=nuestras-escapadas), la clave «Browser key (auto created by Firebase)» › Restricciones de aplicaciones › **Sitios web**, y añade:
  - `https://nuestras-escapadas.web.app/*`
  - `https://nuestras-escapadas.firebaseapp.com/*`
- No hace falta tocar las reglas de Firestore: la web entra igual que un iPhone (inicio de sesión anónimo + registro en «accesos»).
- Si el espacio está cerrado, la web pide permiso y en el iPhone sale «Un iPhone quiere entrar» con un número.
- **Cierre automático** (como en el iPhone): en cuanto hay 2 miembros distintos y el espacio está abierto, la web o el iPhone lo cierran solos una vez.
  - Se guarda `cerrado: true` y `cierreAutomatico: true` en `parejas/{codigo}`, y se anota la novedad 🔒.
  - Solo se decide con datos del servidor, no de la caché.
  - Si luego lo abrís a mano, `cierreAutomatico` sigue en true y no se vuelve a cerrar.
  - Ajustes › Seguridad explica en qué caso estáis.

## Entrar por primera vez
1. Abre la web, escribe tu nombre y el código del espacio (Ajustes › Código del espacio en el iPhone).
2. Elige **«Soy …»** con tu nombre: así la web usa tu mismo ID y los gastos y tareas cuadran.
3. Si el espacio está cerrado, pulsa «Pedir permiso» y acéptalo desde el iPhone comprobando el número.
