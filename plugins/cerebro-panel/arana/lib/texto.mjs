// Utilidades de texto para la araña: normalizar, tokenizar, stopwords es/en,
// raíces ligeras (stemming) y un diccionario chico de sinónimos.
// Todo es determinista y local: aquí no hay modelos ni red.

/** Minúsculas y sin acentos (ñ -> n). */
export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

const STOP_ES = `
creo digo dije verdad basicamente basico basica normal aja neta orale osea sea tipo onda chido ahorita

a al algo algun alguna algunas alguno algunos ante antes aqui asi aun aunque bien bueno cada casi como con contra cual
cuales cuando de del desde donde dos el ella ellas ello ellos en entonces entre era eran eres es esa esas ese eso esos
esta estaba estan estar estas este esto estos estoy fue fueron ha habia hace hacen hacer hacia han has hasta hay haz
hazlo hazme he hola igual la las le les lo los luego mas me mejor mi mia mio mis mucho muy nada ni no nos nosotros o
ok okay os otra otras otro otros para pero poco por porfa porque pues que quien se sea ser si sido sin sobre solo son
soy su sus tal tambien tan tanto te tengo tiene tienen toda todas todo todos tu tus un una unas uno unos usted va vale
vamos van voy ya yo
quiero quieres quisiera necesito necesitas puedes puedo podrias podria favor gracias oye mira dame dime ponme ayuda
ayudame ahora ahorita rato cosa cosas tipo parte vez veces manera forma tema ejemplo
usa usar usala usalo usando uso
revisa revisar revisalo arregla arreglar arreglalo crea crear agrega agregar pon poner cambia cambiar quita quitar
muestra mostrar checa checar explica explicame sabes falta nuevo nueva quede queda menos
aora tarde tardes noche hoy ayer manches cuento sincero honesto cuate nomas todavia siempre nunca alguien nadie
renombra renombrar
`;
// Fila de arriba: palabras de charla que se colaban como tema (clase: palabras genéricas que coinciden por accidente).
// "tarde/tardes" (de la tarde) compartía raíz con "tarda" (lento); "cuento" (te cuento) con "cuenta".

const STOP_EN = `
a an and any are as at be been but by can could did do does for from had has have how i if in into is it its just
me my no not of on or our out please so some than that the their them then there these they this to too up use used
using was we were what when where which who why will with would you your
`;

export const STOPWORDS = new Set((STOP_ES + ' ' + STOP_EN).split(/\s+/).filter(Boolean));

// Verbos de decisión y de acción genérica ("¿me conviene cerrar la anterior?", "meter una nueva", "qué es mejor"):
// no son stopwords porque a veces sí dicen algo ("cierra la sesión"), pero no son un tema. Puntúan poco y no
// cuentan como concepto. Caso real: en un chat de trading, "conviene… cerrar… decidido" trajo servidores-mcp-propios
// y cloudflare-gratis-decisiones solo porque sus descripciones dicen "Decidir si conviene…".
// Clase: palabras genéricas de charla que coinciden por accidente.
const GENERICAS_TXT = `conviene convenga convendria conveniente convenir decidir decide decidi decidido decidimos decision decisiones
mejor peor cerrar cierra cierro cerrarla abrir abre abro abrirlo meter mete meterle metemos poner pone pongo ponerle dejar dejo deja
dejarlo seguir sigue seguimos viejo vieja viejos anterior anteriores primero primera elegir elige opcion opciones`;

let cacheGenericas = null;
/** Raíces de palabras que no hacen tema por sí solas (puntúan poco y no cuentan como concepto). */
export function genericas() {
  if (!cacheGenericas) cacheGenericas = new Set(GENERICAS_TXT.split(/\s+/).filter(Boolean).map((p) => raiz(p)));
  return cacheGenericas;
}

// Sufijos que se quitan, del más largo al más corto. La raíz que queda debe tener al menos 3 letras.
const SUFIJOS = [
  'amientos', 'imientos', 'amiento', 'imiento', 'aciones', 'adores', 'adoras', 'idades', 'mente', 'acion', 'adora',
  'ables', 'ibles', 'istas', 'ments', 'ador', 'idad', 'able', 'ible', 'ista', 'ando', 'endo', 'aron', 'eron', 'aban',
  'arse', 'erse', 'irse', 'adas', 'ados', 'idas', 'idos', 'itud', 'ment', 'ada', 'ado', 'ida', 'ido', 'ing', 'ar',
  'er', 'ir', 'ed', 'ly', 'a', 'o', 'e',
];

// Terminaciones verbales de nosotros/tú en pasado ("trabajamos", "hicimos", "pasaste"): se quitan antes que el plural,
// si no "gastemos" quedaba "gastemo" y no juntaba con "gastar". Clase: charla larga (el tema descrito con verbos).
const VERBALES = ['ariamos', 'eriamos', 'iriamos', 'aremos', 'eremos', 'iremos', 'abamos', 'ibamos', 'amos', 'emos', 'imos', 'aste', 'iste'];

const cacheRaices = new Map();

/** Raíz ligera compartida para español e inglés (no es lingüística fina: solo junta variantes). */
export function raiz(token) {
  const previa = cacheRaices.get(token);
  if (previa !== undefined) return previa;
  let t = token;
  if (t.length > 3 && !/\d/.test(t)) {
    const verbal = VERBALES.find((s) => t.length - s.length >= 3 && t.endsWith(s));
    if (verbal) t = t.slice(0, -verbal.length);
    // 1) plural
    else if (t.length >= 6 && /[^aeiou]es$/.test(t)) t = t.slice(0, -2);
    else if (t.length === 5 && /[dlnrz]es$/.test(t)) t = t.slice(0, -2);
    else if (t.length >= 4 && t.endsWith('s') && !/(ss|us|is)$/.test(t)) t = t.slice(0, -1);
    // 2) un sufijo (una sola vocal final solo se quita si quedan 4 letras o más: "pago" no es "pages")
    for (const s of SUFIJOS) {
      const minimo = s.length === 1 ? 4 : 3;
      if (t.length - s.length >= minimo && t.endsWith(s)) {
        t = t.slice(0, -s.length);
        break;
      }
    }
    // 3) consonante doble al final ("debugg" -> "debug") y terminación -i de verbos ("copi" se queda)
    if (t.length > 3 && /([b-df-hj-np-tv-z])\1$/.test(t)) t = t.slice(0, -1);
    // 4) ortografía de la conjugación: "publiqué" -> "public" (como "publicar"), "pagué" -> "pag", "busque" -> "busc".
    // Clase: charla larga (el usuario conjuga; la descripción dice el infinitivo).
    if (t.length > 4 && t.endsWith('qu')) t = t.slice(0, -2) + 'c';
    else if (t.length > 4 && t.endsWith('gu')) t = t.slice(0, -1);
  }
  cacheRaices.set(token, t);
  return t;
}

/** Parte un texto en palabras normalizadas (sin filtrar). */
export function tokenizar(texto) {
  return normalizar(texto).split(/[^a-z0-9]+/).filter(Boolean);
}

/** Palabras útiles de un texto, ya en raíz: sin stopwords, sin números sueltos, sin letras sueltas. */
// "copia/copias" como sustantivo (copias de documentación, copia de seguridad, copias locales) no es
// "copiar" operaciones: se reescribe a respaldo/espejo antes de sacar raíces, para que no jale copy trading.
const COPIA_SUSTANTIVO = /\bcopias?\s+(locales?|de\s+(seguridad|respaldo|documentacion|docs|archivos?|datos|la|las|los|mis?|tus?|sus?|el))\b/g;

// Frases hechas de la charla que no dicen tema ("te cuento", "me di cuenta", "la vez pasada", "en base a"):
// se borran antes de sacar palabras. Clase: palabras genéricas ("cuenta" jalaba skills de cuentas de Amazon/trading).
const FRASES_CHARLA = /\b(te cuento|(me|te|se|nos|le) (di|dio|dimos|diste|doy|dan|das|daba) cuenta|dar(me|te|se|nos)? cuenta|tomar en cuenta|la vez pasada|cada (vez|rato)|a cada rato|hace (un )?rato|no manches|la neta|ya que estamos|nada que ver|tiene que ver|en base a|lo que pasa es que|(me|te|nos|le|les) (paso|pasaron|pasaste|pasa))\b/g;
// "base de datos" es un solo concepto: suelto, "base" jalaba evm-y-base y "datos" medio catálogo. Clase: palabra de dos sentidos.
const BASE_DE_DATOS = /\bbases? de datos\b/g;

// Clase: pedir que se conteste o se le escriba a alguien sin nombrar "cliente" ni "proveedor" ("checa mi Gmail y
// contesta los que tengas que contestar"). El verbo llega conjugado o con "-le" pegado y el canal con su marca:
// se reescriben a "responder" y "correo", que es como lo dicen las descripciones.
const CONTESTAR = /\b(contest(ar|a|as|an|e|en|o|amos|aste|ando)?|respond(er|e|es|en|a|an|o|emos|iendo)?|escrib(e|ir|a)|mand(a|ar|e)|avis(a|ar|e))(me|se)?(l[eo]s?)\b|\bcontest(ar|a|as|an|e|en|o|amos|aste|ando)\b/g;
const CANAL_CORREO = /\b(e-?mails?|mails)\b/g;
// El buzón de la persona ("revisa el Gmail", "checa mi correo") no es infraestructura de correo: se marca con
// "buzon" para que la palabra "correo" no jale skills de enviar correo desde código (ver SENTIDOS).
// Clase: palabra de dos sentidos.
const BUZON = /\b(gmail|outlook|hotmail|inbox|bandeja de entrada|(mi|mis|tu|tus) (correos?|e-?mails?|mails?))\b/g;

/** Palabras útiles de un texto sin sacar raíz (después de reescribir frases y quitar stopwords). */
export function palabras(texto) {
  texto = normalizar(texto).replace(COPIA_SUSTANTIVO, 'respaldo espejo $1').replace(BASE_DE_DATOS, 'database').replace(FRASES_CHARLA, ' ').replace(CONTESTAR, 'responder').replace(BUZON, 'correo buzon').replace(CANAL_CORREO, 'correo');
  const salida = [];
  for (const t of tokenizar(texto)) {
    if (t.length < 2 || STOPWORDS.has(t) || /^\d+$/.test(t)) continue;
    salida.push(t);
  }
  return salida;
}

export function terminos(texto) {
  return palabras(texto).map(raiz);
}

// Grupos de palabras que este usuario usa como equivalentes. Una palabra de un grupo
// también busca (con menos peso) las demás del mismo grupo.
const GRUPOS = [
  'lento lenta lentitud tarda tardar tardando demora demorar retraso lag latencia rendimiento performance optimizar rapido rapida velocidad slow fast speed tiempo',
  'swap swaps intercambio intercambiar comprar compra compras vender venta buy sell trade tradear quote cotizacion',
  'deploy desplegar despliegue publicar subir sube subelo subo produccion lanzar release',
  'copiar copia copias copy copytrading trader seguir tracker detectar deteccion',
  'roblox luau studio rojo',
  'landing pagina sitio website page web',
  'token tokens contexto context compactar compact',
  'test tests prueba pruebas probar testing vitest pytest',
  'error errores bug bugs falla fallo fallando crash truena trono rompe roto debug debugging depurar',
  // sin "datos/data": eran demasiado comunes ("datos de mercado", "datos on-chain") y "base de datos" de pasada
  // jalaba la skill de bases de datos (clase: palabra de dos sentidos).
  'database db bd sql sqlite postgres tabla tablas esquema esquemas',
  'billetera billeteras wallet wallets cartera phantom',
  'memecoin memecoins shitcoin pump rug',
  'pago pagos cobro cobros cobrar suscripcion suscripciones stripe mercadopago payment checkout',
  'miniatura miniaturas thumbnail thumbnails portada capsula icono banner',
  'logo logos marca branding favicon',
  'imagen imagenes foto fotos image png webp',
  'video videos clip clips ffmpeg',
  'juego juegos game games jugar gameplay',
  'servidor servidores server vps',
  'minecraft bedrock',
  'wifi router red internet network lan',
  'respaldo respaldos respaldar backup backups restaurar',
  'contrasena contrasenas password passwords 2fa hackearon hackeo',
  'secreto secretos secret secrets apikey llave llaves credencial credenciales env',
  'git commit commits rama branch revert github',
  'cv curriculum empleo vacante entrevista', // sin "trabajo": "cada vez que trabajamos" no es buscar empleo
  'sat rfc impuestos factura cfdi tramite tramites',
  'estudiar examen tarea escuela aprender clase',
  'dinero presupuesto gastos ahorro finanzas',
  'app apps aplicacion movil iphone android expo', // sin "celular": "que me avise al celular" no es hacer una app
  'escritorio desktop tauri electron exe',
  'extension extensiones chrome navegador browser',
  'whatsapp telegram chatbot chatbots mensajes',
  'ia ai llm llms inteligencia',
  'scraping scraper scrapear crawl crawler',
  'docker contenedor contenedores container compose',
  'python pip venv uv',
  'typescript ts node nodejs javascript js',
  'react next nextjs frontend componente componentes',
  'api apis endpoint endpoints rest',
  'webhook webhooks',
  'seo google buscadores posicionamiento',
  'diseno design ui ux interfaz pantalla pantallas dashboard',
  'contenido tiktok reels shorts post posts redes',
  'idea ideas validar negocio producto',
  'hyprland monitor monitores fish pacman arch cachyos linux',
  'systemd servicio servicios daemon demonio',
  'dominio tunnel tunel cloudflared dns ssl https',
  'cloudflare workers worker pages wrangler',
  'solana sol lamports spl',
  'evm ethereum eth',
  'contrato contratos solidity',
  'senal senales backtest backtesting estrategia',
  'entrenar entrenamiento dataset lightgbm xgboost',
  'obsidian notas boveda',
  'plan planear planea planeacion planning brainstorm brainstorming',
  'refactor refactorizar limpiar reescribir legacy heredado',
  'seguridad security vulnerabilidad vulnerabilidades exploit trampas cheat',
  'steam wishlist wishlists',
  'godot gdscript',
  'blender lowpoly 3d mesh',
  'excel xlsx spreadsheet hoja',
  'word docx',
  'powerpoint pptx presentacion diapositivas slides',
  'pdf pdfs',
  'review revision pr pullrequest',
  'transaccion transacciones transaction transactions tx txs',
  // Cómo lo dice el usuario en charla (clase: charla larga que describe el tema sin la palabra clave de la skill).
  'compu computadora pc laptop minipc',
  'lana varo dinero guardadito ahorros ahorrar',
  'deshacer revertir undo revert rollback',
  'caer cae caiga caido cayo caen tumbo uptime',
  'queja quejas reclamo reclamos reclamar enojado enojados',
  'devolver devolucion devoluciones reembolso reembolsos refund',
  'caro barato barata descuento rebaja regatear',
  'empleado empleados trabajador trabajadores ayudante contratar contratacion',
  'freelance freelancer freelancers workana fiverr upwork',
  'publicidad promocion promocionar difusion marketing',
  'traducir traduccion localizacion idioma idiomas ingles',
  'extranjero exterior internacional exportar',
  'comprimir compresion pesan pesado ligera ligeras',
  'ubicacion gps exif metadatos',
  'correo correos email mail',
  'bloqueen bloquear bloqueo bloqueos banean ban',
  'guardar guardado partida progreso',
  'retencion regresan vuelven volver aburren aburrido',
  'deseos festival nextfest',
  'driver drivers controlador nvidia',
  'recuperar recupero restore',
  'prendido encendido always',
  'logs log bitacora journalctl',
  'xbox playstation consola consolas crossplay',
  'pedacito pedacitos recorte recortes',
  'repasar repaso ejercicios',
  'cta boton conversion convierte',
  'externamente externally managed administrado',
];

// Alias de una sola dirección: lo que este usuario casi siempre necesita cuando menciona la palabra de la izquierda.
const ALIAS = {
  'copiar copia copias copy copytrading': 'helius envio enviar',
  'prenda prender arranque arrancar reinicie reiniciar': 'systemd servicio',
  'cae caiga caido tumba': 'reconexion error',
};

// Palabras de dos sentidos (clase: palabra con dos significados que elegía la skill equivocada).
// [palabra, pistas del OTRO sentido, skills (id o prefijo) que pierden la palabra, pistas del sentido de esas skills].
// Si el mensaje (o la conversación) trae una pista del otro sentido y ninguna del propio, la palabra no cuenta
// para esas skills: "márcalo en rojo… amarillo" no es la herramienta Rojo; "las tx no aterrizan (landing)" no es una landing.
const SENTIDOS = [
  ['rojo', 'color colores amarillo verde azul gris pinta pintar pinte marca marcar semaforo fondo boton alerta', 'cerebro-juegos:roblox-en-linux-con-rojo cerebro-roblox:', 'roblox studio luau rokit wally sincronizar'],
  // "Roblox" solo no pide la skill de trabajar en Linux con Rojo: si habla del juego (mapa, cámara, jugadores), gana la de ese tema.
  ['roblox', 'mapa camara jugador jugadores monstruo celular celulares tactil tactiles mando lag actualizacion publicar iluminacion animacion voces sala lobby retencion', 'cerebro-juegos:roblox-en-linux-con-rojo', 'linux rojo vinegar sincronizar git rokit wally selene stylua instalar'],
  ['uv', 'blender malla textura texturas retopologia escultura unwrap costuras', 'cerebro-codigo:python-moderno-uv', 'python pip venv pyproject paquete'],
  ['studio', 'linux vinegar wine abre instalar instala', 'cerebro-roblox:', 'mcp playtest captura consola prueba probar mapa'],
  ['audio', 'clip clips video videos normaliza normalizar ffmpeg podcast', 'cerebro-roblox:', 'roblox juego jugadores monstruo'],
  ['terror', 'pelicula peliculas serie series libro cine netflix', 'cerebro-roblox:', 'roblox juego monstruo sustos mapa'],
  // "Terror" narrado o escrito es un cuento, no el juego; "animación" y "subtítulos" cambian según sea video o juego.
  ['terror', 'escribe escribir cuento narrar narrada narrarlo relato', 'cerebro-roblox:', 'roblox juego monstruo sustos mapa'],
  ['animacion', 'video videos motion graphics', 'cerebro-roblox: cerebro-blender-realista:', 'roblox juego blender personaje monstruo'],
  ['animacion', 'roblox blender juego monstruo', 'cerebro-video:', 'video videos motion graphics'],
  ['subtitulos', 'roblox juego camara', 'cerebro-video: cerebro-negocio:', 'video videos reel tiktok'],
  ['subtitulos', 'ffmpeg vertical whisper quemar clip clips', 'cerebro-video:', 'escenas guion storyboard diapositivas'],
  ['video', 'ffmpeg vertical horizontal clip clips tarjeta driver nvidia grafica', 'cerebro-video:', 'historia guion escenas storyboard animado'],
  ['landing', 'tx transaccion transacciones aterriza aterrizan aterrizar confirma confirman bundle jito priority congestion', 'cerebro-web:landing-que-convierte', 'pagina ventas cta hero conversion visitas curso'],
  ['token', 'holders holder freeze mint rug memecoin memecoins comprar compro compra precio desbloqueo desbloqueos tokenomics wallet billetera liquidez pump spl', 'cerebro-base:ahorrar-tokens', 'contexto sesion limite compact compactar consumo claude gastando'],
  ['token', 'contexto sesion limite compact compactar consumo claude', 'cerebro-solana: cerebro-cripto: cerebro-trading:', 'holders mint wallet solana memecoin precio comprar spl'],
  ['marca', 'impi registrar registro registrarla patente', 'cerebro-diseno:branding-y-logos', 'logo logos colores tipografia favicon paleta'],
  ['red', 'sociales publicar publico post posts seguidores tiktok instagram facebook reels contenido', 'cerebro-casa:wifi-y-red-domestica cerebro-linux:homelab-y-red cerebro-base:red-de-seguridad-git', 'wifi router internet modem lan cable'],
  ['red', 'wifi router internet modem casa conexion desconecta focos ip lan', 'cerebro-negocio:contenido-para-redes cerebro-base:red-de-seguridad-git', 'publicar post tiktok reels seguidores sociales'],
  ['flujo', 'billetera wallet wallets onchain cartera token tokens dinero', 'cerebro-empresa:finanzas-del-negocio', 'efectivo negocio semanas'],
  ['pantalla', 'segunda segundo negra negro monitor monitores hdmi driver nvidia hyprland', 'cerebro-diseno:ui-ux-basico cerebro-roblox:roblox-ui', 'usabilidad dashboard botones diseno ux'],
  ['operacion', 'stop short long apalancamiento trade trades entrada take profit bitcoin btc velas futuros trading', 'cerebro-empresa:operaciones-y-procesos', 'proceso procesos sop almacen equipo checklist'],
  ['modelo', '3d blender malla mesh low poly textura fbx cofre espada', 'cerebro-ia:', 'entrenar llm ollama'],
  ['modelo', 'entrenar entrenamiento senales features sobreajusta walk forward dataset', 'cerebro-diseno:blender-low-poly-roblox cerebro-ia:modelos-locales', 'blender ollama vram gguf'],
  ['servidor', 'mcp claude herramientas tools', 'cerebro-linux:minecraft-bedrock-servidor cerebro-casa:servidor-multimedia cerebro-linux:homelab-y-red', 'minecraft bedrock jellyfin plex mundo'],
  ['volumen', 'audio clip clips video sonido bajito', 'cerebro-trading:analisis-tecnico-y-volumen', 'grafica velas vwap trading soporte'],
  ['vela', 'aromaticas aromatica vender amazon producto cera', 'cerebro-trading:', 'ohlcv grafica trading btc precio'],
  // La tienda propia (catálogo, pedidos) no es App Store ni Google Play; mandar un pedido o un mensaje no es una transacción.
  ['tienda', 'pedido pedidos catalogo mayoreo menudeo producto productos proveedor proveedores cliente clientes whatsapp publicidad local inventario existencias', 'cerebro-apps:publicar-en-tiendas', 'app apps aplicacion play store appstore android ios iphone google apple'],
  ['publicar', 'video videos reel reels carrusel pagina catalogo voz narracion instagram facebook', 'cerebro-apps:publicar-en-tiendas', 'app apps aplicacion play store appstore android ios iphone google apple'],
  ['enviar', 'pedido pedidos whatsapp mensaje mensajes correo paqueteria paquete cliente datos comprobante direccion', 'cerebro-solana: cerebro-amazon:amazon-fba-inventario', 'solana wallet transaccion transacciones firma jito helius amazon fba fnsku bodega swap'],
  ['mandar', 'pedido pedidos whatsapp mensaje mensajes correo cliente datos comprobante direccion', 'cerebro-solana: cerebro-amazon:amazon-fba-inventario', 'solana wallet transaccion transacciones amazon fba fnsku bodega'],
  ['marca', 'tapar tapas visible visibles foto fotos falso parecido imitacion', 'cerebro-amazon:amazon-marca-y-cuenta', 'amazon registry impi registrar brand'],
  ['tienda', 'roblox robux juego gamepass', 'cerebro-negocio:tienda-online-y-productos cerebro-apps:publicar-en-tiendas', 'shopify dropshipping'],
  ['migracion', 'pump pumpfun pumpswap token memecoin', 'cerebro-web:base-de-datos-practica', 'tabla tablas esquema sql'],
  ['migracion', 'tabla tablas indice esquema sql columna usuarios', 'cerebro-solana:', 'pump token'],
  ['contrato', 'arrendamiento firmar firmarlo clausulas clausula cliente socio nda renta local', 'cerebro-cripto:', 'solidity ethereum evm'],
  ['contrato', 'solidity ethereum desplegar desplegarlo deploy reentrancy erc20 evm foundry', 'cerebro-empresa:legal-y-contratos', 'arrendamiento clausulas nda'],
  ['puerto', 'serial usb esp32 flashear flashearlo', 'cerebro-linux:', 'router firewall abrir'],
  ['copiar', 'disco respaldo respaldar recuperar carpeta archivos guardado', 'cerebro-solana:', 'trader compras wallet trades'],
  ['lista', 'funcion ordenar ordene ordena array arreglo codigo python javascript elementos tareas pendientes compras super', 'cerebro-amazon:amazon-listing cerebro-negocio:validar-idea', 'amazon titulo vinetas bullets asin producto espera idea validar'],
  ['chat', 'claude sesion sesiones conversacion conversaciones monitorea monitorear monitoreando monitoreo nuevo otro panel transcript', 'cerebro-empresa:comunicacion-profesional cerebro-ia:chatbots-whatsapp-telegram cerebro-empresa:atencion-al-cliente', 'cliente clientes comprador compradores proveedor proveedores whatsapp telegram bot responder soporte'],
  ['monitoreando', 'chat chats conversacion conversaciones claude sesion transcript', 'cerebro-base:deploy-y-monitoreo', 'deploy produccion servidor uptime caido sitio app alertas'],
  ['monitorea', 'chat chats conversacion conversaciones claude sesion transcript', 'cerebro-base:deploy-y-monitoreo', 'deploy produccion servidor uptime caido sitio app alertas'],
  ['correo', 'buzon responder', 'cloudflare:cloudflare-email-service cerebro-codigo:apis-y-webhooks cerebro-ia:automatizaciones-n8n', 'cloudflare worker dominio dns smtp routing transaccional transaccionales api webhook n8n'],
  ['indeciso', 'hijo hija hermano hermana amigo amiga novia novio carrera coche casa ropa regalo estudiar escuela', 'cerebro-trading:decidir-una-operacion', 'trade operacion entro stop short long veredicto'],
  ['cerrar', 'panel telarana ventana', 'cerebro-base:cierre-de-sesion', 'sesion pendientes manana guarda'],
];

let listaSentidos = null;

/** Las palabras de dos sentidos ya en raíz: [{ palabra, otro: Set, propias: Set, skills: [prefijos] }]. */
export function sentidos() {
  if (listaSentidos) return listaSentidos;
  const raices = (s) => new Set(s.split(/\s+/).filter(Boolean).map((p) => raiz(normalizar(p))));
  listaSentidos = SENTIDOS.map(([palabra, otro, skills, propias]) => ({
    palabra: raiz(normalizar(palabra)), otro: raices(otro), propias: raices(propias), skills: skills.split(/\s+/).filter(Boolean),
  }));
  return listaSentidos;
}

let mapaSinonimos = null;

/** Mapa raíz -> conjunto de raíces equivalentes (sin incluirse a sí misma). */
export function sinonimos() {
  if (mapaSinonimos) return mapaSinonimos;
  mapaSinonimos = new Map();
  for (const linea of GRUPOS) {
    const raices = [...new Set(linea.split(/\s+/).filter(Boolean).map((p) => raiz(normalizar(p))))];
    for (const r of raices) {
      let conjunto = mapaSinonimos.get(r);
      if (!conjunto) mapaSinonimos.set(r, (conjunto = new Set()));
      for (const otra of raices) if (otra !== r) conjunto.add(otra);
    }
  }
  return mapaSinonimos;
}

let mapaAlias = null;

/** Mapa raíz -> raíces que casi siempre acompañan a esa palabra para este usuario (una sola dirección). */
export function alias() {
  if (mapaAlias) return mapaAlias;
  mapaAlias = new Map();
  for (const [origenes, destinos] of Object.entries(ALIAS)) {
    const extra = destinos.split(/\s+/).map((p) => raiz(normalizar(p)));
    for (const o of origenes.split(/\s+/)) {
      const r = raiz(normalizar(o));
      let conjunto = mapaAlias.get(r);
      if (!conjunto) mapaAlias.set(r, (conjunto = new Set()));
      for (const e of extra) if (e !== r) conjunto.add(e);
    }
  }
  return mapaAlias;
}

/** Recorta un texto a `max` caracteres con puntos suspensivos; colapsa espacios. */
export function recortar(texto, max) {
  const t = String(texto ?? '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : t.slice(0, Math.max(0, max - 1)).trimEnd() + '…';
}

/** Primera idea de una descripción (antes de " - ", ":" largo o el primer punto), recortada. */
export function descCorta(desc, max = 90) {
  let t = String(desc ?? '').replace(/\s+/g, ' ').trim();
  const cortes = [t.indexOf(' - '), t.indexOf(' — '), t.search(/\. [A-ZÁÉÍÓÚÑ]/)].filter((i) => i >= 12);
  if (cortes.length) t = t.slice(0, Math.min(...cortes));
  return recortar(t.replace(/[.;,:]$/, ''), max);
}
