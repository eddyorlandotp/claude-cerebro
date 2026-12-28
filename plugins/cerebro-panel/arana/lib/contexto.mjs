// Tamaño del contexto de un chat y cuántos tokens lleva, leído del transcript (sin IA, sin red).
// Para qué: cada llamada al modelo vuelve a leer todo el contexto. Un chat de 500k tokens cuesta por mensaje
// unas 5 veces lo que uno recién abierto, aunque el mensaje sea "ya". La araña avisa una vez por escalón.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { dirDatos, leerJSON, escribirJSON, idSeguro, leerConfig } from './rutas.mjs';

export const ESCALONES = [250_000, 400_000, 550_000]; // tokens de contexto en los que se avisa (una vez cada uno)
const REINICIO = 200_000; // por debajo de esto (tras compactar) los avisos vuelven a empezar
// Bytes del final que se leen para hallar el último uso. Se agranda por pasos: con capturas de pantalla una sola
// línea pesa cientos de KB y en 1.5 MB podía no caber ninguna respuesta del modelo.
const COLAS = [1_500_000, 12_000_000];
const DESCANSO = 6 * 60 * 60 * 1000; // tras compactar no se repite el aviso hasta que pasen 6 horas

const usoDe = (u) => (u?.cache_read_input_tokens || 0) + (u?.cache_creation_input_tokens || 0) + (u?.input_tokens || 0);

/** Tokens de contexto de la última llamada al modelo del chat principal (0 si no se puede saber). */
export function tamanoDeContexto(transcript) {
  if (!transcript) return 0;
  let fd;
  try {
    fd = fs.openSync(transcript, 'r');
    const total = fs.fstatSync(fd).size;
    for (const cola of COLAS) {
      const largo = Math.min(total, cola);
      const buf = Buffer.alloc(largo);
      fs.readSync(fd, buf, 0, largo, total - largo);
      const lineas = buf.toString('utf8').split('\n');
      for (let i = lineas.length - 1; i >= 0; i--) {
        const l = lineas[i];
        if (!l.includes('"usage"') || !l.includes('"assistant"')) continue;
        let j;
        try { j = JSON.parse(l); } catch { continue; }
        if (j.type !== 'assistant' || j.isSidechain) continue;
        const n = usoDe(j.message?.usage);
        if (n > 0) return n;
      }
      if (largo === total) break;
    }
  } catch {
    // sin transcript o ilegible: no se avisa
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* nada */ }
  }
  return 0;
}

const rutaEstado = (sesion) => path.join(dirDatos(), 'sesiones', `${idSeguro(sesion)}.contexto.json`);

/** Qué escalón toca avisar dado el tamaño y el último escalón ya avisado (0 = ninguno). Pura, para probarla. */
export function escalonPendiente(tamano, yaAvisado = 0) {
  if (tamano < REINICIO) return { avisar: 0, guardar: 0 };
  const alcanzado = ESCALONES.filter((e) => tamano >= e).pop() ?? 0;
  if (alcanzado > yaAvisado) return { avisar: alcanzado, guardar: alcanzado };
  return { avisar: 0, guardar: yaAvisado };
}

export function textoDelAviso(tamano) {
  const k = Math.round(tamano / 1000);
  return `[araña] Este chat ya carga ~${k}k tokens de contexto, y cada mensaje (hasta un "ya") los vuelve a leer completos. ` +
    'No cortes el trabajo en curso ni sugieras compactar antes de tiempo (sale más caro que dejar que se compacte solo). ' +
    'Si lo que sigue es otro tema, dile al usuario en una línea que le conviene un chat nuevo; si es el mismo, no digas nada.';
}

/** Aviso para el hook de envío de mensaje: '' casi siempre; una vez por escalón cuando el chat crece. Nunca lanza. */
export function avisoDeContexto({ sesion, transcript }) {
  try {
    if (!sesion || !transcript || leerConfig().arana?.avisoContexto === false) return '';
    const tamano = tamanoDeContexto(transcript);
    if (!tamano) return '';
    const estado = leerJSON(rutaEstado(sesion), null);
    const previo = estado?.escalon ?? 0;
    const { avisar, guardar } = escalonPendiente(tamano, previo);
    // Un chat largo se compacta solo muchas veces: sin descanso, el mismo aviso salía después de cada una.
    const reciente = previo === 0 && Date.now() - (Date.parse(estado?.avisado ?? '') || 0) < DESCANSO;
    const decir = avisar && !reciente;
    if (guardar !== previo) {
      const avisado = decir ? new Date().toISOString() : estado?.avisado;
      escribirJSON(rutaEstado(sesion), { escalon: guardar, tamano, fecha: new Date().toISOString(), ...(avisado ? { avisado } : {}) });
    }
    return decir ? textoDelAviso(tamano) : '';
  } catch {
    return '';
  }
}

/** Mide un chat completo sin duplicar: una vez por mensaje del modelo (el transcript repite el uso en cada bloque). */
export async function medirChat(transcript) {
  const vistos = new Set();
  const tot = { llamadas: 0, salida: 0, entrada: 0, cacheLeida: 0, cacheEscrita: 0, imagenes: 0, inicio: 0, maximo: 0, final: 0, compactaciones: 0 };
  const resultados = {}; // herramienta -> caracteres de resultado que entraron al contexto
  const nombres = new Map();
  // Por líneas: un chat con capturas pasa de 280 MB y leerlo entero de golpe truena al llegar a 512 MB.
  for await (const l of readline.createInterface({ input: fs.createReadStream(transcript), crlfDelay: Infinity })) {
    if (!l) continue;
    let j;
    try { j = JSON.parse(l); } catch { continue; }
    if (j.isSidechain) continue;
    const c = j.message?.content;
    if (j.type === 'assistant') {
      for (const b of Array.isArray(c) ? c : []) if (b.type === 'tool_use') nombres.set(b.id, b.name);
      const u = j.message?.usage;
      const id = j.message?.id;
      if (!u || !id || vistos.has(id)) continue;
      vistos.add(id);
      const ctx = usoDe(u);
      if (!ctx) continue;
      tot.llamadas++;
      tot.salida += u.output_tokens || 0;
      tot.entrada += u.input_tokens || 0;
      tot.cacheLeida += u.cache_read_input_tokens || 0;
      tot.cacheEscrita += u.cache_creation_input_tokens || 0;
      if (!tot.inicio) tot.inicio = ctx;
      if (tot.final && ctx < tot.final * 0.6) tot.compactaciones++;
      tot.maximo = Math.max(tot.maximo, ctx);
      tot.final = ctx;
    } else if (j.type === 'user' && Array.isArray(c)) {
      for (const b of c) {
        if (b.type !== 'tool_result') continue;
        const n = nombres.get(b.tool_use_id) || '?';
        const partes = typeof b.content === 'string' ? [{ type: 'text', text: b.content }] : Array.isArray(b.content) ? b.content : [];
        const e = (resultados[n] ??= { veces: 0, caracteres: 0, imagenes: 0 });
        e.veces++;
        for (const p of partes) {
          if (p.type === 'text') e.caracteres += (p.text || '').length;
          else if (p.type === 'image') { e.imagenes++; tot.imagenes++; }
        }
      }
    }
  }
  // Costo relativo, en "tokens de entrada equivalentes": salida ×5, caché escrita ×1.25, caché leída ×0.1.
  // Son las proporciones públicas de precio de la API de Anthropic; sirven para comparar partes, no para cobrar.
  const eq = { salida: tot.salida * 5, entrada: tot.entrada, cacheEscrita: tot.cacheEscrita * 1.25, cacheLeida: tot.cacheLeida * 0.1 };
  const suma = eq.salida + eq.entrada + eq.cacheEscrita + eq.cacheLeida || 1;
  const reparto = Object.fromEntries(Object.entries(eq).map(([k, v]) => [k, Math.round((v / suma) * 100)]));
  const top = Object.entries(resultados).sort((a, b) => (b[1].caracteres + b[1].imagenes * 6000) - (a[1].caracteres + a[1].imagenes * 6000)).slice(0, 6)
    .map(([nombre, e]) => ({ nombre, ...e }));
  return { ...tot, reparto, resultados: top };
}

export function formatearMedicion(m) {
  const k = (n) => `${Math.round(n / 1000)}k`;
  const lineas = [
    `Llamadas al modelo: ${m.llamadas} · salida ${k(m.salida)} · caché leída ${k(m.cacheLeida)} · caché escrita ${k(m.cacheEscrita)} · entrada nueva ${k(m.entrada)}`,
    `Contexto: empezó en ${k(m.inicio)}, llegó a ${k(m.maximo)}, va en ${k(m.final)} · compactaciones ${m.compactaciones} · imágenes en el contexto ${m.imagenes}`,
    `A dónde se va el costo (aprox.): releer el contexto ${m.reparto.cacheLeida}% · guardar contexto nuevo ${m.reparto.cacheEscrita}% · lo que escribe el modelo ${m.reparto.salida}% · entrada sin caché ${m.reparto.entrada}%`,
    'Lo que más infló el contexto (resultados de herramientas):',
    ...m.resultados.map((r) => `  ${r.nombre}: ${r.veces} veces · ${k(r.caracteres)} caracteres${r.imagenes ? ` · ${r.imagenes} imágenes` : ''}`),
  ];
  if (m.final >= ESCALONES[0]) lineas.push(`Cada mensaje nuevo relee ~${k(m.final)} tokens. Seguir en un chat nuevo baja eso a ~${k(m.inicio)}.`);
  return lineas.join('\n');
}
