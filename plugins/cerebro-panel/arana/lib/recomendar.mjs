// Recomendador de skills sin IA: BM25 sobre nombre + descripción + plugin, con sinónimos.
// Elige por palabras, no entiende; por eso existe un umbral (para callar cuando no hay
// coincidencia clara) y `buscar` (sin umbral) para cuando Claude quiere preguntar.
import { terminos, sinonimos, alias } from './texto.mjs';
import { factorDe } from './aprendizaje.mjs';

const K1 = 1.2;
const B = 0.6;
const PESO_SINONIMO = 0.5;
const PESO_ALIAS = 0.85;
const ESCALA = 7; // puntaje = 1 - exp(-bm25 / ESCALA)
export const UMBRAL = 0.6;
const RELATIVO = 0.72; // una sugerida debe llegar al menos a esta fracción de la mejor
const CASTIGO_APAGADA = 0.85; // en modo completo una skill apagada debe ganar por más margen
// Mensajes largos (charla, explicaciones): por puro azar comparten palabras con muchas skills.
// Ahí solo cuenta si dos conceptos distintos aparecen cerca uno del otro (la intención va junta).
export const LARGO = 12; // términos distintos a partir de los cuales un mensaje es "largo"
export const UMBRAL_LARGO = 0.85; // puntaje mínimo en mensajes largos
// Nombres de plugin que son palabras comunes: nombrarlas en una charla no dice que se quiera ese plugin.
const TEMA_GENERICO = new Set(terminos('base skills skill panel web codigo code apps app vida casa ia dev plugin plugins document documentos setup management official tools negocio empresa diseno guardia juegos linux review report session creator simplifier feature security guidance frontend design server api'));
const UMBRAL_TEMA = 0.5; // puntaje mínimo cuando el mensaje nombra el tema del plugin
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
        pesos,
        largo,
      });
    }
  }
  const c = { docs, df, n: docs.length, medio: docs.length ? total / docs.length : 1 };
  if (indice && typeof indice === 'object') Object.defineProperty(indice, '__corpus', { value: c, enumerable: false });
  return c;
}

/** Términos de la consulta con peso: 1 los que escribió el usuario, 0.5 sus sinónimos. */
function consulta(texto) {
  const orden = terminos(texto); // en orden y con repetidos: sirve para medir cercanía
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
  const respuesta = RESPUESTA.test(String(texto ?? '')) && propios.length <= 3;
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

/**
 * Puntúa todas las skills contra un texto. Devuelve la lista ordenada con detalle
 * (conceptos distintos de la consulta que tocó cada skill y si alguno cayó en el nombre).
 */
export function puntuar(indice, texto, { historia = null } = {}) {
  const { docs, df, n, medio } = corpus(indice);
  const esDistintivo = (t) => (df.get(t) ?? 0) <= Math.max(3, n * DISTINTIVO);
  const { propios, q, orden, respuesta } = consulta(texto);
  if (!propios.length || !n) return [];
  const salida = [];
  for (const d of docs) {
    let suma = 0;
    const conceptos = new Set();
    const directos = new Set(); // conceptos que la skill trae tal cual (sin sinónimo ni alias)
    let nombreDirecto = false;
    let nombreSinonimo = false;
    for (const [t, { peso, origen }] of q) {
      const tf = d.pesos[t];
      if (!tf) continue;
      // En instalaciones con pocas skills se calcula como si hubiera al menos 50, para que el umbral signifique lo mismo.
      const idf = Math.log(1 + (Math.max(n, 50) - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
      suma += peso * idf * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * d.largo) / medio)));
      conceptos.add(origen);
      // Distintivo: palabra tal cual que aparece en pocas skills ("roblox", "rojo"), no una genérica
      // que casi todas comparten ("claude", "error", "script"). En charla larga solo cuentan estas.
      if (peso === 1 && esDistintivo(t)) directos.add(origen);
      if (d.enNombre.has(t)) {
        if (peso === 1) nombreDirecto = true;
        else nombreSinonimo = true;
      }
    }
    if (suma <= 0) continue;
    // ¿Este tema ya salió antes en la conversación? Cuenta solo el nombre de la skill o de su plugin
    // ("roblox", "linux", "juegos", "amazon"): una palabra suelta de la descripción no hace tema.
    let temaConocido = null;
    if (historia && historia.size) {
      temaConocido = false;
      for (const t of d.tema) if (historia.has(t)) { temaConocido = true; break; }
    }
    // ¿La conversación ya venía tratando del tema de este plugin ("trading", "amazon")?
    let pluginEnHistoria = false;
    if (historia && historia.size) for (const t of d.temaPlugin) if (historia.has(t)) { pluginEnHistoria = true; break; }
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
      enPlugin: propios.filter((t) => d.temaPlugin.has(t)).length,
      temaConocido,
      pluginEnHistoria,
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
  const todas = puntuar(indice, texto, { historia: conContexto ? historia : null });
  // Continuidad: si la conversación ya trata del tema de un plugin y este mensaje toca una de sus skills,
  // esas van primero y lo de otros temas necesita más evidencia ("la siguiente operación" en un chat de
  // trading es un trade, no un proceso de empresa).
  const delTema = (c) => c.pluginEnHistoria && !c.respuesta && (c.enNombre || c.conceptos >= 2);
  const hayTema = todas.some(delTema);
  const candidatas = todas.filter((c) => {
    if (c.manual && !incluirManuales) return false;
    if (delTema(c)) return true;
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
      return c.cercanos >= 2;
    }
    return c.conceptos >= 2 || c.enNombre || (c.enNombreSinonimo && c.conceptosConsulta <= 2);
  });
  if (hayTema) candidatas.sort((a, b) => Number(delTema(b)) - Number(delTema(a)));
  const ligero = modo === 'ligero';
  const salida = [];
  const porPlugin = new Map();
  const maxPorPlugin = Math.max(2, k - 1);
  let apagadas = 0;
  let mejor = 0;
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
    const piso = c.enPlugin >= 1 || delTema(c) ? Math.min(umbral, UMBRAL_TEMA) : c.conceptosConsulta >= LARGO ? Math.max(umbral, UMBRAL_LARGO) : umbral;
    // Tema de la conversación + palabra del mensaje en el nombre de la skill: entra aunque puntúe bajo.
    const segura = delTema(c) && c.enNombre;
    if (!segura && (puntaje < piso || puntaje < mejor * RELATIVO)) continue;
    const usados = porPlugin.get(c.clavePlugin) ?? 0;
    if (usados >= maxPorPlugin) continue;
    porPlugin.set(c.clavePlugin, usados + 1);
    if (!salida.length) mejor = puntaje;
    if (!c.activo) apagadas++;
    salida.push({ id: c.id, puntaje, activo: c.activo, suspendida: c.suspendida === true, desc: c.desc, clavePlugin: c.clavePlugin, extras: c.extras, ruta: c.ruta });
  }
  salida.sort((a, b) => b.puntaje - a.puntaje);
  return salida;
}

/** Como recomendar pero sin umbral ni filtro de claridad: para `arana buscar`. */
export function buscar(indice, texto, { k = 5 } = {}) {
  return puntuar(indice, texto)
    .slice(0, k)
    .map((c) => ({ id: c.id, puntaje: c.puntaje, activo: c.activo, manual: c.manual, suspendida: c.suspendida === true, desc: c.desc, clavePlugin: c.clavePlugin, extras: c.extras, ruta: c.ruta }));
}
