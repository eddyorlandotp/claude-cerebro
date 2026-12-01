// Evaluación de la araña: corre casos escritos a mano (como habla el usuario) por `recomendar`
// y mide qué tan seguido acierta, cuánto ruido mete y cuándo calla. Todo local y determinista.
//
// Caso: { id, clase, historia?: string[], mensaje, esperadas: string[], aceptables?: string[], prohibidas?: string[], reserva? }
// - esperadas: alguna debe salir entre las sugeridas (recall@k). Vacío = se espera silencio.
// - aceptables: no se exigen, pero tampoco cuentan como ruido (precisión).
// - prohibidas: si sale una, el caso falla aunque haya acertado.
// - multitema: debe salir algo de cada tema (cada esperada, o una aceptable de su mismo plugin).
import fs from 'node:fs';
import { terminos } from './texto.mjs';
import { recomendar } from './recomendar.mjs';

export const CLASES = ['directo', 'platica', 'continuidad', 'ambiguo', 'multitema', 'confirmacion', 'negativo'];

const pluginDe = (id) => String(id ?? '').split(':')[0] || '(sin plugin)';

/** Las palabras de los mensajes anteriores, igual que las guarda el hook (Set de términos, el más reciente al final). */
export function historiaDe(mensajes) {
  if (!Array.isArray(mensajes) || !mensajes.length) return null;
  const h = new Set();
  for (const m of mensajes) for (const t of terminos(String(m ?? '').slice(0, 2000))) { h.delete(t); h.add(t); }
  return h;
}

export function cargarCasos(ruta) {
  const j = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const casos = Array.isArray(j) ? j : j.casos;
  if (!Array.isArray(casos)) throw new Error(`${ruta}: no trae una lista de casos`);
  return casos;
}

/** Revisa que los casos estén bien formados y que sus skills existan en el índice. Devuelve una lista de problemas. */
export function validarCasos(casos, indice = null) {
  const problemas = [];
  const ids = new Set();
  const existentes = new Set();
  const manuales = new Set();
  for (const p of indice?.plugins ?? []) for (const s of p.skills ?? []) {
    existentes.add(s.id);
    if (s.manual) manuales.add(s.id);
  }
  for (const c of casos) {
    if (!c || typeof c.id !== 'string') { problemas.push('caso sin id'); continue; }
    if (ids.has(c.id)) problemas.push(`${c.id}: id repetido`);
    ids.add(c.id);
    if (!CLASES.includes(c.clase)) problemas.push(`${c.id}: clase desconocida ${c.clase}`);
    if (typeof c.mensaje !== 'string' || !c.mensaje.trim()) problemas.push(`${c.id}: sin mensaje`);
    if (!Array.isArray(c.esperadas)) problemas.push(`${c.id}: esperadas debe ser lista`);
    if (existentes.size) {
      for (const campo of ['esperadas', 'aceptables', 'prohibidas']) {
        for (const id of c[campo] ?? []) {
          if (!existentes.has(id)) problemas.push(`${c.id}: ${campo} trae ${id}, que no existe`);
          else if (campo !== 'prohibidas' && manuales.has(id)) problemas.push(`${c.id}: ${id} es manual y nunca se sugiere`);
        }
      }
    }
  }
  return problemas;
}

/** Corre un caso. Devuelve lo sugerido y qué falló (lista vacía = pasó). */
export function evaluarCaso(indice, caso, { k = 3, modo = 'completo', manuales = new Set() } = {}) {
  const historia = historiaDe(caso.historia);
  const t0 = performance.now();
  const sugeridas = recomendar(indice, caso.mensaje, { k, modo, historia }).map((r) => r.id);
  const ms = performance.now() - t0;
  const esperadas = caso.esperadas ?? [];
  const validas = new Set([...esperadas, ...(caso.aceptables ?? [])]);
  const prohibidas = new Set(caso.prohibidas ?? []);
  const fallos = [];
  const acierto = esperadas.length ? esperadas.some((e) => sugeridas.includes(e)) : null;
  if (esperadas.length && !acierto) fallos.push({ tipo: 'falta', ids: esperadas });
  // Sin esperadas se pide silencio; una aceptable (p. ej. la skill cercana a una manual) no cuenta como ruido.
  const ruido = esperadas.length ? [] : sugeridas.filter((s) => !validas.has(s));
  if (ruido.length) fallos.push({ tipo: 'ruido', ids: ruido });
  const malas = sugeridas.filter((id) => prohibidas.has(id) || manuales.has(id));
  if (malas.length) fallos.push({ tipo: 'prohibida', ids: malas });
  // Multitema: algo de cada tema (la esperada o una aceptable de su mismo plugin).
  let completo = null;
  if (caso.clase === 'multitema' && esperadas.length >= 2) {
    const temas = esperadas.map((e) => sugeridas.includes(e) || sugeridas.some((s) => validas.has(s) && s !== e && pluginDe(s) === pluginDe(e) && !esperadas.includes(s)));
    completo = temas.every(Boolean);
    if (acierto && !completo) fallos.push({ tipo: 'incompleto', ids: esperadas.filter((_, i) => !temas[i]) });
  }
  return {
    id: caso.id, clase: caso.clase, reserva: caso.reserva === true, mensaje: caso.mensaje, sugeridas, esperadas,
    acierto, completo, buenas: sugeridas.filter((s) => validas.has(s)).length, callado: !ruido.length, ms, fallos,
  };
}

function metricas(resultados) {
  const positivos = resultados.filter((r) => r.esperadas.length);
  const negativos = resultados.filter((r) => !r.esperadas.length);
  const sugeridas = resultados.reduce((a, r) => a + r.sugeridas.length, 0);
  const buenas = resultados.reduce((a, r) => a + r.buenas, 0);
  const multi = resultados.filter((r) => r.completo !== null);
  const div = (a, b) => (b ? Math.round((a / b) * 1000) / 1000 : null);
  return {
    casos: resultados.length,
    recall: div(positivos.filter((r) => r.acierto).length, positivos.length),
    precision: div(buenas, sugeridas),
    silencio: div(negativos.filter((r) => r.callado).length, negativos.length),
    completos: div(multi.filter((r) => r.completo).length, multi.length),
    aprobados: div(resultados.filter((r) => !r.fallos.length).length, resultados.length),
    sugeridas,
    msMedio: resultados.length ? Math.round((resultados.reduce((a, r) => a + r.ms, 0) / resultados.length) * 100) / 100 : 0,
  };
}

/**
 * Corre todos los casos. `conjunto`: 'ajuste' (sin reserva, el de afinar), 'reserva' o 'todo'.
 * Devuelve { global, porClase, fallos, fallosPorClase, fallosPorPlugin, resultados }.
 */
export function evaluar(indice, casos, { k = 3, modo = 'completo', conjunto = 'ajuste' } = {}) {
  const manuales = new Set();
  for (const p of indice?.plugins ?? []) for (const s of p.skills ?? []) if (s.manual) manuales.add(s.id);
  const elegidos = casos.filter((c) => (conjunto === 'todo' ? true : conjunto === 'reserva' ? c.reserva === true : c.reserva !== true));
  const resultados = elegidos.map((c) => evaluarCaso(indice, c, { k, modo, manuales }));
  const porClase = {};
  for (const clase of CLASES) {
    const r = resultados.filter((x) => x.clase === clase);
    if (r.length) porClase[clase] = metricas(r);
  }
  const fallos = resultados.filter((r) => r.fallos.length);
  const fallosPorClase = {};
  const fallosPorPlugin = {};
  for (const r of fallos) {
    (fallosPorClase[r.clase] ??= []).push(r.id);
    // A qué plugin se le cuenta: el de la skill que faltó, o el de la que sobró.
    const culpables = new Set();
    for (const f of r.fallos) for (const id of f.ids) culpables.add(pluginDe(id));
    for (const p of culpables) (fallosPorPlugin[p] ??= []).push(r.id);
  }
  return { conjunto, global: metricas(resultados), porClase, fallos, fallosPorClase, fallosPorPlugin, resultados };
}

const pct = (x) => (x === null || x === undefined ? '  —  ' : `${(x * 100).toFixed(1).padStart(5)}%`);

/** Reporte de texto para la terminal. */
export function formatear(reporte, { fallos = false } = {}) {
  const l = [];
  const g = reporte.global;
  l.push(`Conjunto: ${reporte.conjunto} · ${g.casos} casos · ${g.msMedio} ms por recomendación`);
  l.push('');
  l.push('clase          casos  recall@3  precisión  silencio  completos  aprobados');
  const fila = (nombre, m) => `${nombre.padEnd(14)} ${String(m.casos).padStart(5)}   ${pct(m.recall)}    ${pct(m.precision)}   ${pct(m.silencio)}    ${pct(m.completos)}    ${pct(m.aprobados)}`;
  for (const [clase, m] of Object.entries(reporte.porClase)) l.push(fila(clase, m));
  l.push(fila('TOTAL', g));
  l.push('');
  l.push('Fallos por clase: ' + (Object.entries(reporte.fallosPorClase).map(([c, ids]) => `${c} ${ids.length}`).join(', ') || 'ninguno'));
  l.push('Fallos por plugin: ' + (Object.entries(reporte.fallosPorPlugin).sort((a, b) => b[1].length - a[1].length).map(([p, ids]) => `${p.replace(/^cerebro-/, '')} ${ids.length}`).join(', ') || 'ninguno'));
  if (fallos) {
    for (const clase of CLASES) {
      const lista = reporte.fallos.filter((r) => r.clase === clase);
      if (!lista.length) continue;
      l.push('');
      l.push(`== ${clase} (${lista.length})`);
      for (const r of lista) {
        const que = r.fallos.map((f) => `${f.tipo}: ${f.ids.join(', ')}`).join(' · ');
        l.push(`- ${r.id}: ${que}`);
        l.push(`    salió: ${r.sugeridas.join(', ') || '(nada)'}`);
        l.push(`    "${r.mensaje.replace(/\s+/g, ' ').slice(0, 110)}${r.mensaje.length > 110 ? '…' : ''}"`);
      }
    }
  }
  return l.join('\n');
}

/** Versión para --json: sin el texto de cada caso, para que sea comparable entre corridas. */
export function aJSON(reporte, { fallos = false } = {}) {
  const salida = { conjunto: reporte.conjunto, global: reporte.global, porClase: reporte.porClase, fallosPorClase: reporte.fallosPorClase, fallosPorPlugin: reporte.fallosPorPlugin };
  if (fallos) salida.fallos = reporte.fallos.map(({ id, clase, sugeridas, esperadas, fallos: f }) => ({ id, clase, sugeridas, esperadas, fallos: f }));
  return salida;
}
