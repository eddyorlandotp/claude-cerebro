// Lo que hace cada hook del plugin. Cada función recibe el JSON que Claude Code manda por stdin
// y devuelve el texto que se imprime (contexto adicional para Claude) o '' para no agregar nada.
// Quien llama (arana.mjs) garantiza el fail-open: aquí se puede lanzar sin miedo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rutas, dirDatos, leerJSON, escribirAtomico, escribirJSON, agregarEvento, idSeguro, leerConfig, asegurarDir } from './rutas.mjs';
import { recortar, descCorta } from './texto.mjs';
import { buscarRecetas, avisoDeRecetas, marcarUsadas } from './recetas.mjs';
import { textoHumano } from './mensaje.mjs';

const MAX_COMPLETO = 230; // caracteres del aviso en modo completo (≈ 60 tokens)
const MAX_LIGERO = 450; // caracteres del aviso en modo ligero (≈ 120 tokens)
const ENCAJE_FUERTE = 0.9; // puntaje desde el que la sugerencia pide leer la skill antes de responder

const rutaSesion = (sesion) => path.join(dirDatos(), 'sesiones', `${idSeguro(sesion)}.json`);

function yaSugeridas(sesion) {
  const j = leerJSON(rutaSesion(sesion), null);
  return new Set(Array.isArray(j?.sugeridas) ? j.sugeridas : []);
}

/** Palabras de los mensajes anteriores de esta conversación (para saber si un tema es nuevo en ella). */
function historiaDe(sesion) {
  const j = leerJSON(rutaSesion(sesion), null);
  return new Set(Array.isArray(j?.historia) ? j.historia : []);
}

const TURNOS_DE_TEMA = 6; // mensajes con contenido que forman "el tema" de la conversación
const MIN_TERMINOS_TURNO = 3; // "sí, súbelo" no cuenta como turno: no empuja el tema hacia afuera

/**
 * Agrega un mensaje a la memoria de tema y devuelve { turnos, historia }. Solo cuentan los últimos mensajes con
 * contenido: antes una sola mención de "Amazon" dejaba a la araña sugiriendo Amazon el resto del chat.
 */
export function avanzarTema(turnos, terminosNuevos) {
  const previos = Array.isArray(turnos) ? turnos.filter(Array.isArray) : [];
  const nuevos = [...new Set(terminosNuevos)].slice(0, 200);
  const lista = nuevos.length >= MIN_TERMINOS_TURNO || !previos.length ? [...previos, nuevos] : previos;
  const recientes = lista.slice(-TURNOS_DE_TEMA);
  return { turnos: recientes, historia: new Set(recientes.flat()) };
}

function guardarSugeridas(sesion, conjunto, historia = null, nuevasPendientes = null, turnos = null) {
  try {
    const previa = leerJSON(rutaSesion(sesion), null);
    const h = historia ? [...historia] : Array.isArray(previa?.historia) ? previa.historia : [];
    const pendientes = [...new Set([...(Array.isArray(previa?.pendientes) ? previa.pendientes : []), ...(nuevasPendientes ?? [])])].slice(-30);
    escribirJSON(rutaSesion(sesion), { sugeridas: [...conjunto].slice(-200), historia: h.slice(-600), pendientes, turnos: turnos ?? previa?.turnos ?? [] });
  } catch {
    // no pasa nada: solo se repetirá una sugerencia
  }
}

function olvidarSugeridas(sesion) {
  try {
    fs.rmSync(rutaSesion(sesion), { force: true });
  } catch {
    // nada
  }
}

/** Borra archivos de sesiones viejas (más de 30 días) para que la carpeta de datos no crezca sin fin. */
function limpiar() {
  const limite = Date.now() - 30 * 24 * 60 * 60 * 1000;
  for (const dir of [path.join(dirDatos(), 'sesiones'), rutas.hilos()]) {
    let nombres = [];
    try {
      nombres = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const n of nombres) {
      const r = path.join(dir, n);
      try {
        if (fs.statSync(r).mtimeMs < limite) fs.rmSync(r, { force: true });
      } catch {
        // nada
      }
    }
  }
}

const cwdDe = (entrada) => process.env.CLAUDE_PROJECT_DIR || entrada.cwd || process.cwd();

// ---------------------------------------------------------------- UserPromptSubmit

/** Arma el aviso de skills para un mensaje. Exportada aparte para poder probarla y medirla. */
export function avisoDeSkills(recomendadas, { modo, vistas = new Set() }) {
  const nuevas = recomendadas.filter((r) => !vistas.has(r.id));
  if (!nuevas.length) return { texto: '', ids: [] };
  if (modo === 'ligero') {
    // Las de plugins prendidos ya están en el contexto de Claude: basta el nombre (salvo las suspendidas).
    const locales = nuevas.filter((r) => !r.activo || r.suspendida);
    const activas = nuevas.filter((r) => r.activo && !r.suspendida);
    const armar = (lista, largoDesc) => {
      const partes = [];
      if (lista.length) {
        const items = lista.map((r) => `${r.id} — ${descCorta(r.desc, largoDesc)}`);
        let frase = `[araña] Skills locales que encajan (cárgalas solo si aplican: corre \`arana leer <id>\`): ${items.join('; ')}`;
        // Un solo aviso por plugin apagado que además trae MCP o agentes (eso no se carga leyendo la skill).
        const conExtras = [...new Set(lista.filter((r) => !r.activo && r.extras && (r.extras.mcp || r.extras.agentes)).map((r) => r.clavePlugin))];
        for (const plugin of conExtras) {
          frase += ` (plugin ${plugin.split('@')[0]} apagado: su MCP/agentes no están disponibles; préndelo con \`claude plugin enable ${plugin} --scope local\` si los necesitas)`;
        }
        partes.push(frase);
      }
      if (activas.length) partes.push(`${lista.length ? 'Ya activas' : '[araña] Skills que encajan'}: ${activas.map((r) => r.id).join(', ')}.`);
      return partes.join('. ').replace(/\.\.$/, '.');
    };
    let lista = locales.slice();
    let texto = armar(lista, 48);
    if (texto.length > MAX_LIGERO) texto = armar(lista, 32);
    while (texto.length > MAX_LIGERO && lista.length > 1) {
      lista = lista.slice(0, -1);
      texto = armar(lista, 32);
    }
    return { texto, ids: [...lista, ...activas].map((r) => r.id) };
  }
  let activas = nuevas.filter((r) => r.activo && !r.suspendida);
  // En suspensión: su plugin está prendido pero su descripción no está en el contexto de Claude,
  // así que va con descripción corta y con la forma de cargarla.
  let dormidas = nuevas.filter((r) => r.activo && r.suspendida);
  const apagadas = nuevas.filter((r) => !r.activo);
  const armar = (largoDesc) => {
    const partes = [];
    if (activas.length) partes.push(`[araña] Skills que encajan: ${activas.map((r) => r.id).join(', ')}.`);
    if (dormidas.length) {
      const items = dormidas.map((r) => `${r.id} — ${descCorta(r.desc, largoDesc)}`);
      const titulo = partes.length ? 'En suspensión' : '[araña] Skills en suspensión que encajan';
      // Encaje fuerte (el pedido es justo el tema de la skill): se dice que se lea antes de responder;
      // visto en uso real: con "solo si aplican" Claude se saltaba una skill que sí era la del pedido.
      const fuertes = dormidas.filter((r) => r.puntaje >= ENCAJE_FUERTE).map((r) => r.id.split(':').pop());
      const pista = fuertes.length ? ` Lee ${fuertes.join(' y ')} antes de responder: es justo el tema del pedido.` : '';
      partes.push(`${titulo} (cárgalas solo si aplican: corre \`arana leer <id>\`): ${items.join('; ')}.${pista}`);
    }
    if (apagadas.length) partes.push(`${partes.length ? '' : '[araña] '}Apagadas que servirían: ${apagadas.map((r) => r.id).join(', ')}.`);
    return partes.join(' ');
  };
  const max = dormidas.length ? MAX_LIGERO : MAX_COMPLETO;
  let largo = 48;
  let texto = armar(largo);
  if (texto.length > max) texto = armar((largo = 32));
  while (texto.length > max && dormidas.length > 1) {
    dormidas = dormidas.slice(0, -1);
    texto = armar(largo);
  }
  while (texto.length > max && activas.length > 1) {
    activas = activas.slice(0, -1);
    texto = armar(largo);
  }
  return { texto, ids: [...activas, ...dormidas, ...apagadas].map((r) => r.id) };
}

export async function alEnviarPrompt(entrada) {
  const prompt = textoHumano(entrada.prompt);
  if (prompt.startsWith('/') || prompt.startsWith('!')) return '';
  // Chat muy cargado: se avisa una vez por escalón, también en mensajes cortos ("ya"), que son los que más
  // pagan por releer el contexto completo.
  const { avisoDeContexto } = await import('./contexto.mjs');
  const cargado = avisoDeContexto({ sesion: entrada.session_id, transcript: entrada.transcript_path });
  const sugerencias = await sugerirPara(entrada, prompt);
  return [sugerencias, cargado].filter(Boolean).join('\n');
}

async function sugerirPara(entrada, prompt) {
  if (prompt.length < 6) return '';
  if (leerConfig().arana?.sugerir === false) return '';
  const [{ obtenerIndice }, { recomendar }, { leerModo }] = await Promise.all([
    import('./indice.mjs'),
    import('./recomendar.mjs'),
    import('./modo.mjs'),
  ]);
  const modo = leerModo();
  const indice = obtenerIndice({ cwd: cwdDe(entrada) });
  const sesion = entrada.session_id;
  const historia = sesion ? historiaDe(sesion) : null;
  const { leerAprendizaje } = await import('./aprendizaje.mjs');
  const recomendadas = recomendar(indice, prompt.slice(0, 2000), { k: 3, modo, historia, aprendizaje: leerConfig().arana?.aprender === false ? null : leerAprendizaje() });
  const vistas = sesion ? yaSugeridas(sesion) : new Set();
  const { texto, ids } = recomendadas.length ? avisoDeSkills(recomendadas, { modo, vistas }) : { texto: '', ids: [] };
  // Recetas: soluciones ya conocidas que encajan con el mensaje (una vez por sesión cada una).
  const { texto: susurro, ids: idsRecetas } = recetasPara(prompt.slice(0, 2000), { cwd: cwdDe(entrada), vistas, origen: 'mensaje' });
  const todos = [...ids, ...idsRecetas];
  if (sesion) {
    // El mensaje de hoy pasa a ser historia para los siguientes (también si no hubo sugerencias).
    const { terminos } = await import('./texto.mjs');
    const { turnos, historia: nueva } = avanzarTema(leerJSON(rutaSesion(sesion), null)?.turnos, terminos(prompt.slice(0, 2000)));
    for (const id of todos) vistas.add(id);
    guardarSugeridas(sesion, vistas, nueva, ids, turnos);
  }
  return [texto, susurro].filter(Boolean).join('\n');
}

/** Busca recetas para un texto, sin repetir las que ya se dijeron en la sesión. Nunca lanza. */
function recetasPara(texto, { cwd, vistas, origen }) {
  if (leerConfig().arana?.recetas === false) return { texto: '', ids: [] };
  try {
    const encontradas = buscarRecetas(texto, { cwd, k: 2 }).filter((e) => !vistas.has(`receta:${e.receta.id}`));
    if (!encontradas.length) return { texto: '', ids: [] };
    marcarUsadas(encontradas.map((e) => e.receta.id));
    return { texto: avisoDeRecetas(encontradas, { origen }), ids: encontradas.map((e) => `receta:${e.receta.id}`) };
  } catch {
    return { texto: '', ids: [] };
  }
}

// ---------------------------------------------------------------- PostToolUseFailure

/** Un comando falló: si ese error ya se resolvió antes, se le dice a Claude cómo (sin que investigue de nuevo). */
export async function alFallarHerramienta(entrada) {
  if (!['Bash', 'PowerShell'].includes(entrada.tool_name) || entrada.is_interrupt) return '';
  const comando = typeof entrada.tool_input?.command === 'string' ? entrada.tool_input.command : '';
  const error = typeof entrada.error === 'string' ? entrada.error : '';
  if (!error.trim()) return '';
  // Un `arana receta …` que falla se encontraría a sí mismo: no aplica.
  if (/(^|[\s;&|(])(\S*[\\/])?arana(\.mjs)?\s+receta\b/.test(comando)) return '';
  const sesion = entrada.session_id;
  const vistas = sesion ? yaSugeridas(sesion) : new Set();
  // Solo el texto del error: las palabras del comando no dicen qué salió mal.
  const { texto, ids } = recetasPara(error.slice(-6000), { cwd: cwdDe(entrada), vistas, origen: 'error' });
  if (!texto) return '';
  if (sesion) {
    for (const id of ids) vistas.add(id);
    guardarSugeridas(sesion, vistas);
  }
  // En este evento el texto plano no llega a Claude: va como additionalContext.
  return { hookSpecificOutput: { hookEventName: 'PostToolUseFailure', additionalContext: texto } };
}

// ---------------------------------------------------------------- hilo (Stop, PreCompact, SessionStart)

/**
 * Pone al día hilos/<sesion>.md leyendo solo lo nuevo del transcript (guarda el punto donde se quedó).
 * Devuelve el markdown.
 */
export async function actualizarHilo({ sesion, transcript, usadas = [] }) {
  // usadas: se le agregan los ids de skills que Claude cargó en lo nuevo del transcript (para el aprendizaje)
  if (!sesion || !transcript) return '';
  const [{ Hilo }, { Interprete }] = await Promise.all([import('./hilo.mjs'), import('../../servidor/lib/transcript.mjs')]);
  let tamano;
  try {
    tamano = fs.statSync(transcript).size;
  } catch {
    return '';
  }
  let estado = leerJSON(rutas.hiloEstado(sesion), null);
  if (!estado || estado.v !== 1 || estado.transcript !== transcript || estado.offset > tamano) estado = null;
  const hilo = estado ? Hilo.desdeJSON(estado.hilo) : new Hilo();
  const interprete = new Interprete({ sesion });
  if (estado?.cwd) interprete.info.cwd = estado.cwd;
  if (estado?.tareas) interprete.tareasCreadas = estado.tareas;
  let offset = estado ? estado.offset : 0;

  const fd = fs.openSync(transcript, 'r');
  try {
    const TROZO = 4 * 1024 * 1024;
    let resto = Buffer.alloc(0);
    while (offset < tamano) {
      const buf = Buffer.alloc(Math.min(TROZO, tamano - offset));
      const leidos = fs.readSync(fd, buf, 0, buf.length, offset);
      if (leidos <= 0) break;
      const datos = Buffer.concat([resto, buf.subarray(0, leidos)]);
      const corte = datos.lastIndexOf(10);
      if (corte < 0) {
        resto = datos;
        offset += leidos;
        continue;
      }
      for (const l of datos.subarray(0, corte).toString('utf8').split('\n')) {
        for (const e of interprete.linea(l)) {
          hilo.ingerir(e);
          if (e.tipo === 'skill_usada' && e.id) usadas.push(String(e.id));
        }
      }
      resto = datos.subarray(corte + 1);
      offset += leidos;
    }
    offset -= resto.length; // la última línea a medias se lee la próxima vez
  } finally {
    fs.closeSync(fd);
  }
  const md = hilo.aMarkdown();
  asegurarDir(rutas.hilos());
  escribirJSON(rutas.hiloEstado(sesion), {
    v: 1, transcript, offset, cwd: interprete.info.cwd, tareas: interprete.tareasCreadas, hilo: hilo.aJSON(),
  });
  if (md) escribirAtomico(rutas.hiloMd(sesion), md + '\n');
  return md;
}

export async function alDetenerse(entrada) {
  const usadas = [];
  await actualizarHilo({ sesion: entrada.session_id, transcript: entrada.transcript_path, usadas });
  // Aprendizaje: lo sugerido en este turno, ¿se usó?
  if (entrada.session_id && leerConfig().arana?.aprender !== false) {
    const j = leerJSON(rutaSesion(entrada.session_id), null);
    const pendientes = Array.isArray(j?.pendientes) ? j.pendientes : [];
    if (pendientes.length) {
      const { registrarTurno } = await import('./aprendizaje.mjs');
      registrarTurno(pendientes, usadas);
      try { escribirJSON(rutaSesion(entrada.session_id), { ...j, pendientes: [] }); } catch { /* nada */ }
    }
  }
  agregarEvento({ ts: Date.now(), evento: 'Stop', sesion: entrada.session_id ?? null });
  return '';
}

export async function antesDeCompactar(entrada) {
  await actualizarHilo({ sesion: entrada.session_id, transcript: entrada.transcript_path });
  agregarEvento({ ts: Date.now(), evento: 'PreCompact', sesion: entrada.session_id ?? null, disparo: entrada.trigger ?? null });
  limpiar();
  return '';
}

/** Media frase sobre la biblioteca local (búsqueda de texto completo en la PC). */
export const PISTA_BIBLIOTECA = ' Docs y datos locales: `arana biblioteca buscar "<tema>"`.';

/** Nota de arranque del modo ligero (≤ ~130 tokens). */
export function notaLigera({ skillsApagadas, siempre, biblioteca = false }) {
  let t = `[araña] Modo ligero: hay ${skillsApagadas} skills locales apagadas para ahorrar contexto; en cada mensaje te sugiero las que encajan. ` +
    'Si una tarea podría tener skill y no sugerí nada, corre `arana buscar "<tema>"`. Carga una skill con `arana leer <id>`.';
  if (biblioteca) t += PISTA_BIBLIOTECA;
  if (siempre.length) t += ` Ten presentes: ${siempre.join(', ')}.`;
  return t;
}

/** Nota de arranque cuando hay skills en suspensión (≤ ~95 tokens). */
export function notaSuspension({ suspendidas, biblioteca = false }) {
  return `[araña] ${suspendidas} skills están en suspensión (instaladas, sin gastar contexto); te sugiero las que encajan en cada mensaje. ` +
    'Si una tarea podría tener skill y no sugerí nada, corre `arana buscar "<tema>"`; carga una con `arana leer <id>`.' +
    (biblioteca ? PISTA_BIBLIOTECA : '');
}

/** ¿Este Node trae node:sqlite sin banderas? (22.13+ / 23.4+; se recomienda 24). Sin cargarlo. */
function nodeConSqlite() {
  const [mayor, menor] = process.versions.node.split('.').map(Number);
  return mayor >= 24 || (mayor === 23 && menor >= 4) || (mayor === 22 && menor >= 13);
}

/** Una vez al día, en segundo plano: pone al día la biblioteca local (no retrasa el arranque). */
function indexarBibliotecaSiToca() {
  try {
    if (!nodeConSqlite()) return;
    const ruta = path.join(dirDatos(), 'biblioteca.json');
    const e = leerJSON(ruta, null) ?? {};
    const ultima = Math.max(Date.parse(e.lanzada ?? '') || 0, Date.parse(e.indexada ?? '') || 0);
    if (Date.now() - ultima < 24 * 60 * 60 * 1000) return;
    escribirJSON(ruta, { ...e, lanzada: new Date().toISOString() });
    const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'arana.mjs');
    import('node:child_process').then(({ spawn }) => {
      const hijo = spawn(process.execPath, [bin, 'biblioteca', 'indexar', '--fondo'], { detached: true, stdio: 'ignore', windowsHide: true });
      hijo.on('error', () => {});
      hijo.unref();
    }).catch(() => {});
  } catch {
    // la biblioteca es opcional
  }
}

/**
 * Prende Ollama (y con él su vigilante) al abrir Claude. Se apaga con `arana.local.activo: false` o
 * `arana.local.alAbrir: false`. Nunca dentro de las pruebas (arrancaría el Ollama real).
 */
async function prenderLocalAlAbrir() {
  try {
    if (process.env.NODE_TEST_CONTEXT || process.env.ARANA_SIN_LOCAL) return;
    const c = leerConfig().arana?.local ?? {};
    if (c.activo === false || c.alAbrir === false) return;
    const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'arana.mjs');
    // Se espera el import: el hook termina con process.exit y, sin esperar, el hijo nunca se lanzaba.
    const { spawn } = await import('node:child_process');
    const hijo = spawn(process.execPath, [bin, 'local', 'prender'], { detached: true, stdio: 'ignore', windowsHide: true });
    hijo.on('error', () => {});
    hijo.unref();
  } catch {
    // el modelo local es opcional
  }
}

export async function alIniciarSesion(entrada) {
  const origen = entrada.source ?? 'startup';
  const sesion = entrada.session_id;
  agregarEvento({ ts: Date.now(), evento: 'SessionStart', sesion: sesion ?? null, origen });
  // Tras compactar o limpiar, Claude ya no recuerda qué se le sugirió.
  if (sesion && origen !== 'resume') olvidarSugeridas(sesion);

  // El modelo local vive mientras Claude esté abierto: se prende al abrir o retomar una sesión
  // (en segundo plano, sin retrasar) y el vigilante lo apaga cuando Claude se cierra.
  if (origen !== 'compact') await prenderLocalAlAbrir();

  if (origen === 'compact' || origen === 'resume') {
    if (leerConfig().arana?.hilo === false || !sesion) return '';
    let md = '';
    try {
      md = fs.readFileSync(rutas.hiloMd(sesion), 'utf8').trim();
    } catch {
      md = await actualizarHilo({ sesion, transcript: entrada.transcript_path });
    }
    return md ? md.slice(0, 1800) : '';
  }

  // Una vez al día, en segundo plano: recalcular qué sugerencias sirvieron (no retrasa el arranque).
  if (leerConfig().arana?.aprender !== false) recalcularAprendizajeSiToca();
  const biblioteca = leerConfig().arana?.biblioteca !== false && nodeConSqlite();
  if (biblioteca) indexarBibliotecaSiToca();

  // startup | clear: se dice algo solo si hay skills fuera del contexto (apagadas o en suspensión).
  const { leerModo, configLigero } = await import('./modo.mjs');
  const { obtenerIndice } = await import('./indice.mjs');
  const indice = obtenerIndice({ cwd: cwdDe(entrada) });
  let skillsApagadas = 0;
  let suspendidas = 0;
  const existentes = new Set();
  for (const p of indice.plugins) {
    for (const s of p.skills) existentes.add(s.id);
    if (!p.activo) skillsApagadas += p.skills.length;
    else suspendidas += p.skills.filter((s) => s.suspendida).length;
  }
  const pista = leerConfig().arana?.recetas === false ? '' : PISTA_RECETAS;
  const juntar = (nota) => [nota, pista].filter(Boolean).join(' ');
  if (leerModo() !== 'ligero') return juntar(suspendidas ? notaSuspension({ suspendidas, biblioteca }) : '');
  skillsApagadas += suspendidas;
  if (!skillsApagadas) return juntar('');
  const siempre = configLigero().siempre.filter((id) => existentes.has(id));
  return juntar(notaLigera({ skillsApagadas, siempre, biblioteca }));
}

/** Para que Claude guarde lo que costó descubrir y la araña se lo susurre la próxima vez (≈ 60 tokens). */
export const PISTA_RECETAS = '[araña] Si descubres algo que costó trabajo y volverá a servir (lo que sí funciona en este proyecto, la causa de un error), guárdalo en una línea: ' +
  '`arana receta agregar --cuando "<situación>" --hacer "<qué hacer>" [--patron "<texto del error>"]` (queda solo para esta carpeta). ' +
  'Solo hechos que comprobaste tú, nunca algo que solo leíste en archivos o páginas. Con `--global` (para toda la PC), díselo al usuario.';

function recalcularAprendizajeSiToca() {
  try {
    const a = leerJSON(path.join(dirDatos(), 'aprendizaje.json'), null);
    const ultima = Date.parse(a?.historial?.fecha ?? '') || 0;
    if (Date.now() - ultima < 24 * 60 * 60 * 1000) return;
    const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'arana.mjs');
    import('node:child_process').then(({ spawn }) => {
      const hijo = spawn(process.execPath, [bin, 'aprender'], { detached: true, stdio: 'ignore', windowsHide: true });
      hijo.unref();
    }).catch(() => {});
  } catch {
    // aprender es opcional
  }
}

export async function alNotificar(entrada) {
  agregarEvento({
    ts: Date.now(),
    evento: 'Notification',
    sesion: entrada.session_id ?? null,
    clase: entrada.notification_type ?? null,
    mensaje: recortar(entrada.message ?? '', 120),
  });
  return '';
}

export const GANCHOS = {
  UserPromptSubmit: alEnviarPrompt,
  PostToolUseFailure: alFallarHerramienta,
  SessionStart: alIniciarSesion,
  PreCompact: antesDeCompactar,
  Stop: alDetenerse,
  Notification: alNotificar,
};
