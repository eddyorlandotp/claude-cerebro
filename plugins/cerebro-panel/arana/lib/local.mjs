// Modelo local (Ollama) para resumir o contestar sobre textos largos sin meterlos al contexto de Claude.
// Solo habla con la API de Ollama en 127.0.0.1:11434; nunca manda nada a otra dirección.
// Regla dura del usuario: nada de esto sigue vivo cuando Claude se cierra. Por eso cada vez que se
// arranca o se usa Ollama se asegura el vigilante (lib/vigilante.mjs), que lo apaga todo si Claude no está.
// Nada aquí arranca solo: Ollama se prende bajo demanda (resumir, preguntar, `arana local prender`).
//
// Todas las funciones aceptan un objeto `d` con dependencias inyectables (fetch, spawn, spawnSync, existe,
// dormir, ahora, env, plataforma, config, datos, vigilante) para poder probarlas sin Ollama real.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { dirDatos, leerConfig, rutas, asegurarDir } from './rutas.mjs';
import { terminos } from './texto.mjs';

export const HOST = '127.0.0.1:11434';
export const API = `http://${HOST}`;
export const MODELO_DEFECTO = 'gemma3:12b';
export const CTX_DEFECTO = 8192;
export const MAX_ENTRADA = 2 * 1024 * 1024;
export const NOTA_RESUMEN = 'resumen de modelo local: verifica en el original lo que sea crítico';
export const NOTA_RESPUESTA = 'respuesta de modelo local: verifica en el original lo que sea crítico';
export const NO_ESTA = 'no está en el texto';
const CARACTERES_POR_TOKEN = 3; // conservador para español con código (gemma ronda 3.5–4)

export class LocalApagado extends Error {
  constructor() {
    super(`El modelo local está desactivado (arana.local.activo: false en ${rutas.config()}). Para usarlo, quita esa línea o ponla en true.`);
    this.code = 'LOCAL_APAGADO';
  }
}

const dormirReal = (ms) => new Promise((r) => setTimeout(r, ms));
const viveReal = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code === 'EPERM';
  }
};
const existeReal = (p) => {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
};

/** Junta las dependencias inyectadas con las reales. */
export function deps(d = {}) {
  return {
    fetch: d.fetch ?? ((...a) => globalThis.fetch(...a)),
    spawn: d.spawn ?? spawn,
    spawnSync: d.spawnSync ?? spawnSync,
    existe: d.existe ?? existeReal,
    vive: d.vive ?? viveReal,
    dormir: d.dormir ?? dormirReal,
    ahora: d.ahora ?? Date.now,
    env: d.env ?? process.env,
    plataforma: d.plataforma ?? process.platform,
    config: d.config ?? leerConfig(),
    datos: d.datos ?? dirDatos(),
    vigilante: d.vigilante ?? (async (op) => (await import('./vigilante.mjs')).iniciarVigilante(op)),
    ...d,
  };
}

/** Configuración `arana.local` de config.json con sus valores por defecto. */
export function configLocal(config = leerConfig()) {
  const c = config?.arana?.local ?? {};
  const ctx = Math.floor(Number(c.num_ctx ?? c.numCtx));
  return {
    activo: c.activo !== false,
    modelo: typeof c.modelo === 'string' && c.modelo.trim() ? c.modelo.trim() : MODELO_DEFECTO,
    numCtx: Number.isFinite(ctx) && ctx >= 2048 ? ctx : CTX_DEFECTO,
  };
}

export const rutaPidOllama = (datos = dirDatos()) => path.join(datos, 'ollama.pid');

// ---------------------------------------------------------------- API (solo 127.0.0.1)

async function pedir(d, ruta, cuerpo = null, ms = 5000) {
  const url = API + ruta;
  if (!url.startsWith(`${API}/`)) throw new Error('solo se habla con Ollama en 127.0.0.1');
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  t.unref?.();
  try {
    const r = await d.fetch(url, cuerpo
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: c.signal }
      : { signal: c.signal });
    if (!r.ok) {
      let detalle = '';
      try {
        detalle = (await r.text()).slice(0, 300);
      } catch {
        // sin cuerpo
      }
      throw new Error(`Ollama respondió ${r.status}${detalle ? `: ${detalle}` : ''}`);
    }
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

/** ¿Responde la API? Devuelve la versión o null. */
export async function vivo(dIn) {
  const d = deps(dIn);
  try {
    const j = await pedir(d, '/api/version', null, 1500);
    return j?.version ?? '?';
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- ejecutable

/** Ruta del ejecutable de Ollama: PATH primero, luego las carpetas de instalación comunes. */
export function buscarOllama(dIn) {
  const d = deps(dIn);
  const win = d.plataforma === 'win32';
  const p = win ? path.win32 : path.posix;
  const nombre = win ? 'ollama.exe' : 'ollama';
  const PATH = d.env.PATH ?? d.env.Path ?? '';
  for (const dir of PATH.split(win ? ';' : ':').filter(Boolean)) {
    const c = p.join(dir.replace(/^"|"$/g, ''), nombre);
    if (d.existe(c)) return c;
  }
  const home = d.env.HOME ?? d.env.USERPROFILE ?? os.homedir();
  const candidatos = win
    ? [
        d.env.LOCALAPPDATA && p.join(d.env.LOCALAPPDATA, 'Programs', 'Ollama', 'ollama.exe'),
        d.env.ProgramFiles && p.join(d.env.ProgramFiles, 'Ollama', 'ollama.exe'),
      ]
    : d.plataforma === 'darwin'
      ? ['/opt/homebrew/bin/ollama', '/usr/local/bin/ollama', '/Applications/Ollama.app/Contents/Resources/ollama']
      : ['/usr/local/bin/ollama', '/usr/bin/ollama', p.join(home, '.local', 'bin', 'ollama')];
  return candidatos.filter(Boolean).find((c) => d.existe(c)) ?? null;
}

// ---------------------------------------------------------------- prender / apagar

/**
 * Deja Ollama respondiendo en 127.0.0.1:11434 y el vigilante corriendo.
 * Si la API no contesta, lanza `ollama serve` separado y oculto, espera hasta 20 s y guarda su pid.
 */
export async function asegurar(dIn) {
  const d = deps(dIn);
  if (!configLocal(d.config).activo) throw new LocalApagado();
  // El vigilante va primero: si algo falla a medias, igual queda quien apague todo al cerrar Claude.
  try {
    await d.vigilante({ datos: d.datos });
  } catch (e) {
    // sin vigilante no se debe arrancar nada
    throw new Error(`No pude arrancar el vigilante (arana vigilante): ${e?.message ?? e}. No prendo Ollama sin él.`);
  }
  const t0 = d.ahora();
  const version = await vivo(d);
  if (version) return { arrancado: false, version, segundos: 0 };
  const exe = buscarOllama(d);
  if (!exe) throw new Error('No encontré el ejecutable de Ollama (ni en el PATH ni en la carpeta de instalación).');
  asegurarDir(d.datos);
  let salida = 'ignore';
  try {
    salida = fs.openSync(path.join(d.datos, 'ollama.log'), 'a');
  } catch {
    // sin bitácora
  }
  const hijo = d.spawn(exe, ['serve'], {
    detached: true,
    stdio: ['ignore', salida, salida],
    windowsHide: true,
    env: { ...d.env, OLLAMA_HOST: HOST },
  });
  hijo.on?.('error', () => {});
  hijo.unref?.();
  if (typeof salida === 'number') {
    try {
      fs.closeSync(salida);
    } catch {
      // ya cerrado
    }
  }
  if (hijo.pid) fs.writeFileSync(rutaPidOllama(d.datos), `${hijo.pid}\n`);
  while (d.ahora() - t0 < 20000) {
    await d.dormir(250);
    const v = await vivo(d);
    if (v) return { arrancado: true, version: v, pid: hijo.pid, segundos: (d.ahora() - t0) / 1000 };
  }
  await apagar(d);
  throw new Error(`Ollama no respondió en 20 s. Revisa ${path.join(d.datos, 'ollama.log')}`);
}

/** Modelos cargados según /api/ps, con dónde corren (GPU, CPU o mezcla). */
export async function cargados(dIn) {
  const d = deps(dIn);
  const j = await pedir(d, '/api/ps', null, 3000);
  return (j?.models ?? []).map((m) => {
    const size = Number(m.size) || 0;
    const vram = Number(m.size_vram) || 0;
    const pct = size ? Math.round((vram / size) * 100) : 0;
    const donde = pct >= 99 ? 'GPU' : pct <= 0 ? 'CPU' : `mixto (${pct}% en GPU)`;
    return { nombre: m.name ?? m.model, size, sizeVram: vram, donde, expira: m.expires_at ?? null };
  });
}

const IMAGENES_WIN = ['ollama app.exe', 'ollama.exe'];

/** Cuántos procesos de cada imagen de Ollama hay en Windows (tasklist). */
export function contarOllamaWin(d) {
  const cuenta = Object.fromEntries(IMAGENES_WIN.map((i) => [i, 0]));
  const x = d.spawnSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true, timeout: 15000 });
  for (const l of String(x.stdout ?? '').split(/\r?\n/)) {
    const m = /^"([^"]*)"/.exec(l.trim());
    const nombre = m?.[1].toLowerCase();
    if (nombre && nombre in cuenta) cuenta[nombre]++;
  }
  return cuenta;
}

function matarArbol(d, pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  if (d.plataforma === 'win32') {
    return d.spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, timeout: 15000 }).status === 0;
  }
  try {
    process.kill(-pid, 'SIGTERM'); // es líder de su grupo (detached): se lleva a los runners
    return true;
  } catch {
    try {
      process.kill(pid, 'SIGTERM');
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Descarga el modelo y detiene todos los Ollama que arrancamos; en Windows también cualquier
 * `ollama.exe` / `ollama app.exe` que quede (el usuario no quiere ninguno vivo).
 */
export async function apagar(dIn) {
  const d = deps(dIn);
  const r = { descargados: [], detenidos: [], quedaApi: false, quedan: 0 };
  if (await vivo(d)) {
    let lista = [];
    try {
      lista = await cargados(d);
    } catch {
      lista = [];
    }
    for (const m of lista) {
      try {
        await pedir(d, '/api/generate', { model: m.nombre, keep_alive: 0 }, 10000);
        r.descargados.push(m.nombre);
      } catch {
        // se va de todos modos al matar el proceso
      }
    }
  }
  const archivo = rutaPidOllama(d.datos);
  let pid = null;
  try {
    pid = Number(fs.readFileSync(archivo, 'utf8').trim()) || null;
  } catch {
    pid = null;
  }
  // Lo que se reporta sale de revisar quién vive antes y después (el código de salida de taskkill /T engaña).
  if (pid && d.vive(pid)) {
    matarArbol(d, pid);
    for (let i = 0; i < 8 && d.vive(pid); i++) await d.dormir(250);
    if (!d.vive(pid)) r.detenidos.push(`pid ${pid} (el que arrancó la araña)`);
  }
  fs.rmSync(archivo, { force: true });
  if (d.plataforma === 'win32') {
    const antes = contarOllamaWin(d);
    for (const imagen of IMAGENES_WIN) {
      if (antes[imagen]) d.spawnSync('taskkill', ['/IM', imagen, '/T', '/F'], { windowsHide: true, timeout: 15000 });
    }
    const despues = contarOllamaWin(d);
    for (const imagen of IMAGENES_WIN) {
      if (antes[imagen] > despues[imagen]) r.detenidos.push(`${antes[imagen] - despues[imagen]} ${imagen}`);
    }
    r.quedan = IMAGENES_WIN.reduce((a, i) => a + despues[i], 0);
  }
  for (let i = 0; i < 20; i++) {
    if (!(await vivo(d))) return r;
    await d.dormir(250);
  }
  r.quedaApi = true;
  return r;
}

/** Estado para `arana local estado`. */
export async function estado(dIn) {
  const d = deps(dIn);
  const c = configLocal(d.config);
  const version = await vivo(d);
  let modelos = [];
  if (version) {
    try {
      modelos = await cargados(d);
    } catch {
      modelos = [];
    }
  }
  let propio = null;
  try {
    propio = Number(fs.readFileSync(rutaPidOllama(d.datos), 'utf8').trim()) || null;
  } catch {
    propio = null;
  }
  return { ...c, version, modelos, propio };
}

/** Carga el modelo en memoria sin generar nada (para `arana local prender`). */
export async function precargar(dIn) {
  const d = deps(dIn);
  const c = configLocal(d.config);
  const t0 = d.ahora();
  await pedir(d, '/api/generate', { model: c.modelo, keep_alive: '5m', options: { num_ctx: c.numCtx } }, 5 * 60 * 1000);
  return { segundos: (d.ahora() - t0) / 1000 };
}

/**
 * Una llamada a /api/generate (sin streaming). Asegura Ollama y el vigilante antes.
 * Devuelve { texto, evalCount, evalDuration, promptEvalCount, loadDuration, totalDuration }.
 */
export async function generar({ prompt, sistema = '', maxTokens = 600, temperatura = 0.2 } = {}, dIn) {
  const d = deps(dIn);
  const c = configLocal(d.config);
  if (!c.activo) throw new LocalApagado();
  await asegurar(d);
  const j = await pedir(d, '/api/generate', {
    model: c.modelo,
    prompt: String(prompt ?? ''),
    system: sistema || undefined,
    stream: false,
    keep_alive: '5m',
    options: { num_ctx: c.numCtx, num_predict: maxTokens, temperature: temperatura },
  }, 10 * 60 * 1000);
  return {
    texto: String(j?.response ?? '').trim(),
    evalCount: Number(j?.eval_count) || 0,
    evalDuration: Number(j?.eval_duration) || 0,
    promptEvalCount: Number(j?.prompt_eval_count) || 0,
    loadDuration: Number(j?.load_duration) || 0,
    totalDuration: Number(j?.total_duration) || 0,
  };
}

// ---------------------------------------------------------------- trozos

const ENCABEZADO = /^#{1,3}[ \t]+\S/;
const CERCA = /^[ \t]{0,3}(```|~~~)/;
const tam = (p) => p.lineas.reduce((a, l) => a + l.length + 1, 0);

/** Junta piezas consecutivas en trozos de ≤ max caracteres (una pieza nunca se parte aquí). */
function empacar(piezas, max) {
  const salida = [];
  let actual = null;
  for (const p of piezas) {
    if (actual && tam(actual) + tam(p) > max) {
      salida.push(actual);
      actual = null;
    }
    if (!actual) actual = { nums: [], lineas: [] };
    actual.nums.push(...p.nums);
    actual.lineas.push(...p.lineas);
  }
  if (actual) salida.push(actual);
  return salida;
}

/** Parte una pieza grande: por párrafos, luego por líneas y, si una línea sola es enorme, a pedazos. */
function partir(p, max) {
  if (tam(p) <= max) return [p];
  const parrafos = [];
  let act = null;
  p.lineas.forEach((l, k) => {
    if (!act) act = { nums: [], lineas: [] };
    act.nums.push(p.nums[k]);
    act.lineas.push(l);
    if (!l.trim()) {
      parrafos.push(act);
      act = null;
    }
  });
  if (act) parrafos.push(act);
  if (parrafos.length > 1) return empacar(parrafos.flatMap((x) => partir(x, max)), max);
  if (p.lineas.length > 1) return empacar(p.lineas.map((l, k) => partir({ nums: [p.nums[k]], lineas: [l] }, max)).flat(), max);
  const l = p.lineas[0];
  const salida = [];
  for (let k = 0; k < l.length; k += max - 1) salida.push({ nums: [p.nums[0]], lineas: [l.slice(k, k + max - 1)] });
  return salida;
}

/**
 * Parte un texto en trozos de ≤ max caracteres, cortando de preferencia en encabezados markdown
 * (fuera de bloques de código), luego en párrafos. Cada trozo conserva el número real de cada línea.
 * Devuelve [{ inicio, fin, nums, lineas, texto }].
 */
export function trocear(texto, max = 6000) {
  const lineas = String(texto ?? '').split(/\r?\n/);
  const bloques = [];
  let act = { nums: [], lineas: [] };
  let enCodigo = null;
  lineas.forEach((l, i) => {
    const cerca = CERCA.exec(l);
    const titulo = !enCodigo && !cerca && ENCABEZADO.test(l);
    if (cerca) {
      if (!enCodigo) enCodigo = cerca[1];
      else if (l.trim().startsWith(enCodigo)) enCodigo = null;
    }
    if (titulo && act.lineas.some((x) => x.trim())) {
      bloques.push(act);
      act = { nums: [], lineas: [] };
    }
    act.nums.push(i + 1);
    act.lineas.push(l);
  });
  if (act.lineas.some((x) => x.trim())) bloques.push(act);
  return empacar(bloques.flatMap((b) => partir(b, max)), max)
    .filter((t) => t.lineas.some((x) => x.trim()))
    .map((t) => ({ ...t, inicio: t.nums[0], fin: t.nums[t.nums.length - 1], texto: t.lineas.join('\n') }));
}

/** Caracteres de entrada que caben dejando lugar a la instrucción y a la respuesta. */
export function presupuesto(numCtx, reservaTokens) {
  return Math.max(2000, (numCtx - reservaTokens - 400) * CARACTERES_POR_TOKEN);
}

// ---------------------------------------------------------------- resumir (map-reduce)

const SISTEMA_RESUMEN = 'Resumes documentos con fidelidad. Escribe siempre en español. No inventes nada que no esté en el texto. ' +
  'Conserva tal cual nombres, comandos, cifras, versiones y términos técnicos. Sin preámbulos: entrega solo el resumen.';

function sumar(total, r) {
  total.llamadas++;
  total.evalCount += r.evalCount || 0;
  total.evalDuration += r.evalDuration || 0;
  total.promptEvalCount += r.promptEvalCount || 0;
}

/**
 * Resume un texto. Si no cabe en el contexto, lo parte por encabezados/párrafos, resume cada trozo
 * en orden y luego resume los resúmenes (en varias rondas si hace falta).
 * `generar` se inyecta: async ({ prompt, sistema, maxTokens, temperatura }) => { texto, ... }.
 */
export async function resumir(texto, { palabras = 150, enfoque = '', numCtx = CTX_DEFECTO, generar: gen, avisar = null } = {}) {
  palabras = Math.max(20, Math.min(2000, Math.floor(Number(palabras)) || 150));
  const extra = enfoque ? ` Prioriza lo que importa para: ${enfoque}.` : '';
  const tokensSalida = (p) => Math.ceil(p * 2.2) + 80;
  const parcial = Math.max(80, Math.min(300, Math.round(palabras * 1.5)));
  const max = presupuesto(numCtx, tokensSalida(Math.max(palabras, parcial)));
  const total = { llamadas: 0, evalCount: 0, evalDuration: 0, promptEvalCount: 0, trozos: 0, rondas: 0 };
  const pedirA = async (prompt, p) => {
    const r = await gen({ prompt, sistema: SISTEMA_RESUMEN, maxTokens: tokensSalida(p), temperatura: 0.2 });
    sumar(total, r);
    return r.texto.trim();
  };
  const trozos = trocear(texto, max);
  total.trozos = trozos.length;
  if (trozos.length <= 1) {
    const cuerpo = trozos[0]?.texto ?? '';
    const resumen = await pedirA(`Resume el siguiente texto en máximo ${palabras} palabras.${extra}\n\n<<<\n${cuerpo}\n>>>`, palabras);
    return { resumen, ...total };
  }
  let partes = [];
  for (let i = 0; i < trozos.length; i++) {
    avisar?.(`trozo ${i + 1}/${trozos.length}`);
    partes.push(await pedirA(
      `Esta es la parte ${i + 1} de ${trozos.length} de un documento largo. Resúmela en máximo ${parcial} palabras.${extra}\n\n<<<\n${trozos[i].texto}\n>>>`,
      parcial,
    ));
  }
  // Reduce: mientras los resúmenes juntos no quepan, se resumen por grupos (en orden).
  for (;;) {
    total.rondas++;
    const etiquetadas = partes.map((s, i) => ({ nums: [i], lineas: [`[Parte ${i + 1}]`, s, ''] }));
    const grupos = empacar(etiquetadas, max);
    if (grupos.length <= 1 || total.rondas > 6) {
      const unido = partes.map((s, i) => `[Parte ${i + 1}]\n${s}`).join('\n\n');
      const resumen = await pedirA(
        `Estos son resúmenes parciales, en orden, de las partes de un mismo documento. Únelos en un solo resumen de máximo ${palabras} palabras, sin repetir ideas.${extra}\n\n${unido}`,
        palabras,
      );
      return { resumen, ...total };
    }
    const nuevas = [];
    for (const g of grupos) {
      nuevas.push(await pedirA(
        `Estos son resúmenes parciales consecutivos de un documento. Únelos en máximo ${parcial} palabras, en orden.${extra}\n\n${g.lineas.join('\n')}`,
        parcial,
      ));
    }
    partes = nuevas;
  }
}

// ---------------------------------------------------------------- preguntar

const SISTEMA_PREGUNTA = 'Contestas preguntas usando SOLO el texto que se te da, nunca lo que sepas por fuera. Escribe en español. ' +
  `Si el texto no contiene la respuesta, contesta exactamente: ${NO_ESTA}`;

/** Elige los trozos más relevantes para la pregunta (coincidencia de términos con peso idf) hasta llenar el presupuesto. */
export function elegirTrozos(trozos, pregunta, max) {
  const total = trozos.reduce((a, t) => a + t.texto.length + t.lineas.length * 8, 0);
  if (total <= max) return { elegidos: trozos, puntuados: trozos.length };
  const q = [...new Set(terminos(pregunta))];
  const conjuntos = trozos.map((t) => new Set(terminos(t.texto)));
  const df = new Map(q.map((x) => [x, conjuntos.filter((s) => s.has(x)).length]));
  const n = trozos.length;
  const puntos = trozos.map((t, i) => ({ t, i, p: q.reduce((a, x) => a + (conjuntos[i].has(x) ? Math.log(1 + n / df.get(x)) : 0), 0) }));
  const conPuntos = puntos.filter((x) => x.p > 0).sort((a, b) => b.p - a.p || a.i - b.i);
  const orden = conPuntos.length ? conPuntos : puntos;
  const elegidos = [];
  let usado = 0;
  for (const x of orden) {
    const c = x.t.texto.length + x.t.lineas.length * 8;
    if (usado + c > max) continue;
    elegidos.push(x);
    usado += c;
  }
  return { elegidos: elegidos.sort((a, b) => a.i - b.i).map((x) => x.t), puntuados: conPuntos.length };
}

/**
 * Contesta una pregunta solo con el texto, citando líneas. Las líneas citadas se devuelven copiadas
 * del texto original (no de lo que diga el modelo). Si no está, `noEsta: true`.
 */
export async function preguntar(texto, pregunta, { numCtx = CTX_DEFECTO, generar: gen } = {}) {
  const max = presupuesto(numCtx, 700) - String(pregunta).length;
  const trozos = trocear(texto, 1500);
  const { elegidos } = elegirTrozos(trozos, pregunta, max);
  const lineaDe = new Map();
  for (const t of elegidos) t.nums.forEach((num, k) => { if (!lineaDe.has(num)) lineaDe.set(num, t.lineas[k]); });
  const cuerpo = elegidos
    .map((t) => t.lineas.map((l, k) => `L${t.nums[k]}: ${l}`).join('\n'))
    .join('\n[…]\n');
  const prompt = `Texto (cada línea empieza con su número):\n<<<\n${cuerpo}\n>>>\n\nPregunta: ${pregunta}\n\n` +
    'Contesta breve, solo con lo que dice el texto. Luego escribe "Citas:" y, una por renglón, las líneas que respaldan la respuesta ' +
    `con el formato L<número>: <texto de esa línea>. Si la respuesta no está en el texto, contesta solo: ${NO_ESTA}`;
  const r = await gen({ prompt, sistema: SISTEMA_PREGUNTA, maxTokens: 600, temperatura: 0 });
  const crudo = r.texto.trim();
  const corte = crudo.search(/\n?\s*\**citas\**\s*:/i);
  const respuesta = (corte >= 0 ? crudo.slice(0, corte) : crudo).trim();
  const vistos = new Set();
  const citas = [];
  const invalidas = [];
  for (const m of crudo.matchAll(/\bL(\d+)\b/g)) {
    const num = Number(m[1]);
    if (vistos.has(num)) continue;
    vistos.add(num);
    if (lineaDe.has(num)) citas.push({ num, linea: lineaDe.get(num) });
    else invalidas.push(num);
  }
  const normal = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const noEsta = normal(respuesta).includes(normal(NO_ESTA)) && respuesta.length < 120;
  return {
    noEsta,
    respuesta: noEsta ? NO_ESTA : respuesta,
    citas: noEsta ? [] : citas.sort((a, b) => a.num - b.num),
    invalidas,
    trozosEnviados: elegidos.length,
    trozosTotales: trozos.length,
    stats: r,
  };
}

/** Texto final de `arana preguntar`. */
export function formatearRespuesta(r) {
  if (r.noEsta) return NO_ESTA;
  const salida = [r.respuesta];
  if (r.citas.length) {
    salida.push('', 'Líneas de apoyo (copiadas del archivo):');
    for (const c of r.citas) salida.push(`  L${c.num}: ${c.linea.trim()}`);
  } else {
    salida.push('', '(el modelo no citó ninguna línea que exista en lo que leyó: no confíes en esta respuesta sin revisar el original)');
  }
  if (r.invalidas.length) salida.push(`(citó líneas que no le mostré: ${r.invalidas.map((n) => 'L' + n).join(', ')}; se descartaron)`);
  return salida.join('\n');
}

/** Lee un archivo o stdin ('-') con tope de 2 MB. */
export function leerEntrada(fuente, { leer = fs.readFileSync, stat = fs.statSync } = {}) {
  if (fuente !== '-') {
    const st = stat(fuente);
    if (st.size > MAX_ENTRADA) throw new Error(`${fuente} pesa ${(st.size / 1048576).toFixed(1)} MB; el tope es 2 MB. Recorta primero (p. ej. la parte que importa con grep o sed).`);
  }
  const buf = leer(fuente === '-' ? 0 : fuente);
  if (buf.length > MAX_ENTRADA) throw new Error('La entrada pasa de 2 MB; recórtala primero.');
  return buf.toString('utf8');
}
