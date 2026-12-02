// Recomendador de skills sin IA: BM25 sobre nombre + descripción + plugin, con sinónimos.
// Elige por palabras, no entiende; por eso existe un umbral (para callar cuando no hay
// coincidencia clara) y `buscar` (sin umbral) para cuando Claude quiere preguntar.
import { terminos, palabras, raiz, sinonimos, alias, genericas, sentidos } from './texto.mjs';
import { factorDe } from './aprendizaje.mjs';

const K1 = 1.2;
const B = 0.6;
const PESO_SINONIMO = 0.5;
const PESO_ALIAS = 0.85;
const RESTO_SINONIMOS = 0.3; // fracción que suman los sinónimos de una palabra después del mejor
const PESO_GENERICA = 0.3; // verbos de decisión/acción ("conviene", "cerrar", "meter"): puntúan poco y no hacen concepto
const PESO_TEMA_PLUGIN = 1.6; // la palabra del tema del plugin ("trading") escrita tal cual
const MIN_TYPO = 6; // solo se corrigen palabras de 6 letras o más (las cortas tienen demasiados vecinos)
const ESCALA = 7; // puntaje = 1 - exp(-bm25 / ESCALA)
export const UMBRAL = 0.6;
const RELATIVO = 0.72; // una sugerida debe llegar al menos a esta fracción de la mejor
const CASTIGO_APAGADA = 0.85; // en modo completo una skill apagada debe ganar por más margen
// Mensajes largos (charla, explicaciones): por puro azar comparten palabras con muchas skills.
// Ahí solo cuenta si dos conceptos distintos aparecen cerca uno del otro (la intención va junta).
export const LARGO = 12; // términos distintos a partir de los cuales un mensaje es "largo"
const CASI_EMPATE = 0.97; // en charla larga, la 2.ª sugerencia de otro plugin debe llegar a esta fracción de la 1.ª
export const UMBRAL_LARGO = 0.85; // puntaje mínimo en mensajes largos
const UMBRAL_LARGO_REGADO = 0.8; // charla larga con 3+ conceptos regados (sin dos juntos); ver casos-arana.json
// Nombres de plugin que son palabras comunes: nombrarlas en una charla no dice que se quiera ese plugin.
const TEMA_GENERICO = new Set(terminos('base skills skill panel web codigo code apps app vida casa ia dev plugin plugins document documentos setup management official tools negocio empresa diseno guardia juegos linux review report session creator simplifier feature security guidance frontend design server api'));
const UMBRAL_TEMA = 0.5; // puntaje mínimo cuando el mensaje nombra el tema del plugin
const UMBRAL_SEGUIMIENTO = 0.4; // puntaje mínimo de una skill del tema de la conversación (ver casos de continuidad)
const MIN_HISTORIA = 12; // términos previos necesarios para juzgar si un tema es nuevo en la conversación
const DISTINTIVO = 0.03; // una palabra es distintiva si aparece en ≤ 3% de las skills (mínimo 3)
const VENTANA = 6; // posiciones (términos) dentro de las que dos conceptos cuentan como cercanos
// Respuestas cortas que confirman algo ("sí, súbela", "ok dale", "está bien google"): una palabra suelta no basta.
const RESPUESTA = /^\s*(s[ií]|ok(ay)?|dale|va|vale|sale|listo|ya|est[aá] ?bien|perfecto|claro|de acuerdo|bueno|correcto|exacto|eso)(?=[\s,.;:!¡?¿]|$)/i; // sin \b: con acentos no marca frontera

function pesosDe(skill, prefijo) {
  if (skill.terminos) return skill.terminos;
  const t = {};
  const sumar = (texto, peso) => {
    for (const r of terminos(texto)) t[r] = (t[r] ?? 0) + peso;
  };
  sumar(skill.nombre ?? '', 3);
  if (prefijo) sumar(prefijo, 1);
  sumar(skill.desc ?? '', 1);
  return t;
}

/** Aplana el índice y calcula las estadísticas del corpus (se guarda en el propio objeto para no repetir). */
function corpus(indice) {
  if (indice && indice.__corpus) return indice.__corpus;
  const docs = [];
  const df = new Map();
  let total = 0;
  for (const p of indice?.plugins ?? []) {
    const esSuelto = p.nombre === 'personales' || p.nombre === 'proyecto';
    for (const s of p.skills ?? []) {
      const pesos = pesosDe(s, esSuelto ? '' : p.nombre);
      let largo = 0;
      for (const [t, w] of Object.entries(pesos)) {
        largo += w;
        df.set(t, (df.get(t) ?? 0) + 1);
      }
      total += largo;
      docs.push({
        id: s.id,
        nombre: s.nombre,
        desc: s.desc ?? '',
        activo: p.activo !== false,
        manual: s.manual === true,
        suspendida: s.suspendida === true,
        plugin: p.nombre,
        clavePlugin: p.clave ?? p.nombre,
        extras: p.extras ?? null,
        ruta: s.ruta ?? null,
        enNombre: new Set(terminos(s.nombre ?? '')),
        tema: new Set([...terminos(s.nombre ?? ''), ...terminos(String(p.nombre ?? '').replace(/^cerebro-/, ''))]),
        temaPlugin: new Set(terminos(String(p.nombre ?? '').replace(/^cerebro-/, '')).filter((t) => !TEMA_GENERICO.has(t))),
        // la palabra tal cual ("trading"): "trader" comparte raíz pero no nombra el tema
        temaPluginCrudo: palabras(String(p.nombre ?? '').replace(/^cerebro-/, '')).filter((w) => !TEMA_GENERICO.has(raiz(w))),
        pesos,
        largo,
      });
    }
  }
  // Vocabulario crudo de las skills (palabras de 6+ letras) por primera letra, para corregir faltas de dedo y dictado.
  const vocab = new Map();
  for (const d of docs) {
    for (const w of palabras(`${d.nombre ?? ''} ${d.desc}`)) {
      if (w.length < MIN_TYPO - 1 || /\d/.test(w)) continue;
      const k = clave(w)[0];
      let s = vocab.get(k);
      if (!s) vocab.set(k, (s = new Set()));
      s.add(w);
    }
  }
  const c = { docs, df, n: docs.length, medio: docs.length ? total / docs.length : 1, vocab, correcciones: new Map() };
  if (indice && typeof indice === 'object') Object.defineProperty(indice, '__corpus', { value: c, enumerable: false });
  return c;
}

// ---- Faltas de ortografía y de dictado (clase: charla larga con faltas, "apalancamieto", "proporsional", "lebante")
/** Clave fonética del español de México: s/c/z, b/v, y/ll, h muda y qu/c/k suenan igual. */
function clave(w) {
  return w.replace(/h/g, '').replace(/qu/g, 'k').replace(/c([ei])/g, 's$1').replace(/z/g, 's').replace(/c/g, 'k').replace(/v/g, 'b').replace(/ll/g, 'y');
}

/** Distancia de edición (con transposición) acotada: devuelve max+1 en cuanto se pasa. */
function distancia(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    let minFila = i;
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, fila[j - 1] + 1, prev[j - 1] + costo);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      fila.push(v);
      if (v < minFila) minFila = v;
    }
    if (minFila > max) return max + 1;
    prev2 = prev;
    prev = fila;
  }
  return prev[b.length];
}

/**
 * Corrige una palabra que no existe en el vocabulario de las skills contra la más parecida que sí existe:
 * misma clave fonética, o a una edición (dos si es muy larga). Solo si hay una sola candidata clara.
 */
function corregir(w, c) {
  if (w.length < MIN_TYPO || /\d/.test(w)) return null;
  if (c.correcciones.has(w)) return c.correcciones.get(w);
  let salida = null;
  const r = raiz(w);
  if (!c.df.has(r) && !sinonimos().has(r) && !alias().has(r)) {
    const k = clave(w);
    const max = w.length >= 10 ? 2 : 1;
    let mejor = max + 1;
    let empate = false;
    for (const v of c.vocab.get(k[0]) ?? []) {
      const dist = clave(v) === k ? 0 : distancia(w, v, max);
      if (dist < mejor) { mejor = dist; salida = v; empate = false; } else if (dist === mejor && salida && raiz(v) !== raiz(salida)) empate = true;
    }
    if (mejor > max || empate) salida = null;
  }
  c.correcciones.set(w, salida);
  return salida;
}

/** Términos de la consulta con peso: 1 los que escribió el usuario, 0.5 sus sinónimos. */
function consulta(texto, c = null) {
  // en orden y con repetidos: sirve para medir cercanía. Con corpus, las palabras con faltas se corrigen.
  const orden = c ? palabras(texto).map((w) => raiz(corregir(w, c) ?? w)) : terminos(texto);
  const propios = [...new Set(orden)];
  const mapa = sinonimos();
  const q = new Map(); // término -> { peso, origen (término original que lo trajo) }
  for (const t of propios) q.set(t, { peso: 1, origen: t });
  const extra = alias();
  for (const t of propios) {
    for (const s of extra.get(t) ?? []) {
      if (!q.has(s)) q.set(s, { peso: PESO_ALIAS, origen: t });
    }
  }
  for (const t of propios) {
    for (const s of mapa.get(t) ?? []) {
      if (!q.has(s)) q.set(s, { peso: PESO_SINONIMO, origen: t });
    }
  }
  let respuesta = RESPUESTA.test(String(texto ?? '')) && propios.length <= 3;
  if (respuesta) {
    // Confirmación ("claro, la landing así está bien"): la palabra que confirma no es un concepto del pedido
    // ("claro" está en "hero claro"); se cuenta solo lo que viene después. Clase: confirmaciones cortas.
    const resto = terminos(String(texto).replace(RESPUESTA, ' ')); // (respuestas: 3 palabras, sin faltas que corregir)
    if (resto.length < propios.length) {
      const sin = new Set(resto);
      for (const [t, v] of [...q]) if (!sin.has(v.origen)) q.delete(t);
      return { propios: [...sin], q, orden: resto, respuesta };
    }
  }
  return { propios, q, orden, respuesta };
}

/** Cuántos conceptos distintos caben, a lo mucho, en una ventana de VENTANA términos seguidos del mensaje. */
function conceptosCercanos(orden, conceptos) {
  if (conceptos.size < 2) return conceptos.size;
  let mejor = 1;
  for (let i = 0; i < orden.length; i++) {
    if (!conceptos.has(orden[i])) continue;
    const vistos = new Set();
    for (let j = i; j < Math.min(orden.length, i + VENTANA); j++) if (conceptos.has(orden[j])) vistos.add(orden[j]);
    if (vistos.size > mejor) mejor = vistos.size;
  }
  return mejor;
}

const HISTORIA_MIN = 0.6; // puntaje mínimo (0..1) de una skill contra la conversación para ser "el tema"
const HISTORIA_RELATIVO = 0.75; // y cerca de la mejor

/** Ids de las skills (hasta 3) que mejor encajan con las palabras de la conversación. Solo palabras tal cual. */
function skillsDeHistoria(c0, historia) {
  const { docs, df, n, medio } = c0;
  const gen = genericas();
  const puntos = [];
  for (const d of docs) {
    if (d.manual) continue;
    let suma = 0;
    for (const t of historia) {
      const tf = d.pesos[t];
      if (!tf || gen.has(t)) continue;
      const idf = Math.log(1 + (Math.max(n, 50) - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
      suma += idf * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * d.largo) / medio)));
    }
    if (suma > 0) puntos.push([d.id, suma]);
  }
  puntos.sort((a, b) => b[1] - a[1]);
  const mejor = puntos[0]?.[1] ?? 0;
  if (1 - Math.exp(-mejor / ESCALA) < HISTORIA_MIN) return new Set();
  return new Set(puntos.slice(0, 3).filter(([, s]) => s >= mejor * HISTORIA_RELATIVO).map(([id]) => id));
}

/**
 * Puntúa todas las skills contra un texto. Devuelve la lista ordenada con detalle
 * (conceptos distintos de la consulta que tocó cada skill y si alguno cayó en el nombre).
 */
export function puntuar(indice, texto, { historia = null, conversacion = historia } = {}) {
  // historia: solo si alcanza para juzgar si un tema es nuevo (MIN_HISTORIA). conversacion: lo que haya, aunque sean
  // dos mensajes cortos; basta para saber de qué se viene hablando.
  const c0 = corpus(indice);
  const { docs, df, n, medio } = c0;
  const esDistintivo = (t) => (df.get(t) ?? 0) <= Math.max(3, n * DISTINTIVO);
  const { propios, q, orden, respuesta } = consulta(texto, n ? c0 : null);
  const crudas = palabras(texto);
  // ¿El mensaje nombra el tema del plugin tal cual? ("juego"/"juegos" sí; "trader" no es "trading")
  const nombraPlugin = (d) => d.temaPluginCrudo.some((p) => crudas.some((w) => w.length >= 4 && (w.startsWith(p) || p.startsWith(w))));
  if (!propios.length || !n) return [];
  const gen = genericas();
  // Palabras de dos sentidos: con pistas del otro sentido (en el mensaje o en la conversación) y ninguna del propio,
  // la palabra no cuenta para las skills de ese sentido. Clase: palabra con dos significados.
  const enMensaje = new Set(propios);
  const vetos = [];
  for (const s of sentidos()) {
    if (!enMensaje.has(s.palabra)) continue;
    const hayOtro = [...s.otro].some((t) => enMensaje.has(t) || historia?.has(t));
    const hayPropio = [...s.propias].some((t) => enMensaje.has(t));
    if (hayOtro && !hayPropio) vetos.push(s);
  }
  // Tema de la conversación por skill (no solo por nombre de plugin): las skills que mejor encajan con lo que ya se
  // habló. Un seguimiento ("¿y cuánto stock de seguridad?") que toca una de ellas sigue en ese tema.
  // Clase: continuidad / palabra de dos sentidos resuelta por el tema de la conversación.
  const deHistoria = conversacion && conversacion.size ? skillsDeHistoria(c0, conversacion) : null;
  const salida = [];
  for (const d of docs) {
    const vetadas = new Set();
    for (const s of vetos) if (s.skills.some((p) => d.id === p || (p.endsWith(':') && d.id.startsWith(p)))) vetadas.add(s.palabra);
    const porOrigen = new Map(); // palabra del usuario -> su mejor aporte a esta skill
    const conceptos = new Set();
    const directos = new Set(); // conceptos que la skill trae tal cual (sin sinónimo ni alias)
    let nombreDirecto = false;
    let nombreSinonimo = false;
    for (const [t, { peso, origen }] of q) {
      const tf = d.pesos[t];
      if (!tf || vetadas.has(origen)) continue;
      // En instalaciones con pocas skills se calcula como si hubiera al menos 50, para que el umbral signifique lo mismo.
      const idf = Math.log(1 + (Math.max(n, 50) - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
      const generica = gen.has(origen);
      // Nombrar el tema del plugin tal cual ("trading", "amazon", "roblox") pesa más que una palabra suelta de la
      // descripción: en el índice el prefijo del plugin pesa 1, igual que cualquier palabra. Clase: charla larga que nombra el tema una vez.
      const refuerzo = peso === 1 && d.temaPlugin.has(t) && nombraPlugin(d) ? PESO_TEMA_PLUGIN : 1;
      const aporte = refuerzo * (generica ? PESO_GENERICA : 1) * peso * idf * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * d.largo) / medio)));
      if (generica) {
        const previo = porOrigen.get(origen) ?? { max: 0, total: 0 };
        porOrigen.set(origen, { max: Math.max(previo.max, aporte), total: previo.total + aporte });
        continue; // no es concepto ni cuenta para el nombre: un verbo de decisión no dice de qué se habla
      }
      // Una palabra cuenta una vez: su mejor coincidencia, no la suma de todos sus sinónimos. Antes "tarde"
      // (de la tarde) sumaba lento+demora+latencia+rendimiento… y una charla cualquiera caía en depurar-rendimiento.
      // Clase: palabras genéricas de charla que coinciden por accidente.
      // Lo demás que trae la palabra suma poco (RESTO_SINONIMOS): que varios sinónimos caigan juntos sí dice algo.
      const previo = porOrigen.get(origen) ?? { max: 0, total: 0 };
      porOrigen.set(origen, { max: Math.max(previo.max, aporte), total: previo.total + aporte });
      conceptos.add(origen);
      // Distintivo: palabra tal cual que aparece en pocas skills ("roblox", "rojo"), no una genérica
      // que casi todas comparten ("claude", "error", "script"). En charla larga solo cuentan estas.
      if (peso === 1 && esDistintivo(t)) directos.add(origen);
      if (d.enNombre.has(t)) {
        if (peso === 1) nombreDirecto = true;
        else nombreSinonimo = true;
      }
    }
    let suma = 0;
    for (const v of porOrigen.values()) suma += v.max + RESTO_SINONIMOS * (v.total - v.max);
    if (suma <= 0) continue;
    // ¿Este tema ya salió antes en la conversación? Cuenta solo el nombre de la skill o de su plugin
    // ("roblox", "linux", "juegos", "amazon"): una palabra suelta de la descripción no hace tema.
    let temaConocido = null;
    const enHistoria = deHistoria?.has(d.id) === true;
    if (historia && historia.size) {
      temaConocido = enHistoria;
      for (const t of d.tema) if (historia.has(t)) { temaConocido = true; break; }
    }
    // ¿La conversación ya venía tratando del tema de este plugin ("trading", "amazon")?
    let pluginEnHistoria = false;
    if (conversacion && conversacion.size) for (const t of d.temaPlugin) if (conversacion.has(t)) { pluginEnHistoria = true; break; }
    salida.push({
      id: d.id,
      puntaje: Math.round((1 - Math.exp(-suma / ESCALA)) * 100) / 100,
      bruto: suma,
      activo: d.activo,
      manual: d.manual,
      suspendida: d.suspendida,
      conceptos: conceptos.size,
      // En charla larga los sinónimos sueltan demasiado: la cercanía se mide solo con palabras tal cual.
      cercanos: propios.length >= LARGO ? conceptosCercanos(orden, directos) : conceptos.size,
      distintivos: directos.size,
      // palabras del mensaje que están en el nombre de la skill o de su plugin
      enTema: propios.filter((t) => d.tema.has(t)).length,
      // el mensaje nombra el tema del plugin ("trading", "amazon"): señal fuerte de que sus skills aplican
      enPlugin: nombraPlugin(d) ? propios.filter((t) => d.temaPlugin.has(t)).length : 0,
      temaConocido,
      pluginEnHistoria,
      enHistoria,
      respuesta,
      enNombre: nombreDirecto,
      enNombreSinonimo: nombreSinonimo,
      conceptosConsulta: propios.length,
      desc: d.desc,
      plugin: d.plugin,
      clavePlugin: d.clavePlugin,
      extras: d.extras,
      ruta: d.ruta,
    });
  }
  salida.sort((a, b) => b.bruto - a.bruto || a.id.localeCompare(b.id));
  return salida;
}

/**
 * Skills recomendadas para un texto.
 * - `k`: máximo de resultados. `umbral`: puntaje mínimo (0..1).
 * - modo 'completo': a lo mucho una skill de plugin apagado, y solo si gana con margen.
 * - modo 'ligero': todas compiten igual (todo lo instalado está al alcance de la araña).
 * Devuelve [{ id, puntaje, activo }] (más `desc`, `clavePlugin`, `extras`, `ruta` para quien los quiera).
 */
export function recomendar(indice, texto, { k = 3, umbral = UMBRAL, modo = 'completo', incluirManuales = false, historia = null, aprendizaje = null } = {}) {
  // historia: palabras de los mensajes anteriores de la misma conversación (Set de términos).
  const conContexto = historia && historia.size >= MIN_HISTORIA;
  const todas = puntuar(indice, texto, { historia: conContexto ? historia : null, conversacion: historia?.size ? historia : null });
  // Continuidad: si la conversación ya trata del tema de un plugin y este mensaje toca una de sus skills,
  // esas van primero y lo de otros temas necesita más evidencia ("la siguiente operación" en un chat de
  // trading es un trade, no un proceso de empresa).
  // Una palabra distintiva de la skill basta si su plugin es el tema ("¿cierro la campaña vieja?" en un chat de Amazon).
  const delTema = (c) => (c.pluginEnHistoria || c.enHistoria) && !c.respuesta && (c.enNombre || c.conceptos >= 2 || c.distintivos >= 1);
  const hayTema = todas.some(delTema);
  // ¿La conversación ya tiene un tema de plugin claro (trading, amazon, roblox…)? Entonces lo de temas que nunca
  // salieron necesita evidencia fuerte, aunque el mensaje sea corto. Caso real: "¿me conviene cerrar la anterior?"
  // en un chat de trading trajo servidores-mcp-propios. Clase: palabras genéricas + tema de la conversación.
  const temaFuerte = conContexto && corpus(indice).docs.some((d) => [...d.temaPlugin].some((t) => historia.has(t)));
  const candidatas = todas.filter((c) => {
    if (c.manual && !incluirManuales) return false;
    if (delTema(c)) return true;
    if (temaFuerte && !c.pluginEnHistoria && c.temaConocido === false && !(c.enPlugin >= 1) && !(c.conceptos >= 3 || (c.enNombre && c.distintivos >= 2))) return false;
    if (hayTema && !c.pluginEnHistoria && !(c.enPlugin >= 1) && c.cercanos < 3) return false;
    // Coincidencia clara: dos conceptos distintos del mensaje, o uno solo si cae en el nombre de la skill
    // (por sinónimo solo cuenta en mensajes cortos, donde no hay más de dónde agarrarse).
    if (c.respuesta) return c.conceptos >= 2; // "sí, súbela": confirmar no es pedir una skill
    if (c.conceptosConsulta >= LARGO) {
      // Charla larga: dos conceptos distintivos juntos. Si el tema nunca salió en la conversación,
      // abrirlo pide más evidencia: dos palabras del nombre de la skill o de su plugin ("roblox" y "linux"), o una
      // y tres conceptos juntos. Así "márcalo en rojo" no trae Roblox a un chat sobre el panel.
      if (conContexto && c.temaConocido === false) return c.cercanos >= 2 && (c.enTema >= 2 || (c.enTema >= 1 && c.cercanos >= 3));
      // Nombrar el tema del plugin y tocar otro concepto de la skill basta, aunque no estén juntos.
      if (c.enPlugin >= 1) return true;
      // Charla que describe el tema sin juntar las palabras: tres conceptos distintos de la skill regados por el
      // mensaje (uno distintivo) también son evidencia. Medido en casos-arana.json: en las charlas sin tema el mejor
      // candidato toca a lo mucho 2 conceptos, o 3 con puntaje < 0.8. Clase: charla larga que nombra el tema una vez.
      if (c.conceptos >= 3 && c.distintivos >= 1) return true;
      return c.cercanos >= 2;
    }
    // Clase: el mensaje solo nombra el tema del plugin ("el chat de Amazon", "ya quedó el proyecto de trading") y no
    // toca nada más de la skill. Eso dice de qué se habla, no qué skill hace falta: antes salían tres del mismo plugin.
    if (c.conceptos === 1 && c.enPlugin >= 1 && c.conceptosConsulta >= 3 && !delTema(c)) return false;
    return c.conceptos >= 2 || c.enNombre || (c.enNombreSinonimo && c.conceptosConsulta <= 2);
  });
  if (hayTema) candidatas.sort((a, b) => Number(delTema(b)) - Number(delTema(a)));
  const ligero = modo === 'ligero';
  const salida = [];
  const porPlugin = new Map();
  const maxPorPlugin = Math.max(2, k - 1);
  let apagadas = 0;
  // Si lo que mejor encaja es una skill manual (el usuario pide justo eso: "abre Telaraña"), ella marca la vara:
  // las demás deben acercársele, no colarse por una palabra suelta ("monitor", "pantalla"). Clase: palabras genéricas.
  const manualArriba = !incluirManuales && todas.length && todas[0].manual && !todas[0].respuesta && (todas[0].conceptos >= 2 || todas[0].enNombre);
  let mejor = manualArriba ? todas[0].puntaje : 0;
  const mejorActiva = candidatas.find((c) => c.activo)?.puntaje ?? 0;
  for (const c of candidatas) {
    if (salida.length >= k) break;
    let puntaje = c.puntaje;
    // Lo aprendido en esta PC: sugerida muchas veces y nunca usada baja; usada sube un poco.
    if (aprendizaje) puntaje = Math.min(1, Math.round(puntaje * factorDe(aprendizaje.skills?.[c.id]) * 100) / 100);
    if (!ligero && !c.activo) {
      puntaje = Math.round(puntaje * CASTIGO_APAGADA * 100) / 100;
      if (apagadas >= 1 || puntaje < mejorActiva * 0.9) continue;
    }
    // Además del umbral fijo, nada que quede muy por debajo de la mejor.
    // En charla larga se exige más: ahí casi todo comparte alguna palabra con algo.
    const largo = c.conceptosConsulta >= LARGO ? (c.cercanos >= 2 ? UMBRAL_LARGO : UMBRAL_LARGO_REGADO) : 0;
    // Seguimiento dentro del tema de la conversación: una sola palabra distintiva puntúa poco (≈0.45) pero, con el
    // tema ya puesto, basta. Clase: continuidad.
    const piso = delTema(c) ? Math.min(umbral, UMBRAL_SEGUIMIENTO) : c.enPlugin >= 1 ? Math.min(umbral, UMBRAL_TEMA) : largo ? Math.max(umbral, largo) : umbral;
    // Tema de la conversación + palabra del mensaje en el nombre de la skill: entra aunque puntúe bajo.
    const segura = delTema(c) && c.enNombre;
    if (!segura && (puntaje < piso || puntaje < mejor * RELATIVO)) continue;
    const usados = porPlugin.get(c.clavePlugin) ?? 0;
    if (usados >= maxPorPlugin) continue;
    porPlugin.set(c.clavePlugin, usados + 1);
    if (!salida.length) mejor = Math.max(mejor, puntaje);
    if (!c.activo) apagadas++;
    salida.push({ id: c.id, puntaje, activo: c.activo, suspendida: c.suspendida === true, desc: c.desc, clavePlugin: c.clavePlugin, extras: c.extras, ruta: c.ruta });
  }
  salida.sort((a, b) => b.puntaje - a.puntaje);
  // Charla larga: de ahí salían las sugerencias de sobra (la 2.ª y 3.ª de otro tema con puntaje parecido).
  // Tras la primera solo quedan las de su mismo plugin o las que casi empatan con ella. Medido en
  // casos-arana.json: precisión en "platica" de 67% a 83% sin perder aciertos.
  if (salida.length > 1 && new Set(terminos(texto)).size >= LARGO) {
    const primera = salida[0];
    return salida.filter((x, i) => i === 0 || x.clavePlugin === primera.clavePlugin || x.puntaje >= primera.puntaje * CASI_EMPATE);
  }
  return salida;
}

/** Como recomendar pero sin umbral ni filtro de claridad: para `arana buscar`. */
export function buscar(indice, texto, { k = 5 } = {}) {
  return puntuar(indice, texto)
    .slice(0, k)
    .map((c) => ({ id: c.id, puntaje: c.puntaje, activo: c.activo, manual: c.manual, suspendida: c.suspendida === true, desc: c.desc, clavePlugin: c.clavePlugin, extras: c.extras, ruta: c.ruta }));
}
