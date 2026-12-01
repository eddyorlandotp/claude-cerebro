// Citas: revisa las referencias de un texto antes de entregarlo, sin IA. Por defecto todo es local:
//   - archivos (`ruta/archivo.ext:123`, `C:\ruta\x.md`, enlaces markdown a rutas locales): ¿existen? ¿existe esa línea?
//   - skills (`arana leer <id>`, `plugin:skill` entre backticks): ¿están en el índice instalado?
//   - cifras con fuente: un número en una línea que cita un archivo local (en esa línea o la siguiente)
//     debe aparecer literal en ese archivo (separadores de miles y coma/punto decimal normalizados)
//   - fechas: "verificado <mes> <año>" o fechas ISO de hace más de N días (90 por defecto)
//   - con `red: true`: HEAD/GET a cada URL http(s) (máx. 20, 6 a la vez, 8 s), solo la petición de la URL.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const DIAS_VIEJO = 90;
export const MAX_URLS = 20;
export const PARALELO = 6;
export const ESPERA_MS = 8000;
const MAX_FUENTE = 2 * 1024 * 1024; // archivos más grandes no se leen para buscar cifras
const MAX_FILAS = 22; // problemas que caben en la tabla (más el veredicto)

const SEG = '[\\w.@~+-]+';
const EXT = '[A-Za-z][A-Za-z0-9]{0,7}';
// Absoluta de Windows | con al menos una carpeta (POSIX, relativa o con \) | nombre suelto seguido de :línea.
const RE_RUTA = new RegExp(
  `(?<![\\w/\\\\.:%$}-])(` +
    `[A-Za-z]:[\\\\/](?:${SEG}[\\\\/])*${SEG}\\.${EXT}` +
    `|(?:~|\\.{1,2})?[\\\\/]?(?:${SEG}[\\\\/])+${SEG}\\.${EXT}` +
    `|${SEG}\\.${EXT}(?=:\\d)` +
  `)(?::(\\d+)(?:[-–](\\d+))?|#L(\\d+)(?:-L(\\d+))?)?(?![\\w/\\\\])`,
  'g',
);
const RE_ENLACE = /\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const RE_URL = /https?:\/\/[^\s<>()[\]{}"'`]+/g;
const RE_LEER = /\barana\s+leer\s+([\w-]+(?::[\w-]+)?)/g;
const RE_ID_SKILL = /`\/?([a-z0-9][\w-]*:[a-z0-9][\w-]*)`/g;
// Prefijos que parecen `algo:algo` pero no son skills (módulos, esquemas).
const NO_SKILL = new Set(['node', 'npm', 'jsr', 'bun', 'deno', 'http', 'https', 'file', 'data', 'git', 'github', 'mailto', 'ssh', 'tcp', 'udp', 'ws', 'wss', 'localhost', 'std', 'chrome', 'about', 'javascript', 'sqlite', 'npx', 'pnpm', 'yarn', 'docker', 'urn', 'plugin']);
const DOMINIO = /^[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|io|dev|ai|app|co|mx|es|gov|edu|info|me|so|sh|xyz|cloud|tech)$/i;
const RE_ISO = /(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?!\d)/g;
const RE_VERIFICADO = /\b(?:verificad[oa]s?|verified|revisad[oa]s?|consultad[oa]s?|actualizad[oa]s?|checked|updated)\s+(?:(?:el|en|on|in|a)\s+)?(?:(\d{1,2})\s+(?:de\s+)?)?([a-z]+)\.?\s+(?:(?:de|del)\s+)?(\d{4})\b/g;
const MESES = {
  ene: 1, enero: 1, jan: 1, january: 1, feb: 2, febrero: 2, february: 2, mar: 3, marzo: 3, march: 3,
  abr: 4, abril: 4, apr: 4, april: 4, may: 5, mayo: 5, jun: 6, junio: 6, june: 6, jul: 7, julio: 7, july: 7,
  ago: 8, agosto: 8, aug: 8, august: 8, sep: 9, sept: 9, septiembre: 9, setiembre: 9, september: 9,
  oct: 10, octubre: 10, october: 10, nov: 11, noviembre: 11, november: 11, dic: 12, diciembre: 12, dec: 12, december: 12,
};
const RE_NUMERO = /(?<![\p{L}\d_])\d(?:[\d.,\u00a0\u202f]*\d)?(?!\p{L})/gu;

const sinAcentos = (t) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Ruta de Git Bash (`/c/Users/...`) a ruta de Windows (`c:/Users/...`) cuando se corre en Windows. */
const ES_DATO = /\.(json|csv|tsv|md|mdx|txt|ya?ml|toml)$/i;

export function deGitBash(ruta, plataforma = process.platform) {
  return plataforma === 'win32' && /^\/[A-Za-z]\//.test(ruta) ? `${ruta[1]}:${ruta.slice(2)}` : ruta;
}

/** Rutas absolutas donde puede estar `ref`: tal cual si es absoluta; si no, relativa al cwd o a la carpeta del documento. */
export function candidatosRuta(ref, { cwd = process.cwd(), base = null, plataforma = process.platform } = {}) {
  let r = deGitBash(ref, plataforma);
  if (/^~[\\/]/.test(r)) r = path.join(os.homedir(), r.slice(2));
  if (/^[A-Za-z]:[\\/]/.test(r) || r.startsWith('/') || (plataforma === 'win32' && r.startsWith('\\'))) return [r];
  return [...new Set([path.resolve(cwd, r), base ? path.resolve(base, r) : null].filter(Boolean))];
}

/** Valores posibles de un número escrito (1,200 puede ser 1200 o 1.2; 1.200,50 es 1200.5). */
export function valoresNumero(token) {
  const s = String(token).replace(/[\u00a0\u202f ]/g, '');
  const out = new Set();
  const meter = (x) => {
    const n = Number(x);
    if (x !== '' && Number.isFinite(n)) out.add(Number(n.toFixed(9)));
  };
  const comas = (s.match(/,/g) || []).length;
  const puntos = (s.match(/\./g) || []).length;
  if (!comas && !puntos) meter(s);
  else if (comas && puntos) {
    const dec = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
    const mil = dec === ',' ? '.' : ',';
    meter(s.split(mil).join('').replace(dec, '.'));
  } else {
    const sep = comas ? ',' : '.';
    if (comas + puntos > 1) meter(s.split(sep).join(''));
    else {
      const [a, b] = s.split(sep);
      if (b.length === 3) meter(a + b);
      meter(`${a}.${b}`);
    }
  }
  return [...out];
}

/** Números "que importan" de una línea ya limpia: porcentajes, montos, con separadores o de 2+ cifras (no años sueltos). */
export function cifrasDeLinea(linea) {
  const cifras = [];
  const sinLista = linea.replace(/^\s*\d+[.)]\s/, ' ');
  for (const m of sinLista.matchAll(RE_NUMERO)) {
    const tok = m[0];
    const antes = sinLista.slice(Math.max(0, m.index - 2), m.index);
    const despues = sinLista.slice(m.index + tok.length, m.index + tok.length + 2);
    const pct = /^\s?%/.test(despues);
    const dinero = /[$€£]\s?$/.test(antes);
    const digitos = tok.replace(/\D/g, '').length;
    const anio = /^(19|20)\d\d$/.test(tok);
    if (anio && !pct && !dinero) continue;
    if (!pct && !dinero && digitos < 2) continue;
    cifras.push({ texto: `${dinero ? antes.trim() : ''}${tok}${pct ? '%' : ''}`, valores: valoresNumero(tok) });
  }
  return cifras;
}

function quitarRangos(linea, rangos) {
  let out = linea;
  for (const [a, b] of rangos) out = out.slice(0, a) + ' '.repeat(b - a) + out.slice(b);
  return out;
}

/** Referencias a archivos de una línea (sin URLs). Devuelve { ref, linea, hasta, rango:[a,b], enlace }. */
export function rutasDeLinea(linea) {
  const urls = [...linea.matchAll(RE_URL)].map((m) => [m.index, m.index + m[0].length]);
  const limpia = quitarRangos(linea, urls);
  const refs = [];
  const tomados = [];
  for (const m of limpia.matchAll(RE_ENLACE)) {
    let destino = m[1];
    if (/^(?:[a-z][\w+.-]*:|#)/i.test(destino) && !/^[A-Za-z]:[\\/]/.test(destino)) continue;
    let num = null;
    let hasta = null;
    const ancla = destino.match(/#L(\d+)(?:-L(\d+))?$/);
    if (ancla) [num, hasta] = [Number(ancla[1]), ancla[2] ? Number(ancla[2]) : null];
    destino = destino.replace(/#.*$/, '');
    if (!destino) continue;
    try {
      destino = decodeURI(destino);
    } catch {
      // se queda como venía
    }
    const a = m.index + m[0].lastIndexOf('(');
    refs.push({ ref: destino, linea: num, hasta, rango: [a, m.index + m[0].length], enlace: true });
    tomados.push([a, m.index + m[0].length]);
  }
  const resto = quitarRangos(limpia, tomados);
  for (const m of resto.matchAll(RE_RUTA)) {
    const num = m[2] ?? m[4];
    const hasta = m[3] ?? m[5];
    refs.push({ ref: m[1], linea: num ? Number(num) : null, hasta: hasta ? Number(hasta) : null, rango: [m.index, m.index + m[0].length], enlace: false });
  }
  return refs;
}

function fechaLocal(a, m, d) {
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? f : null;
}

/** Fechas de una línea: { texto, fecha, rango } (para "verificado nov 2026" se toma el último día del mes). */
export function fechasDeLinea(linea) {
  const out = [];
  const norm = sinAcentos(linea);
  for (const m of norm.matchAll(RE_VERIFICADO)) {
    const mes = MESES[m[2]];
    const anio = Number(m[3]);
    if (!mes || anio < 1990 || anio > 2100) continue;
    const dia = m[1] ? Number(m[1]) : new Date(Date.UTC(anio, mes, 0)).getUTCDate();
    const fecha = fechaLocal(anio, mes, dia);
    if (fecha) out.push({ texto: m[0], fecha, rango: [m.index, m.index + m[0].length] });
  }
  for (const m of linea.matchAll(RE_ISO)) {
    if (out.some((f) => m.index >= f.rango[0] && m.index < f.rango[1])) continue;
    const fecha = fechaLocal(Number(m[1]), Number(m[2]), Number(m[3]));
    if (fecha) out.push({ texto: m[0], fecha, rango: [m.index, m.index + m[0].length] });
  }
  return out;
}

/** URLs http(s) del texto, sin la puntuación final, sin repetir. */
export function urlsDe(texto) {
  const vistas = new Set();
  for (const m of texto.matchAll(RE_URL)) vistas.add(m[0].replace(/[.,;:!?*_'"]+$/, ''));
  return [...vistas];
}

/** HEAD (y GET si el servidor no acepta HEAD) a cada URL; nunca manda nada más que la petición. */
export async function revisarUrls(urls, { fetchFn = globalThis.fetch, espera = ESPERA_MS, paralelo = PARALELO } = {}) {
  const res = new Array(urls.length);
  let i = 0;
  const pedir = async (url, method) => {
    const r = await fetchFn(url, { method, redirect: 'follow', signal: AbortSignal.timeout(espera) });
    try {
      await r.body?.cancel?.();
    } catch {
      // nada que cerrar
    }
    return r.status;
  };
  const una = async (url) => {
    try {
      let status = await pedir(url, 'HEAD');
      if ([400, 403, 405, 501].includes(status)) status = await pedir(url, 'GET');
      return { url, status };
    } catch (e) {
      const nombre = e?.name ?? '';
      return { url, error: nombre === 'TimeoutError' || nombre === 'AbortError' ? `sin respuesta en ${Math.round(espera / 1000)} s` : (e?.cause?.code ?? e?.message ?? 'error de red') };
    }
  };
  const obrero = async () => {
    while (i < urls.length) {
      const k = i++;
      res[k] = await una(urls[k]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(paralelo, urls.length) }, obrero));
  return res;
}

async function buscadorDeSkills(cwd) {
  try {
    const { obtenerIndice, buscarSkill } = await import('./indice.mjs');
    const indice = obtenerIndice({ cwd });
    return (consulta) => {
      const { skill, candidatas } = buscarSkill(indice, consulta);
      return { existe: Boolean(skill), candidatas: (candidatas ?? []).map((c) => c.id) };
    };
  } catch {
    return null;
  }
}

/**
 * Revisa todas las referencias de `texto`. Devuelve
 * { problemas: [{ linea, tipo, ref, detalle }], revisadas: { archivos, skills, cifras, fechas, urls }, urlsSinRevisar, urlsOmitidas, sinIndice }.
 * `buscarSkillFn(consulta) → { existe, candidatas }` y `fetchFn` se pueden inyectar (pruebas).
 */
export async function revisarCitas(texto, { cwd = process.cwd(), base = null, hoy = new Date(), dias = DIAS_VIEJO, red = false, fetchFn, buscarSkillFn, plataforma = process.platform } = {}) {
  const lineas = String(texto).split(/\r?\n/);
  const problemas = [];
  const revisadas = { archivos: 0, skills: 0, cifras: 0, fechas: 0, urls: 0 };
  const cache = new Map();
  const problema = (linea, tipo, ref, detalle) => problemas.push({ linea, tipo, ref, detalle });

  // Archivos del proyecto (una sola pasada, perezosa; sin .git ni node_modules; tope para no tardar).
  let listado = null;
  const arbol = () => {
    if (listado) return listado;
    listado = [];
    const pila = [cwd];
    while (pila.length && listado.length < 40000) {
      const dir = pila.pop();
      let hijos = [];
      try { hijos = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
      for (const h of hijos) {
        if (h.name === '.git' || h.name === 'node_modules') continue;
        const completo = path.join(dir, h.name);
        if (h.isDirectory()) pila.push(completo);
        else listado.push(completo.replace(/\\/g, '/'));
      }
    }
    return listado;
  };
  const abrir = (ref) => {
    const clave = ref;
    if (cache.has(clave)) return cache.get(clave);
    let info = { existe: false };
    for (const c of candidatosRuta(ref, { cwd, base, plataforma })) {
      try {
        const st = fs.statSync(c);
        info = { existe: true, ruta: c, dir: st.isDirectory(), tam: st.size };
        break;
      } catch {
        // probar la siguiente
      }
    }
    // Ruta relativa escrita desde una subcarpeta ("arana/lib/x.mjs" dentro de un plugin): se busca por
    // terminación en el árbol del proyecto. Una sola coincidencia = es ese archivo.
    const relativa = !path.isAbsolute(ref) && !/^[A-Za-z]:/.test(ref) && /[\/]/.test(ref);
    if (!info.existe && relativa) {
      const cola = '/' + ref.replace(/\\/g, '/').replace(/^\.\//, '');
      const hallados = arbol().filter((f) => f.endsWith(cola));
      if (hallados.length === 1) {
        try {
          const st = fs.statSync(hallados[0]);
          info = { existe: true, ruta: hallados[0], dir: st.isDirectory(), tam: st.size, porTerminacion: true };
        } catch {
          // desapareció entre el listado y ahora
        }
      }
    }
    cache.set(clave, info);
    return info;
  };
  const contenido = (info) => {
    if (info.texto !== undefined) return info.texto;
    info.texto = null;
    if (info.dir || info.tam > MAX_FUENTE) return null;
    try {
      const buf = fs.readFileSync(info.ruta);
      if (!buf.subarray(0, 8000).includes(0)) info.texto = buf.toString('utf8');
    } catch {
      // ilegible
    }
    return info.texto;
  };
  const numerosDe = (info) => {
    if (info.numeros) return info.numeros;
    const t = contenido(info);
    info.numeros = new Set();
    if (t) for (const m of t.matchAll(RE_NUMERO)) for (const v of valoresNumero(m[0])) info.numeros.add(v);
    return info.numeros;
  };

  // Pase 1: referencias a archivos por línea (sin bloques de código).
  const porLinea = [];
  let enCodigo = false;
  for (let n = 0; n < lineas.length; n++) {
    const l = lineas[n];
    if (/^\s*(```|~~~)/.test(l)) {
      enCodigo = !enCodigo;
      porLinea.push(null);
      continue;
    }
    if (enCodigo) {
      porLinea.push(null);
      continue;
    }
    const refs = [];
    for (const r of rutasDeLinea(l)) {
      const info = abrir(r.ref);
      const primera = r.ref.split(/[\\/]/).find(Boolean) ?? '';
      if (!info.existe && !r.enlace && !/^[A-Za-z]:$/.test(primera) && DOMINIO.test(primera)) continue; // dominio sin https://
      revisadas.archivos++;
      const etiqueta = r.ref + (r.linea ? `:${r.linea}${r.hasta ? '-' + r.hasta : ''}` : '');
      if (!info.existe) {
        problema(n + 1, 'archivo', etiqueta, 'no existe');
        refs.push({ ...r, info });
        continue;
      }
      if (r.linea) {
        const t = contenido(info);
        if (t !== null) {
          const total = t.split(/\r?\n/).length - (/\r?\n$/.test(t) ? 1 : 0);
          const ultima = Math.max(r.linea, r.hasta ?? 0);
          if (r.linea < 1 || ultima > total) problema(n + 1, 'línea', etiqueta, `esa línea no existe (el archivo tiene ${total})`);
        }
      }
      refs.push({ ...r, info });
    }
    porLinea.push({ refs });
  }

  // Pase 2: skills, cifras y fechas.
  let buscarS = buscarSkillFn ?? null;
  let sinIndice = false;
  const vistasSkill = new Set();
  for (let n = 0; n < lineas.length; n++) {
    const datos = porLinea[n];
    if (!datos) continue;
    const l = lineas[n];

    const ids = [...l.matchAll(RE_LEER)].map((m) => m[1]);
    for (const m of l.matchAll(RE_ID_SKILL)) {
      const [plugin, nombre] = m[1].split(':');
      if (!NO_SKILL.has(plugin.toLowerCase()) && !/^\d+$/.test(nombre)) ids.push(m[1]);
    }
    for (const id of ids) {
      if (vistasSkill.has(`${n}|${id}`)) continue;
      vistasSkill.add(`${n}|${id}`);
      if (!buscarS && !sinIndice) {
        buscarS = await buscadorDeSkills(cwd);
        if (!buscarS) sinIndice = true;
      }
      if (!buscarS) continue;
      revisadas.skills++;
      const r = buscarS(id);
      if (!r.existe) {
        const sugerencia = r.candidatas?.length ? `; ¿quisiste decir ${r.candidatas.slice(0, 2).join(' o ')}?` : '';
        problema(n + 1, 'skill', id, `no está en el índice instalado${sugerencia}`);
      }
    }

    // Cifras: la fuente es un archivo citado en esta línea o, si no hay, en la siguiente.
    let fuentes = datos.refs.filter((r) => r.info.existe && !r.info.dir);
    if (!datos.refs.length && porLinea[n + 1]?.refs?.length) fuentes = porLinea[n + 1].refs.filter((r) => r.info.existe && !r.info.dir);
    const fechas = fechasDeLinea(l);
    // Solo tiene sentido contra archivos de datos o texto: en código o imágenes los números son otra cosa.
    fuentes = fuentes.filter((r) => ES_DATO.test(r.info.ruta ?? r.ref));
    if (fuentes.length) {
      const urls = [...l.matchAll(RE_URL)].map((m) => [m.index, m.index + m[0].length]);
      const limpia = quitarRangos(l, [...urls, ...datos.refs.map((r) => r.rango), ...fechas.map((f) => f.rango)]);
      for (const c of cifrasDeLinea(limpia)) {
        revisadas.cifras++;
        const ok = fuentes.some((f) => c.valores.some((v) => numerosDe(f.info).has(v)));
        if (!ok) problema(n + 1, 'cifra', `${c.texto} (${path.basename(fuentes[0].ref)})`, 'número no encontrado en la fuente');
      }
    }

    for (const f of fechas) {
      revisadas.fechas++;
      const edad = Math.floor((hoy.getTime() - f.fecha.getTime()) / 86_400_000);
      if (edad > dias) problema(n + 1, 'fecha', f.texto, `posiblemente viejo (hace ${edad} días)`);
    }
  }

  // URLs (solo con red).
  const urls = urlsDe(lineas.filter((_, n) => porLinea[n]).join('\n'));
  let urlsOmitidas = 0;
  if (red && urls.length) {
    const lista = urls.slice(0, MAX_URLS);
    urlsOmitidas = urls.length - lista.length;
    const resultados = await revisarUrls(lista, { fetchFn });
    for (const r of resultados) {
      revisadas.urls++;
      if (r.error || r.status >= 400) {
        const n = lineas.findIndex((l) => l.includes(r.url));
        problema(n + 1, 'url', r.url, r.error ?? `HTTP ${r.status}`);
      }
    }
  }
  problemas.sort((a, b) => a.linea - b.linea);
  return { problemas, revisadas, urlsSinRevisar: red ? 0 : urls.length, urlsOmitidas, sinIndice };
}

const recorta = (t, max) => (t.length > max ? t.slice(0, max - 1) + '…' : t);

/** Tabla corta (≤ 25 líneas) y veredicto de una línea. */
export function formatearCitas(r) {
  const out = [];
  for (const p of r.problemas.slice(0, MAX_FILAS)) {
    out.push(`L${String(p.linea).padEnd(5)} ${p.tipo.padEnd(8)} ${recorta(p.ref, 44).padEnd(44)} ${p.detalle}`);
  }
  if (r.problemas.length > MAX_FILAS) out.push(`… y ${r.problemas.length - MAX_FILAS} más (usa --json para verlos todos)`);
  const total = Object.values(r.revisadas).reduce((a, b) => a + b, 0);
  const porTipo = {};
  for (const p of r.problemas) porTipo[p.tipo] = (porTipo[p.tipo] ?? 0) + 1;
  const desglose = Object.entries(porTipo).map(([t, k]) => `${k} ${t}`).join(', ');
  const extras = [];
  if (r.urlsSinRevisar) extras.push(`${r.urlsSinRevisar} URL${r.urlsSinRevisar === 1 ? '' : 's'} sin revisar (agrega --red)`);
  if (r.urlsOmitidas) extras.push(`${r.urlsOmitidas} URLs no revisadas por el tope de ${MAX_URLS}`);
  if (r.sinIndice) extras.push('sin índice de skills: no revisé ids');
  const cola = extras.length ? `. ${extras.join('; ')}` : '';
  const refs = `${total} referencia${total === 1 ? '' : 's'} revisada${total === 1 ? '' : 's'}`;
  out.push(r.problemas.length
    ? `Veredicto: ${r.problemas.length} problema${r.problemas.length === 1 ? '' : 's'} (${desglose}) en ${refs}${cola}.`
    : `Veredicto: sin problemas en ${refs}${cola}.`);
  return out.join('\n');
}
