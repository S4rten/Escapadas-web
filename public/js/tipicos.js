// ============================================================================
// LO TÍPICO DE CADA SITIO (solo web: para la revista apaisada de pantalla grande).
// Para cada ciudad del catálogo de sellos: una frase o palabra del lugar, tres cosas
// que no pueden faltar y una cenefa típica (azulejos de Lisboa, trencadís de Barcelona,
// grecas de Atenas, seigaiha de Japón…). Si la ciudad no está, se usa lo del país; y si
// tampoco, la revista enseña lo mejor del propio viaje.
// No cambia nada del iPhone: es solo dibujo en este navegador.
// ============================================================================

import { normalizarTexto } from './modelos.js';
import { selloDe } from './sellos.js';
import { nombrePais } from './vistas/estadisticas.js';

// Colores de cada cenefa (se pueden cambiar en cada ciudad).
const COLORES = {
  azulejo: ['#f4f1ea', '#1d4e9e', '#6f9bd1'],
  trencadis: ['#fbf8f2', '#e0533d', '#f2b53a', '#3a9ad9', '#4fae6a', '#7b5ea7'],
  grecas: ['#f3ece0', '#b5532e'],
  zellige: ['#f3ece0', '#1b6f6a', '#c8553d', '#e0b54a'],
  seigaiha: ['#f2efe8', '#1e3a6e', '#5b84c4'],
  ondas: ['#f4f1ea', '#1f1b16'],
  tartan: ['#1f4a3a', '#b3282d', '#e7d9b0'],
  rayas: ['#1d4e9e', '#f4f1ea'],
  damero: ['#1f1b16', '#f4f1ea'],
  rombos: ['#ffffff', '#1f7bc4'],
  chevron: ['#c8553d', '#f4f1ea'],
  celosia: ['#7a1c1c', '#e0b54a'],
  flores: ['#f6f2ec', '#e0533d', '#f2b53a'],
  ladrillo: ['#b5532e', '#ecdccb'],
  papelPicado: ['#e4007c', '#ff8c00', '#00a6d6', '#7ac143', '#ffd400'],
  tulipanes: ['#f6f2ec', '#e0533d', '#3f8f4f']
};

// [cenefa, frase, qué significa, [[emoji, nombre, detalle] × 3], colores?]
const CIUDADES = {
  // España
  'Madrid': ['azulejo', 'De Madrid al cielo', 'Y en el cielo, un agujerito para verlo', [
    ['🥪', 'Bocata de calamares', 'En los bares de la Plaza Mayor'],
    ['🍫', 'Chocolate con churros', 'De madrugada, en San Ginés'],
    ['🍲', 'Cocido madrileño', 'En tres vuelcos: sopa, garbanzos y carne']], ['#f4efe4', '#2f5e9e', '#b8322a']],
  'Barcelona': ['trencadis', 'Bon profit!', '«¡Que aproveche!», en catalán', [
    ['🍅', 'Pa amb tomàquet', 'Pan con tomate, aceite y sal'],
    ['💣', 'La bomba', 'Patata, carne y salsa picante, en la Barceloneta'],
    ['🍮', 'Crema catalana', 'Con el azúcar quemado por encima']]],
  'Sevilla': ['azulejo', '¡Qué arte!', 'Lo que se dice en Sevilla de todo lo que tiene gracia', [
    ['🍊', 'Azahar', 'Los naranjos perfuman la ciudad en primavera'],
    ['🍤', 'Pescaíto frito', 'En cucurucho de papel'],
    ['💃', 'Flamenco', 'Cante, palmas y taconeo en Triana']], ['#f6efdc', '#1f4f8f', '#d99a1e']],
  'Granada': ['zellige', 'Quien no ha visto Granada, no ha visto nada', 'El dicho que Granada repite con orgullo', [
    ['🫒', 'Tapas gratis', 'Cada caña viene con su tapa'],
    ['🌅', 'Mirador de San Nicolás', 'La Alhambra al atardecer'],
    ['🍰', 'Piononos', 'El dulce de Santa Fe, con crema tostada']]],
  'Valencia': ['azulejo', 'Xe, que bo!', '«¡Qué bueno!», en valenciano', [
    ['🥘', 'Paella valenciana', 'Con pollo, conejo y garrofó'],
    ['🥤', 'Horchata con fartons', 'Fresquita, en Alboraya'],
    ['🔥', 'Las Fallas', 'Fuego, pólvora y mascletà']], ['#f6f0dd', '#2b5aa0', '#e2b13c']],
  'Bilbao': ['chevron', 'Agur!', '«¡Adiós!», en euskera', [
    ['🍢', 'Pintxos', 'De barra en barra por el Casco Viejo'],
    ['🐟', 'Bacalao al pil-pil', 'Ligado a fuego lento'],
    ['🐶', 'Puppy', 'El perro de flores del Guggenheim']], ['#b3282d', '#f4f1ea']],
  'Málaga': ['ondas', 'Ciudad del paraíso', 'Así la llamó el poeta Vicente Aleixandre', [
    ['🐟', 'Espetos de sardinas', 'Asados en la arena de la playa'],
    ['☕', 'Un «mitad»', 'Así se pide el café en Málaga'],
    ['🎨', 'Picasso', 'En la ciudad donde nació']], ['#eaf3f6', '#1d6f8a']],
  'San Sebastián': ['ondas', 'Pintxo-pote', 'Pintxo y bebida a buen precio, de bar en bar', [
    ['🌶️', 'Gilda', 'Guindilla, anchoa y aceituna'],
    ['🍰', 'Tarta de queso', 'Cremosa, como la de La Viña'],
    ['🏖️', 'La Concha', 'Paseo hasta el Peine del Viento']], ['#eaf3f6', '#1e3a6e']],
  'Santiago de Compostela': ['seigaiha', 'Ultreia!', '«¡Más allá!»: el ánimo de los peregrinos', [
    ['🐙', 'Pulpo á feira', 'Con pimentón y cachelos'],
    ['🍰', 'Tarta de Santiago', 'De almendra, con la cruz de azúcar'],
    ['🐚', 'La concha', 'El símbolo del Camino']], ['#f4efe4', '#a0782d', '#d8b56a']],
  'Toledo': ['zellige', 'La ciudad de las tres culturas', 'Cristianos, judíos y musulmanes, juntos durante siglos', [
    ['🍬', 'Mazapán', 'El de Toledo, de siempre'],
    ['⚔️', 'Espadas toledanas', 'Forjadas a mano'],
    ['🍲', 'Carcamusas', 'Guiso de carne con tomate y guisantes']]],
  'Salamanca': ['damero', 'Quod natura non dat, Salmantica non praestat', 'Lo que la naturaleza no da, Salamanca no lo presta', [
    ['🐸', 'La rana', 'Buscadla en la fachada de la Universidad'],
    ['🥧', 'Hornazo', 'Empanada de lomo y chorizo'],
    ['🌙', 'Plaza Mayor', 'Iluminada de noche']], ['#c08a3e', '#f4ead6']],
  'Córdoba': ['flores', 'Córdoba, lejana y sola', 'El verso de Lorca', [
    ['🍅', 'Salmorejo', 'Con jamón y huevo picado'],
    ['🌺', 'Patios cordobeses', 'Llenos de flores en mayo'],
    ['🕌', 'La Mezquita', 'Un bosque de arcos rojos y blancos']], ['#f6f2ec', '#c8283c', '#2f7a43']],
  'Mérida': ['grecas', 'Emerita Augusta', 'El nombre que le dieron los romanos', [
    ['🎭', 'Teatro romano', 'Con festival de teatro en verano'],
    ['🍳', 'Migas extremeñas', 'Con pimiento y uvas'],
    ['🐖', 'Jamón ibérico', 'De bellota, de la dehesa']]],
  'Palma': ['ondas', 'Sa Roqueta', 'Así llaman los mallorquines a su isla', [
    ['🥐', 'Ensaimada', 'Espolvoreada de azúcar glas'],
    ['🌭', 'Sobrasada', 'Untada en pan, con miel'],
    ['⛪', 'La Seu', 'La catedral que mira al mar']], ['#eaf3f6', '#1d6f8a']],
  'Ibiza': ['ondas', 'La isla blanca', 'Por sus casas encaladas', [
    ['🌅', 'Atardecer', 'En Cala Comte, aplaudiendo al sol'],
    ['🍰', 'Flaó', 'Tarta de queso y hierbabuena'],
    ['🛍️', 'Mercadillos hippies', 'Como el de Las Dalias']], ['#eaf3f6', '#1d6f8a']],
  'Tenerife': ['flores', '¡Mi niño!', 'Así de cariñoso se saluda en Canarias', [
    ['🥔', 'Papas arrugadas', 'Con mojo rojo y verde'],
    ['🌋', 'El Teide', 'El pico más alto de España'],
    ['☕', 'Barraquito', 'Café en capas con licor y canela']]],
  // Portugal
  'Lisboa': ['azulejo', 'Saudade', 'Esa nostalgia bonita que solo tiene nombre en portugués', [
    ['🥧', 'Pastel de nata', 'En Belém, con canela por encima'],
    ['🚋', 'Tranvía 28', 'Cuesta arriba por la Alfama'],
    ['🎸', 'Fado', 'Guitarra portuguesa y mucho sentimiento']]],
  'Oporto': ['azulejo', 'Tripeiros', 'El apodo de los de Oporto, por sus famosos callos', [
    ['🥪', 'Francesinha', 'Sándwich bañado en salsa'],
    ['🍷', 'Vino de Oporto', 'En las bodegas de Gaia'],
    ['🌉', 'Puente Luis I', 'Cruzando el Duero a pie']]],
  // Francia
  'París': ['chevron', 'Joie de vivre', 'Las ganas de disfrutar de cada momento', [
    ['🥐', 'Croissant', 'Recién hecho en la boulangerie'],
    ['🧀', 'Picnic en el Sena', 'Queso, baguette y vino'],
    ['🎨', 'Montmartre', 'Pintores en la Place du Tertre']], ['#8a6a4a', '#d9c3a5']],
  'Niza': ['rayas', 'La Côte d\'Azur', 'La Costa Azul', [
    ['🥗', 'Salade niçoise', 'Con atún, huevo y aceitunas'],
    ['🫓', 'Socca', 'Torta crujiente de garbanzo'],
    ['🏖️', 'Promenade des Anglais', 'Paseo junto al mar']], ['#1f7bc4', '#f4f1ea']],
  // Italia
  'Roma': ['grecas', 'Roma non fu fatta in un giorno', 'Roma no se hizo en un día (ni se ve en uno)', [
    ['🍝', 'Carbonara', 'Con guanciale, huevo y pecorino, sin nata'],
    ['🍦', 'Gelato', 'Paseando hacia la Fontana di Trevi'],
    ['🪙', 'Una moneda', 'A la Fontana, para volver a Roma']]],
  'Florencia': ['flores', 'Dolce far niente', 'El dulce placer de no hacer nada', [
    ['🥩', 'Bistecca alla fiorentina', 'Gruesa y poco hecha'],
    ['🥪', 'Lampredotto', 'El bocadillo callejero de los florentinos'],
    ['🎨', 'Los Uffizi', 'Botticelli y el Renacimiento']], ['#f6f2ec', '#b3282d', '#e0b54a']],
  'Venecia': ['ondas', 'Andar per bacari', 'Ir de bar en bar picando cicchetti con vino', [
    ['🚣', 'Góndola', 'Por los canales al atardecer'],
    ['🍹', 'Spritz', 'El aperitivo naranja veneciano'],
    ['🎭', 'Máscaras', 'Las del carnaval, hechas a mano']], ['#e9f1f2', '#1d6f8a']],
  'Milán': ['chevron', 'Milano da bere', 'La Milán «para beber»: la de los aperitivos', [
    ['🍸', 'Aperitivo', 'En los Navigli, al caer la tarde'],
    ['🍚', 'Risotto alla milanese', 'Amarillo de azafrán'],
    ['⛪', 'El Duomo', 'Paseo por sus tejados']], ['#1f1b16', '#e0b54a']],
  'Nápoles': ['azulejo', 'Vedi Napoli e poi muori', 'Ve Nápoles y después muere', [
    ['🍕', 'Pizza napolitana', 'La margherita de verdad'],
    ['☕', 'Caffè sospeso', 'Un café pagado para el siguiente'],
    ['🍋', 'Limoncello', 'De los limones de la costa']], ['#f7f2dc', '#3a8f5a', '#e8c23a']],
  // Reino Unido e Irlanda
  'Londres': ['ladrillo', 'Keep calm and carry on', 'La calma británica ante cualquier cosa', [
    ['☕', 'Té de las cinco', 'Con scones, nata y mermelada'],
    ['🐟', 'Fish and chips', 'Con vinagre de malta'],
    ['💂', 'Cambio de guardia', 'Frente a Buckingham']]],
  'Edimburgo': ['tartan', 'Haste ye back', '«Volved pronto», la despedida escocesa', [
    ['🥃', 'Whisky escocés', 'Un single malt, despacio'],
    ['🏰', 'El castillo', 'Sobre la roca volcánica'],
    ['🎶', 'Gaitas', 'Sonando por la Royal Mile']]],
  'Dublín': ['tartan', 'Sláinte!', '«¡Salud!», en irlandés', [
    ['🍺', 'Pinta de Guinness', 'Bien tirada, en dos tiempos'],
    ['🎻', 'Música en el pub', 'En directo en Temple Bar'],
    ['🍲', 'Irish stew', 'Guiso de cordero y patata']], ['#1f5a3a', '#e0b54a', '#f4f1ea']],
  // Centro y norte de Europa
  'Ámsterdam': ['tulipanes', 'Gezellig', 'Esa sensación acogedora de estar a gusto con los tuyos', [
    ['🚲', 'Bicicletas', 'Hay más que habitantes'],
    ['🧇', 'Stroopwafel', 'Con caramelo, sobre la taza caliente'],
    ['🌷', 'Tulipanes', 'En el mercado flotante de flores']]],
  'Berlín': ['ladrillo', 'Ich bin ein Berliner', 'La frase de Kennedy en el Berlín dividido', [
    ['🌭', 'Currywurst', 'Salchicha con kétchup al curry'],
    ['🥙', 'Döner kebab', 'Nacido en Berlín, según los berlineses'],
    ['🧱', 'El Muro', 'Pintado en la East Side Gallery']], ['#5b5b5b', '#e6e1d8']],
  'Múnich': ['rombos', 'Prost!', '«¡Salud!», con jarra de litro', [
    ['🥨', 'Pretzel', 'Con mantequilla o con mostaza dulce'],
    ['🌭', 'Weißwurst', 'Salchicha blanca, antes de mediodía'],
    ['🍺', 'Biergarten', 'Bajo los castaños']]],
  'Praga': ['damero', 'Na zdraví!', '«¡Salud!», en checo', [
    ['🍺', 'Cerveza checa', 'La que más se bebe del mundo por persona'],
    ['🥐', 'Trdelník', 'Rollo de masa asado con azúcar'],
    ['🕰️', 'Reloj astronómico', 'Cada hora en punto']], ['#7a1c1c', '#f4ead6']],
  'Viena': ['chevron', 'Gemütlichkeit', 'Ese estar a gusto sin prisa, tan vienés', [
    ['🍰', 'Sachertorte', 'Con nata, en un café de los de siempre'],
    ['🥩', 'Wiener Schnitzel', 'Escalope de ternera empanado'],
    ['🎻', 'Música clásica', 'Mozart y Strauss en cada esquina']], ['#b08d3c', '#f4ead6']],
  'Budapest': ['flores', 'Egészségedre!', '«¡Salud!», en húngaro', [
    ['🍲', 'Goulash', 'Sopa de carne con pimentón'],
    ['♨️', 'Balnearios', 'El Széchenyi, al aire libre'],
    ['🥐', 'Kürtőskalács', 'Rollo de masa con azúcar y canela']], ['#f6f2ec', '#b3282d', '#3f8f4f']],
  'Bruselas': ['damero', 'Une fois', 'La coletilla belga que todos imitan', [
    ['🧇', 'Gofre', 'Con fresas y chocolate'],
    ['🍟', 'Frites', 'Fritas dos veces, con mayonesa'],
    ['🍫', 'Bombones', 'En las chocolaterías de la Grand-Place']], ['#e0b54a', '#1f1b16']],
  'Brujas': ['ladrillo', 'La Venecia del Norte', 'Por sus canales', [
    ['🧵', 'Encaje de Brujas', 'Hecho a mano'],
    ['🍺', 'Cerveza belga', 'Hay más de mil'],
    ['🛶', 'Paseo en barca', 'Por los canales']]],
  'Zúrich': ['damero', 'Grüezi!', '«¡Hola!», en suizo alemán', [
    ['🫕', 'Fondue', 'De queso, para mojar pan'],
    ['🍫', 'Chocolate suizo', 'Con leche, como debe ser'],
    ['⛵', 'El lago', 'Un baño en verano']], ['#c8283c', '#f4f1ea']],
  'Copenhague': ['rayas', 'Hygge', 'Velas, mantita y buena compañía', [
    ['🥪', 'Smørrebrød', 'Pan de centeno con de todo encima'],
    ['🚲', 'En bici', 'Como los daneses'],
    ['🏘️', 'Nyhavn', 'Las casitas de colores del puerto']], ['#e0533d', '#f2b53a', '#3a9ad9', '#4fae6a']],
  'Estocolmo': ['rayas', 'Fika', 'Café con algo dulce y charla: un ritual sueco', [
    ['🥐', 'Kanelbulle', 'Bollo de canela'],
    ['🐟', 'Arenque', 'En mil versiones'],
    ['🚢', 'Archipiélago', 'En barco entre islas']], ['#1f5fa8', '#f2c230']],
  'Oslo': ['chevron', 'Friluftsliv', 'La vida al aire libre, haga el tiempo que haga', [
    ['🐟', 'Salmón noruego', 'Ahumado o a la plancha'],
    ['🧀', 'Brunost', 'Queso marrón y dulce'],
    ['⛴️', 'El fiordo', 'En barco por el Oslofjord']], ['#1e3a6e', '#f4f1ea']],
  'Reikiavik': ['ondas', 'Þetta reddast', '«Todo saldrá bien», el lema islandés', [
    ['🌌', 'Aurora boreal', 'Con suerte, en invierno'],
    ['♨️', 'Agua caliente', 'Baños termales entre lava'],
    ['🌭', 'Pylsur', 'El perrito caliente islandés']], ['#e9f1f2', '#1e3a6e']],
  'Cracovia': ['flores', 'Na zdrowie!', '«¡Salud!», en polaco', [
    ['🥟', 'Pierogi', 'Empanadillas rellenas'],
    ['🥯', 'Obwarzanek', 'La rosca de la calle'],
    ['🐉', 'El dragón de Wawel', 'Que escupe fuego']], ['#f6f2ec', '#c8283c', '#2f7a43']],
  // Mediterráneo
  'Atenas': ['grecas', 'Kalimera!', '«¡Buenos días!», en griego', [
    ['🥙', 'Souvlaki', 'Brocheta en pan de pita'],
    ['🫒', 'Aceitunas y feta', 'Con aceite de oliva'],
    ['🏛️', 'La Acrópolis', 'Al atardecer, desde Filopapo']], ['#f4f1ea', '#1c5aa6']],
  'Santorini': ['grecas', 'Kalinychta', '«Buenas noches», tras el atardecer de Oia', [
    ['🌅', 'Atardecer en Oia', 'El más famoso del mundo'],
    ['🍅', 'Tomatokeftedes', 'Buñuelos de tomate'],
    ['🍷', 'Vino Assyrtiko', 'De viñas volcánicas']], ['#f4f1ea', '#1c5aa6']],
  'Dubrovnik': ['ondas', 'La perla del Adriático', 'Así llamaron a la ciudad amurallada', [
    ['🏰', 'Las murallas', 'Una vuelta entera por arriba'],
    ['🦪', 'Ostras de Ston', 'Recién sacadas'],
    ['🚡', 'Teleférico', 'Al monte Srđ']], ['#eaf3f6', '#1d6f8a']],
  'La Valeta': ['azulejo', 'Il-Belt', '«La Ciudad», así la llaman los malteses', [
    ['🥟', 'Pastizzi', 'Hojaldre con ricotta'],
    ['🐇', 'Fenek', 'Conejo guisado'],
    ['⛵', 'Luzzu', 'Las barcas de colores con ojos']], ['#efe9dd', '#8a3b2e', '#3f6f8f']],
  'Estambul': ['zellige', 'Afiyet olsun', '«¡Que aproveche!», en turco', [
    ['🫖', 'Çay', 'Té en vasitos de tulipán'],
    ['🥯', 'Simit', 'Rosca de sésamo por la calle'],
    ['🍬', 'Lokum', 'Delicias turcas del Gran Bazar']], ['#f3ece0', '#1d6f8a', '#c8283c', '#3a9ad9']],
  // África y Oriente Medio
  'El Cairo': ['zellige', 'Inshallah', '«Si Dios quiere»: la respuesta a casi todo', [
    ['🫘', 'Ful medames', 'Habas guisadas para desayunar'],
    ['🍵', 'Té con menta', 'En un café de Jan el-Jalili'],
    ['🐪', 'Las pirámides', 'En camello, al atardecer']], ['#f3ece0', '#a0782d', '#1e3a6e', '#e0b54a']],
  'Marrakech': ['zellige', 'Shukran', '«Gracias», la palabra más útil del zoco', [
    ['🍲', 'Tajín', 'Cocinado a fuego lento'],
    ['🍵', 'Té a la menta', 'Servido desde bien alto'],
    ['🧺', 'El zoco', 'Regatear es parte del juego']]],
  'Dubái': ['zellige', 'Yalla!', '«¡Vamos!», en árabe', [
    ['☕', 'Café árabe', 'Con dátiles'],
    ['🏜️', 'Safari por el desierto', 'Por las dunas al atardecer'],
    ['🛶', 'Abra', 'Cruzar el Creek en barca de madera']], ['#f3ece0', '#a0782d', '#1b6f6a', '#e0b54a']],
  'Ciudad del Cabo': ['rayas', 'Lekker!', '«¡Qué bueno!», en afrikáans', [
    ['🍖', 'Braai', 'La barbacoa sudafricana'],
    ['🐧', 'Pingüinos', 'En la playa de Boulders'],
    ['⛰️', 'Table Mountain', 'La montaña plana sobre la ciudad']], ['#1b6f6a', '#e0b54a', '#c8553d', '#f4f1ea']],
  // Asia
  'Tokio': ['seigaiha', 'Itadakimasu', 'Lo que se dice antes de comer, para agradecer la comida', [
    ['🍣', 'Sushi', 'En la barra, pieza a pieza'],
    ['🍜', 'Ramen', 'Sorbiendo, que es de buena educación'],
    ['🌸', 'Hanami', 'Ver los cerezos en flor']]],
  'Kioto': ['seigaiha', 'Ichigo ichie', 'Cada encuentro es único y no se repetirá', [
    ['🍵', 'Té matcha', 'En una ceremonia del té'],
    ['⛩️', 'Fushimi Inari', 'Miles de toriis rojos'],
    ['🎋', 'Bosque de bambú', 'Arashiyama, a primera hora']], ['#f6ede4', '#b3282d', '#e07a5f']],
  'Pekín': ['celosia', 'Nǐ hǎo', '«Hola», en chino', [
    ['🦆', 'Pato laqueado', 'En finas tortitas'],
    ['🥟', 'Jiaozi', 'Empanadillas al vapor'],
    ['🏯', 'La Gran Muralla', 'Por el tramo de Mutianyu']]],
  'Bangkok': ['flores', 'Mai pen rai', '«No pasa nada»: la calma tailandesa', [
    ['🍜', 'Pad thai', 'En un puesto callejero'],
    ['🥭', 'Arroz con mango', 'Con leche de coco'],
    ['🛺', 'Tuk-tuk', 'Entre el tráfico, a toda velocidad']], ['#f6efdc', '#c8553d', '#e0b54a']],
  'Seúl': ['celosia', 'Hwaiting!', '«¡Ánimo!», en coreano', [
    ['🥬', 'Kimchi', 'En todas las comidas'],
    ['🍖', 'Barbacoa coreana', 'Asada en la mesa'],
    ['👘', 'Hanbok', 'Vestidos así en Gyeongbokgung']], ['#1e3a6e', '#c8553d']],
  'Singapur': ['flores', 'Can lah!', '«¡Claro que sí!», en singlish', [
    ['🍗', 'Chicken rice', 'En un hawker centre'],
    ['🦀', 'Chili crab', 'Con pan para mojar'],
    ['🌳', 'Gardens by the Bay', 'Los superárboles de noche']], ['#f4f1ea', '#c8283c', '#e0b54a']],
  'Hong Kong': ['celosia', 'Add oil!', '«¡Ánimo!», la expresión de Hong Kong', [
    ['🥟', 'Dim sum', 'En cestitas de bambú'],
    ['🥧', 'Egg tart', 'Tarta de huevo templada'],
    ['⛴️', 'Star Ferry', 'Cruzando la bahía']]],
  'Bali': ['flores', 'Om swastiastu', 'El saludo balinés de paz', [
    ['🍛', 'Nasi goreng', 'Arroz frito con huevo'],
    ['🌾', 'Arrozales', 'Las terrazas de Tegallalang'],
    ['🛕', 'Templos', 'Con ofrendas de flores cada día']], ['#f4efe4', '#e0533d', '#2f7a43']],
  'Hanói': ['celosia', 'Xin chào', '«Hola», en vietnamita', [
    ['🍜', 'Phở', 'Sopa de fideos para desayunar'],
    ['☕', 'Café al huevo', 'Dulce y cremoso'],
    ['🛵', 'Motos', 'Miles, por todas partes']], ['#b3282d', '#e0b54a']],
  'Agra': ['celosia', 'Namaste', '«Me inclino ante ti»: el saludo indio', [
    ['🕌', 'Taj Mahal', 'Al amanecer'],
    ['🍬', 'Petha', 'El dulce de calabaza de Agra'],
    ['🍛', 'Thali', 'Muchos platitos en una bandeja']], ['#f3ece0', '#c8a06a']],
  // América
  'Nueva York': ['damero', 'The city that never sleeps', 'La ciudad que nunca duerme', [
    ['🍕', 'Porción de pizza', 'Doblada, para comer por la calle'],
    ['🥯', 'Bagel', 'Con queso crema y salmón'],
    ['🌳', 'Central Park', 'Un paseo entre rascacielos']], ['#f2c230', '#1f1b16']],
  'San Francisco': ['chevron', 'Fog City', 'La ciudad de la niebla (que hasta tiene nombre: Karl)', [
    ['🚋', 'Cable car', 'Agarrados por fuera, cuesta arriba'],
    ['🍞', 'Pan de masa madre', 'En cuenco, con clam chowder'],
    ['🌉', 'Golden Gate', 'En bici hasta Sausalito']], ['#c0482b', '#f4f1ea']],
  'Los Ángeles': ['rayas', 'La La Land', 'El apodo de la ciudad de los sueños', [
    ['🌮', 'Tacos', 'De food truck'],
    ['⭐', 'Paseo de la Fama', 'Buscando estrellas en el suelo'],
    ['🎡', 'Santa Mónica', 'El muelle al atardecer']], ['#f28c50', '#f6d36b', '#e8577a']],
  'Miami': ['rayas', 'The Magic City', 'La ciudad mágica, por lo rápido que creció', [
    ['🥪', 'Sándwich cubano', 'En la Pequeña Habana'],
    ['🏖️', 'South Beach', 'Arena blanca y casetas de colores'],
    ['🦩', 'Art déco', 'Los edificios pastel de Ocean Drive']], ['#7fd1c7', '#f6b6c0', '#f6e3a1']],
  'Chicago': ['damero', 'The Windy City', 'La ciudad del viento', [
    ['🍕', 'Deep dish', 'Pizza alta como una tarta'],
    ['🌭', 'Hot dog de Chicago', 'Nunca con kétchup'],
    ['🫘', 'The Bean', 'La escultura espejo']], ['#1e3a6e', '#e6e1d8']],
  'Toronto': ['chevron', 'The Six', 'El apodo de la ciudad, por sus seis antiguos municipios', [
    ['🍟', 'Poutine', 'Patatas con queso y salsa'],
    ['🥓', 'Peameal bacon', 'En bocadillo, en el mercado de St. Lawrence'],
    ['🍁', 'Sirope de arce', 'Con todo']], ['#c8283c', '#f4f1ea']],
  'Ciudad de México': ['papelPicado', '¡Órale!', '«¡Vale, venga, qué bien!»: sirve para todo', [
    ['🌮', 'Tacos al pastor', 'Con piña y salsa'],
    ['🌶️', 'Mole', 'Con decenas de ingredientes'],
    ['🚣', 'Trajineras', 'Por los canales de Xochimilco']]],
  'La Habana': ['rayas', '¿Qué volá?', '«¿Qué pasa?», el saludo cubano', [
    ['🍹', 'Mojito', 'Con hierbabuena y ron'],
    ['🚗', 'Coches clásicos', 'Un paseo por el Malecón'],
    ['🎺', 'Son cubano', 'En directo, en cualquier esquina']], ['#7fd1c7', '#f6b6c0', '#f6e3a1', '#9ec5f0']],
  'Cuzco': ['rombos', 'Allillanchu?', '«¿Cómo estás?», en quechua', [
    ['🦙', 'Llamas', 'Con sus pompones de colores'],
    ['🥔', 'Papas andinas', 'Hay miles de variedades'],
    ['⛰️', 'Machu Picchu', 'Entre nubes al amanecer']], ['#c8283c', '#e0b54a']],
  'Buenos Aires': ['chevron', 'Che', 'La palabra porteña para todo', [
    ['🧉', 'Mate', 'Para compartir'],
    ['🥩', 'Asado', 'En la parrilla, sin prisa'],
    ['💃', 'Tango', 'En las milongas de San Telmo']], ['#6fa8dc', '#f4f1ea']],
  'Río de Janeiro': ['ondas', 'Tudo bem?', '«¿Todo bien?», el saludo carioca', [
    ['🍹', 'Caipirinha', 'Lima, azúcar y cachaça'],
    ['🏖️', 'Copacabana', 'Por las ondas del paseo'],
    ['🥥', 'Agua de coco', 'Bien fría, en la playa']]],
  'Sídney': ['ondas', 'No worries, mate', '«Tranquilo, colega»: el lema australiano', [
    ['🏄', 'Bondi Beach', 'Surf y paseo hasta Coogee'],
    ['🔥', 'Barbacoa', 'En los parques, gratis'],
    ['🍰', 'Pavlova', 'Merengue con nata y fruta']], ['#eaf3f6', '#1d6f8a']]
};

// Si el destino no es una ciudad del catálogo: lo típico del país.
const PAISES = {
  ES: ['azulejo', 'Sobremesa', 'Esa charla sin prisa después de comer', [
    ['🥘', 'Tapeo', 'De bar en bar, picando algo'],
    ['🍳', 'Tortilla de patatas', 'Con cebolla o sin ella'],
    ['🌞', 'Siesta', 'Después de una buena comida']], ['#f4efe4', '#2f5e9e', '#b8322a']],
  PT: ['azulejo', 'Saudade', 'Esa nostalgia bonita que solo tiene nombre en portugués', [
    ['🥧', 'Pastel de nata', 'Con canela por encima'],
    ['🐟', 'Bacalhau', 'Dicen que hay una receta para cada día del año'],
    ['🍷', 'Vinho verde', 'Fresquito y ligero']]],
  FR: ['rayas', 'Bon appétit!', '«¡Que aproveche!», en francés', [
    ['🥖', 'Baguette', 'Recién hecha, bajo el brazo'],
    ['🧀', 'Quesos', 'Uno distinto para cada día'],
    ['🍷', 'Vino', 'Con la comida, siempre']], ['#1d4e9e', '#f4f1ea']],
  IT: ['grecas', 'Dolce far niente', 'El dulce placer de no hacer nada', [
    ['🍝', 'Pasta', 'Al dente, siempre'],
    ['🍦', 'Gelato', 'Uno al día, como mínimo'],
    ['☕', 'Espresso', 'De pie en la barra']]],
  GB: ['ladrillo', 'Lovely!', 'Lo que dicen los británicos de casi todo', [
    ['☕', 'Té con leche', 'A cualquier hora'],
    ['🍳', 'Full English', 'Un desayuno para todo el día'],
    ['🍺', 'El pub', 'Una pinta al salir']]],
  IE: ['tartan', 'Sláinte!', '«¡Salud!», en irlandés', [
    ['🍺', 'Guinness', 'Bien tirada'],
    ['🎻', 'Música en el pub', 'En directo cada noche'],
    ['☘️', 'Trébol', 'Para la suerte']], ['#1f5a3a', '#e0b54a', '#f4f1ea']],
  DE: ['ladrillo', 'Prost!', '«¡Salud!», en alemán', [
    ['🥨', 'Pretzel', 'Con mostaza'],
    ['🍺', 'Cerveza', 'En jarra grande'],
    ['🌭', 'Bratwurst', 'A la parrilla']], ['#5b5b5b', '#e6e1d8']],
  NL: ['tulipanes', 'Gezellig', 'Esa sensación acogedora de estar a gusto', [
    ['🚲', 'Bicicleta', 'Para ir a todas partes'],
    ['🧀', 'Queso gouda', 'En cuñas enormes'],
    ['🌷', 'Tulipanes', 'Campos de colores en primavera']]],
  BE: ['damero', 'Santé!', '«¡Salud!», en francés de Bélgica', [
    ['🧇', 'Gofre', 'Con azúcar o chocolate'],
    ['🍟', 'Frites', 'Con mayonesa'],
    ['🍫', 'Chocolate', 'El mejor bombón']], ['#e0b54a', '#1f1b16']],
  CH: ['damero', 'Grüezi!', '«¡Hola!», en suizo alemán', [
    ['🫕', 'Fondue', 'De queso, para compartir'],
    ['🍫', 'Chocolate', 'Suizo, claro'],
    ['🏔️', 'Los Alpes', 'Montañas de postal']], ['#c8283c', '#f4f1ea']],
  AT: ['chevron', 'Gemütlichkeit', 'Ese estar a gusto sin prisa', [
    ['🍰', 'Apfelstrudel', 'Con nata'],
    ['🥩', 'Schnitzel', 'Escalope empanado'],
    ['🏔️', 'Montaña', 'Prados y cabañas']], ['#b08d3c', '#f4ead6']],
  GR: ['grecas', 'Kalimera!', '«¡Buenos días!», en griego', [
    ['🥗', 'Ensalada griega', 'Con feta y aceitunas'],
    ['🥙', 'Gyros', 'En pan de pita'],
    ['🏝️', 'Islas', 'Casas blancas y mar azul']], ['#f4f1ea', '#1c5aa6']],
  HR: ['ondas', 'Polako', '«Despacio», con calma dálmata', [
    ['🦪', 'Ostras', 'Del Adriático'],
    ['🏝️', 'Islas', 'Más de mil'],
    ['🍷', 'Vino de la costa', 'Al atardecer']], ['#eaf3f6', '#1d6f8a']],
  CZ: ['damero', 'Na zdraví!', '«¡Salud!», en checo', [
    ['🍺', 'Cerveza', 'La gran pasión checa'],
    ['🥟', 'Knedlíky', 'Bolas de pan con salsa'],
    ['🏰', 'Castillos', 'En cada colina']], ['#7a1c1c', '#f4ead6']],
  HU: ['flores', 'Egészségedre!', '«¡Salud!», en húngaro', [
    ['🍲', 'Goulash', 'Con pimentón'],
    ['♨️', 'Balnearios', 'Aguas termales'],
    ['🌶️', 'Pimentón', 'En todos los platos']], ['#f6f2ec', '#b3282d', '#3f8f4f']],
  PL: ['flores', 'Na zdrowie!', '«¡Salud!», en polaco', [
    ['🥟', 'Pierogi', 'Empanadillas rellenas'],
    ['🍲', 'Żurek', 'Sopa agria con huevo'],
    ['🏰', 'Casco antiguo', 'De colores']], ['#f6f2ec', '#c8283c', '#2f7a43']],
  DK: ['rayas', 'Hygge', 'Velas, mantita y buena compañía', [
    ['🥪', 'Smørrebrød', 'Pan de centeno con de todo'],
    ['🚲', 'En bici', 'Como los daneses'],
    ['🥐', 'Wienerbrød', 'La «danesa» de hojaldre']], ['#c8283c', '#f4f1ea']],
  SE: ['rayas', 'Fika', 'Café con algo dulce y charla', [
    ['🥐', 'Kanelbulle', 'Bollo de canela'],
    ['🫐', 'Arándanos', 'Con todo'],
    ['🌲', 'Bosques', 'Y lagos sin fin']], ['#1f5fa8', '#f2c230']],
  NO: ['chevron', 'Friluftsliv', 'La vida al aire libre, haga el tiempo que haga', [
    ['🐟', 'Salmón', 'Ahumado'],
    ['⛰️', 'Fiordos', 'Agua y montaña'],
    ['🌌', 'Aurora boreal', 'Con suerte, en invierno']], ['#1e3a6e', '#f4f1ea']],
  IS: ['ondas', 'Þetta reddast', '«Todo saldrá bien», el lema islandés', [
    ['🌋', 'Volcanes', 'Paisajes de otro planeta'],
    ['♨️', 'Aguas termales', 'Al aire libre'],
    ['🌌', 'Aurora boreal', 'Bailando en el cielo']], ['#e9f1f2', '#1e3a6e']],
  MT: ['azulejo', 'Saħħa!', '«¡Salud!», en maltés', [
    ['🥟', 'Pastizzi', 'Hojaldre con ricotta'],
    ['⛵', 'Luzzu', 'Barcas de colores'],
    ['🌊', 'Calas', 'De agua transparente']], ['#efe9dd', '#8a3b2e', '#3f6f8f']],
  TR: ['zellige', 'Afiyet olsun', '«¡Que aproveche!», en turco', [
    ['🫖', 'Çay', 'Té en vasitos de tulipán'],
    ['🥙', 'Kebab', 'De mil maneras'],
    ['🍬', 'Lokum', 'Delicias turcas']], ['#f3ece0', '#1d6f8a', '#c8283c', '#3a9ad9']],
  MA: ['zellige', 'Shukran', '«Gracias», en árabe', [
    ['🍲', 'Tajín', 'A fuego lento'],
    ['🍵', 'Té a la menta', 'Servido desde lo alto'],
    ['🧺', 'Zocos', 'Regateando']]],
  EG: ['zellige', 'Inshallah', '«Si Dios quiere»', [
    ['🫘', 'Ful medames', 'Habas para desayunar'],
    ['🐪', 'Desierto', 'En camello'],
    ['⛵', 'El Nilo', 'En faluca']], ['#f3ece0', '#a0782d', '#1e3a6e', '#e0b54a']],
  JP: ['seigaiha', 'Itadakimasu', 'Lo que se dice antes de comer, para agradecer la comida', [
    ['🍣', 'Sushi', 'Pieza a pieza'],
    ['🍙', 'Onigiri', 'Del konbini'],
    ['♨️', 'Onsen', 'Baños termales']]],
  CN: ['celosia', 'Nǐ hǎo', '«Hola», en chino', [
    ['🥟', 'Dumplings', 'Al vapor'],
    ['🍵', 'Té', 'En cada comida'],
    ['🏯', 'Templos', 'Con farolillos rojos']]],
  TH: ['flores', 'Mai pen rai', '«No pasa nada»: la calma tailandesa', [
    ['🍜', 'Pad thai', 'Callejero'],
    ['🥭', 'Mango', 'Con arroz y coco'],
    ['🏝️', 'Playas', 'De agua turquesa']], ['#f6efdc', '#c8553d', '#e0b54a']],
  US: ['rayas', 'Road trip', 'Carretera, música y kilómetros por delante', [
    ['🍔', 'Hamburguesa', 'Con patatas y batido'],
    ['🥞', 'Tortitas', 'Con sirope para desayunar'],
    ['🚗', 'Carretera', 'Paisajes enormes']], ['#b3282d', '#f4f1ea', '#1e3a6e']],
  CA: ['chevron', 'Sorry!', 'Lo más canadiense que se puede decir', [
    ['🍟', 'Poutine', 'Patatas con queso y salsa'],
    ['🍁', 'Sirope de arce', 'Con todo'],
    ['🌲', 'Bosques', 'Y lagos enormes']], ['#c8283c', '#f4f1ea']],
  MX: ['papelPicado', '¡Órale!', '«¡Vale, venga, qué bien!»: sirve para todo', [
    ['🌮', 'Tacos', 'De todo tipo'],
    ['🥑', 'Guacamole', 'Recién hecho'],
    ['🎉', 'Fiestas', 'Con música y color']]],
  CU: ['rayas', '¿Qué volá?', '«¿Qué pasa?», el saludo cubano', [
    ['🍹', 'Mojito', 'Con ron'],
    ['🚗', 'Coches clásicos', 'De colores'],
    ['🎺', 'Son', 'En cada esquina']], ['#7fd1c7', '#f6b6c0', '#f6e3a1', '#9ec5f0']],
  AR: ['chevron', 'Che', 'La palabra argentina para todo', [
    ['🧉', 'Mate', 'Para compartir'],
    ['🥩', 'Asado', 'A la parrilla'],
    ['🥟', 'Empanadas', 'Al horno']], ['#6fa8dc', '#f4f1ea']],
  PE: ['rombos', 'Allillanchu?', '«¿Cómo estás?», en quechua', [
    ['🐟', 'Ceviche', 'Con leche de tigre'],
    ['🦙', 'Llamas', 'En los Andes'],
    ['🥔', 'Papas', 'Miles de variedades']], ['#c8283c', '#e0b54a']],
  BR: ['ondas', 'Tudo bem?', '«¿Todo bien?», en Brasil', [
    ['🍹', 'Caipirinha', 'Con cachaça'],
    ['🏖️', 'Playas', 'Interminables'],
    ['🥁', 'Samba', 'Para bailar']]],
  AU: ['ondas', 'No worries, mate', '«Tranquilo, colega»', [
    ['🏄', 'Surf', 'En playas enormes'],
    ['🔥', 'Barbacoa', 'En los parques'],
    ['🦘', 'Canguros', 'Por el campo']], ['#eaf3f6', '#1d6f8a']],
  IN: ['celosia', 'Namaste', '«Me inclino ante ti»: el saludo indio', [
    ['🍛', 'Curry', 'Con especias'],
    ['🫖', 'Masala chai', 'Té con especias y leche'],
    ['🕌', 'Palacios', 'Y templos']], ['#f3ece0', '#c8a06a']],
  ID: ['flores', 'Selamat jalan', '«Buen viaje», en indonesio', [
    ['🍛', 'Nasi goreng', 'Arroz frito'],
    ['🌾', 'Arrozales', 'En terrazas'],
    ['🛕', 'Templos', 'Con ofrendas de flores']], ['#f4efe4', '#e0533d', '#2f7a43']],
  VN: ['celosia', 'Xin chào', '«Hola», en vietnamita', [
    ['🍜', 'Phở', 'Para desayunar'],
    ['☕', 'Café', 'Con leche condensada'],
    ['🛵', 'Motos', 'Por todas partes']], ['#b3282d', '#e0b54a']],
  KR: ['celosia', 'Hwaiting!', '«¡Ánimo!», en coreano', [
    ['🥬', 'Kimchi', 'En todas las comidas'],
    ['🍖', 'Barbacoa coreana', 'En la mesa'],
    ['🍜', 'Ramyeon', 'Picante']], ['#1e3a6e', '#c8553d']],
  ZA: ['rayas', 'Lekker!', '«¡Qué bueno!», en afrikáans', [
    ['🍖', 'Braai', 'Barbacoa sudafricana'],
    ['🦁', 'Safari', 'Los cinco grandes'],
    ['🍷', 'Vino', 'De Stellenbosch']], ['#1b6f6a', '#e0b54a', '#c8553d', '#f4f1ea']],
  AE: ['zellige', 'Yalla!', '«¡Vamos!», en árabe', [
    ['☕', 'Café árabe', 'Con dátiles'],
    ['🏜️', 'Desierto', 'Dunas al atardecer'],
    ['🛍️', 'Zocos', 'De oro y especias']], ['#f3ece0', '#a0782d', '#1b6f6a', '#e0b54a']]
};

const INDICE = new Map(Object.entries(CIUDADES).map(([k, v]) => [normalizarTexto(k), [k, v]]));

/**
 * Lo típico de una escapada: { lugar, patron, colores, frase, significado, cosas: [[emoji, nombre, detalle]] }
 * o null si no se sabe (ni ciudad del catálogo ni país conocido).
 */
export function tipicoDe(e) {
  const s = selloDe(e);
  let lugar = null;
  let datos = null;
  if (s?.clave.startsWith('ciudad-')) {
    const x = INDICE.get(s.clave.slice(7));
    if (x) [lugar, datos] = x;
  }
  if (!datos) {
    const pais = String(e.paisCodigo || '').trim().toUpperCase();
    if (PAISES[pais]) {
      datos = PAISES[pais];
      lugar = nombrePais(pais);
    }
  }
  if (!datos) return null;
  const [patron, frase, significado, cosas, colores] = datos;
  return { lugar, patron, colores: colores || COLORES[patron], frase, significado, cosas };
}

/** Lo que se usa si no hay nada típico: una cenefa con el color del viaje. */
export const tipicoGenerico = (color) => ({
  lugar: null, patron: 'chevron', colores: [color, '#f4f1ea'],
  frase: 'Carpe diem', significado: 'Aprovechad cada día del viaje', cosas: []
});

// ----- Las cenefas ----------------------------------------------------------------------------

/** Números «al azar» pero siempre iguales para el mismo texto (mulberry32). */
function azar(texto) {
  let h = 2166136261;
  for (const ch of String(texto)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PATRONES = {
  azulejo(ctx, [f, a, b], x, y, w, h) {
    const t = Math.min(h, 46);
    for (let ty = y; ty < y + h; ty += t) {
      for (let tx = x; tx < x + w; tx += t) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(tx, ty, t, t);
        ctx.clip();
        ctx.fillStyle = f;
        ctx.fillRect(tx, ty, t, t);
        // Cuartos de círculo en las esquinas (forman flores al juntarse las baldosas).
        for (const [cx, cy] of [[tx, ty], [tx + t, ty], [tx, ty + t], [tx + t, ty + t]]) {
          ctx.fillStyle = a;
          ctx.beginPath(); ctx.arc(cx, cy, t * 0.34, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = f;
          ctx.beginPath(); ctx.arc(cx, cy, t * 0.22, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = b;
          ctx.beginPath(); ctx.arc(cx, cy, t * 0.12, 0, Math.PI * 2); ctx.fill();
        }
        // La flor del centro: cuatro pétalos y un rombo.
        const cx = tx + t / 2;
        const cy = ty + t / 2;
        ctx.fillStyle = b;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.ellipse(cx + Math.cos(k * Math.PI / 2) * t * 0.13, cy + Math.sin(k * Math.PI / 2) * t * 0.13,
            t * 0.1, t * 0.055, k * Math.PI / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = a;
        ctx.beginPath();
        ctx.moveTo(cx, cy - t * 0.07); ctx.lineTo(cx + t * 0.07, cy); ctx.lineTo(cx, cy + t * 0.07); ctx.lineTo(cx - t * 0.07, cy);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.13)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(tx, ty, t, t);
        ctx.restore();
      }
    }
  },

  trencadis(ctx, [lechada, ...colores], x, y, w, h, rnd) {
    ctx.fillStyle = lechada;
    ctx.fillRect(x, y, w, h);
    const p = 15;
    const cols = Math.ceil(w / p) + 1;
    const filas = Math.ceil(h / p) + 1;
    const pt = [];
    for (let j = 0; j <= filas; j++) {
      pt.push([]);
      for (let i = 0; i <= cols; i++) pt[j].push([x + i * p + (rnd() - 0.5) * p * 0.7, y + j * p + (rnd() - 0.5) * p * 0.7]);
    }
    for (let j = 0; j < filas; j++) {
      for (let i = 0; i < cols; i++) {
        const q = [pt[j][i], pt[j][i + 1], pt[j + 1][i + 1], pt[j + 1][i]];
        const c = [q.reduce((s, v) => s + v[0], 0) / 4, q.reduce((s, v) => s + v[1], 0) / 4];
        ctx.fillStyle = colores[Math.floor(rnd() * colores.length)];
        ctx.beginPath();
        q.forEach(([px, py], k) => {
          const nx = c[0] + (px - c[0]) * 0.82;
          const ny = c[1] + (py - c[1]) * 0.82;
          if (k) ctx.lineTo(nx, ny); else ctx.moveTo(nx, ny);
        });
        ctx.fill();
      }
    }
  },

  grecas(ctx, [f, a], x, y, w, h) {
    ctx.fillStyle = f;
    ctx.fillRect(x, y, w, h);
    const pad = h * 0.16;
    const g = (h - 2 * pad) / 4;
    ctx.strokeStyle = a;
    ctx.lineWidth = Math.max(1.4, g * 0.55);
    ctx.lineCap = 'square';
    ctx.beginPath();
    for (let ux = x; ux < x + w; ux += g * 5) {
      const P = (i, j) => [ux + i * g, y + pad + j * g];
      const puntos = [[0, 4], [0, 0], [3, 0], [3, 3], [1, 3], [1, 1], [2, 1], [2, 2]];
      puntos.forEach(([i, j], k) => {
        const [px, py] = P(i, j);
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      });
      ctx.moveTo(...P(0, 4));
      ctx.lineTo(...P(5, 4));
    }
    ctx.stroke();
  },

  zellige(ctx, [f, a, b, c], x, y, w, h) {
    ctx.fillStyle = f;
    ctx.fillRect(x, y, w, h);
    const t = Math.min(h, 44);
    for (let cy = y + t / 2; cy < y + h + t / 2; cy += t) {
      for (let cx = x + t / 2; cx < x + w + t / 2; cx += t) {
        ctx.fillStyle = a;
        for (const giro of [0, Math.PI / 4]) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(giro);
          ctx.fillRect(-t * 0.27, -t * 0.27, t * 0.54, t * 0.54);
          ctx.restore();
        }
        ctx.fillStyle = c || b;
        ctx.beginPath(); ctx.arc(cx, cy, t * 0.15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = b;
        ctx.save();
        ctx.translate(cx + t / 2, cy + t / 2);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-t * 0.08, -t * 0.08, t * 0.16, t * 0.16);
        ctx.restore();
      }
    }
  },

  seigaiha(ctx, [f, a, b], x, y, w, h) {
    ctx.fillStyle = f;
    ctx.fillRect(x, y, w, h);
    const r = Math.min(h, 48) / 2.2;
    let fila = 0;
    for (let cy = y; cy < y + h + r; cy += r / 2, fila++) {
      for (let cx = x + (fila % 2 ? r : 0); cx < x + w + r; cx += r * 2) {
        [1, 0.78, 0.56, 0.34].forEach((k, i) => {
          ctx.fillStyle = i % 2 ? f : (i === 0 ? a : b);
          ctx.beginPath(); ctx.arc(cx, cy, r * k, Math.PI, 0); ctx.fill();
        });
      }
    }
  },

  ondas(ctx, [f, a], x, y, w, h) {
    ctx.fillStyle = f;
    ctx.fillRect(x, y, w, h);
    const alto = Math.min(h, 46) / 2;
    const largo = alto * 2.4;
    ctx.fillStyle = a;
    for (let by = y - alto / 2; by < y + h; by += alto * 2) {
      ctx.beginPath();
      ctx.moveTo(x, by);
      for (let px = x; px <= x + w + 4; px += 4) ctx.lineTo(px, by + Math.sin((px - x) / largo * Math.PI * 2) * alto * 0.45);
      for (let px = x + w + 4; px >= x; px -= 4) ctx.lineTo(px, by + alto + Math.sin((px - x) / largo * Math.PI * 2) * alto * 0.45);
      ctx.fill();
    }
  },

  tartan(ctx, [a, b, c], x, y, w, h) {
    ctx.fillStyle = a;
    ctx.fillRect(x, y, w, h);
    const p = 30;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = b;
    for (let px = x; px < x + w; px += p) ctx.fillRect(px + 4, y, 8, h);
    for (let py = y; py < y + h; py += p) ctx.fillRect(x, py + 4, w, 8);
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = c;
    for (let px = x; px < x + w; px += p) ctx.fillRect(px + 20, y, 2, h);
    for (let py = y; py < y + h; py += p) ctx.fillRect(x, py + 20, w, 2);
    ctx.globalAlpha = 1;
  },

  rayas(ctx, colores, x, y, w, h) {
    const s = 16;
    for (let i = 0, px = x; px < x + w; px += s, i++) {
      ctx.fillStyle = colores[i % colores.length];
      ctx.fillRect(px, y, s, h);
    }
  },

  damero(ctx, [a, b], x, y, w, h) {
    const s = Math.max(8, Math.min(h, 46) / 3);
    for (let j = 0, py = y; py < y + h; py += s, j++) {
      for (let i = 0, px = x; px < x + w; px += s, i++) {
        ctx.fillStyle = (i + j) % 2 ? a : b;
        ctx.fillRect(px, py, s, s);
      }
    }
  },

  rombos(ctx, [f, a], x, y, w, h) {
    ctx.fillStyle = f;
    ctx.fillRect(x, y, w, h);
    const s = Math.min(h, 46) / 2;
    ctx.fillStyle = a;
    for (let j = 0, cy = y; cy < y + h + s; cy += s, j++) {
      for (let cx = x + (j % 2 ? s : 0); cx < x + w + s; cx += s * 2) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - s / 2); ctx.lineTo(cx + s, cy); ctx.lineTo(cx, cy + s / 2); ctx.lineTo(cx - s, cy);
        ctx.fill();
      }
    }
  },

  chevron(ctx, [a, b], x, y, w, h) {
    ctx.fillStyle = b;
    ctx.fillRect(x, y, w, h);
    const s = Math.min(h, 46) / 2.5;
    ctx.strokeStyle = a;
    ctx.lineWidth = s * 0.55;
    ctx.lineJoin = 'miter';
    for (let by = y - s; by < y + h + s; by += s * 1.6) {
      ctx.beginPath();
      for (let px = x - s, k = 0; px <= x + w + s; px += s, k++) {
        const py = by + (k % 2 ? s * 0.8 : 0);
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
  },

  celosia(ctx, [f, a], x, y, w, h) {
    ctx.fillStyle = f;
    ctx.fillRect(x, y, w, h);
    const t = Math.min(h, 46) / 2;
    ctx.strokeStyle = a;
    ctx.lineWidth = 1.6;
    for (let py = y; py < y + h; py += t) {
      for (let px = x; px < x + w; px += t) {
        ctx.strokeRect(px + 2, py + 2, t - 4, t - 4);
        ctx.beginPath();
        ctx.arc(px + t / 2, py + t / 2, t * 0.22, 0, Math.PI * 2);
        ctx.moveTo(px + 2, py + t / 2); ctx.lineTo(px + t * 0.28, py + t / 2);
        ctx.moveTo(px + t * 0.72, py + t / 2); ctx.lineTo(px + t - 2, py + t / 2);
        ctx.moveTo(px + t / 2, py + 2); ctx.lineTo(px + t / 2, py + t * 0.28);
        ctx.moveTo(px + t / 2, py + t * 0.72); ctx.lineTo(px + t / 2, py + t - 2);
        ctx.stroke();
      }
    }
  },

  flores(ctx, [f, a, b], x, y, w, h, rnd) {
    ctx.fillStyle = f;
    ctx.fillRect(x, y, w, h);
    const t = Math.min(h, 46);
    for (let py = y + t * 0.5; py < y + h + t * 0.3; py += t * 0.8) {
      for (let px = x + rnd() * t * 0.5; px < x + w + t * 0.3; px += t * 0.8 + rnd() * t * 0.3) {
        const r = t * (0.14 + rnd() * 0.06);
        const cy = py + (rnd() - 0.5) * t * 0.3;
        ctx.fillStyle = a;
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(px + Math.cos(ang) * r, cy + Math.sin(ang) * r, r * 0.75, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = b;
        ctx.beginPath(); ctx.arc(px, cy, r * 0.6, 0, Math.PI * 2); ctx.fill();
      }
    }
  },

  ladrillo(ctx, [a, b], x, y, w, h, rnd) {
    ctx.fillStyle = b;
    ctx.fillRect(x, y, w, h);
    const alto = Math.min(h, 46) / 3;
    const largo = alto * 2.4;
    for (let j = 0, py = y; py < y + h; py += alto, j++) {
      for (let px = x - (j % 2 ? largo / 2 : 0); px < x + w; px += largo) {
        ctx.fillStyle = a;
        ctx.globalAlpha = 0.78 + rnd() * 0.22;
        ctx.fillRect(px + 1, py + 1, largo - 2, alto - 2);
      }
    }
    ctx.globalAlpha = 1;
  },

  papelPicado(ctx, colores, x, y, w, h) {
    const s = Math.min(h, 46);
    ctx.strokeStyle = '#6f675e';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x + w, y + 3); ctx.stroke();
    for (let i = 0, px = x + 4; px < x + w; px += s * 0.78, i++) {
      ctx.fillStyle = colores[i % colores.length];
      ctx.beginPath();
      ctx.moveTo(px, y + 3);
      ctx.lineTo(px + s * 0.7, y + 3);
      ctx.lineTo(px + s * 0.7, y + s * 0.8);
      ctx.lineTo(px + s * 0.35, y + s * 0.95);
      ctx.lineTo(px, y + s * 0.8);
      ctx.fill();
      // Los recortes del papel.
      ctx.fillStyle = '#f6f2ec';
      ctx.beginPath(); ctx.arc(px + s * 0.35, y + s * 0.42, s * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(px + s * 0.12, y + s * 0.66, s * 0.08, s * 0.08);
      ctx.fillRect(px + s * 0.5, y + s * 0.66, s * 0.08, s * 0.08);
    }
  },

  tulipanes(ctx, [f, a, b], x, y, w, h) {
    ctx.fillStyle = f;
    ctx.fillRect(x, y, w, h);
    const t = Math.min(h, 46);
    for (let i = 0, px = x + t * 0.4; px < x + w; px += t * 0.55, i++) {
      const base = y + h - 2;
      const cima = y + t * 0.28 + (i % 2) * t * 0.1;
      ctx.strokeStyle = b;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, base); ctx.lineTo(px, cima + t * 0.2); ctx.stroke();
      ctx.fillStyle = b;
      ctx.beginPath(); ctx.ellipse(px + t * 0.08, base - t * 0.18, t * 0.05, t * 0.14, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i % 3 === 1 ? '#f2b53a' : (i % 3 === 2 ? '#d9468f' : a);
      ctx.beginPath();
      ctx.moveTo(px - t * 0.13, cima);
      ctx.lineTo(px - t * 0.065, cima + t * 0.07);
      ctx.lineTo(px, cima - t * 0.02);
      ctx.lineTo(px + t * 0.065, cima + t * 0.07);
      ctx.lineTo(px + t * 0.13, cima);
      ctx.quadraticCurveTo(px + t * 0.14, cima + t * 0.26, px, cima + t * 0.26);
      ctx.quadraticCurveTo(px - t * 0.14, cima + t * 0.26, px - t * 0.13, cima);
      ctx.fill();
    }
  }
};

/** Dibuja la cenefa `patron` llenando la caja (recortada a la caja). */
export function dibujarPatron(ctx, patron, colores, x, y, w, h, semillaTexto = patron) {
  const fn = PATRONES[patron] || PATRONES.chevron;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  fn(ctx, colores || COLORES[patron] || COLORES.chevron, x, y, w, h, azar(semillaTexto));
  ctx.restore();
}
