// Biblioteca local: búsqueda de texto completo (SQLite FTS5) sobre las skills instaladas, sus datos
// (references/, datos/, plantillas/) y los espejos de documentación. Corre en la PC, sin red y sin IA:
// Claude pide un pasaje de 600 caracteres en vez de leer archivos enteros.
//
// node:sqlite se importa solo dentro de las funciones (import dinámico): en Node viejo el resto de la
// araña sigue funcionando y estos comandos dicen en una línea qué falta.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dirDatos, asegurarDir, leerJSON, escribirJSON } from './rutas.mjs';
import { terminos, normalizar, tokenizar } from './texto.mjs';
import { trocearArchivo, MAX_ARCHIVO } from './biblioteca-trozos.mjs';

export const SIN_SQLITE = 'La biblioteca local necesita Node 24 o más reciente (este Node no trae node:sqlite).';
const VERSION_ESQUEMA = '1';
const EXT_DOCS = new Set(['.md', '.mdx', '.txt', '.rst']);
const SALTAR_DIRS = new Set(['.git', 'node_modules']);
const MAX_SALIDA = 3000;
const MAX_HIT = 600;

export const rutaDb = () => path.join(dirDatos(), 'biblioteca.db');
const rutaCandado = () => path.join(dirDatos(), 'biblioteca.lock');
export const rutaEstadoFondo = () => path.join(dirDatos(), 'biblioteca.json');

let moduloSqlite;
/** Devuelve el módulo node:sqlite o null si este Node no lo trae. Nunca lanza. */
export async function cargarSqlite() {
  if (moduloSqlite !== undefined) return moduloSqlite;
  try {
    // En algunas versiones avisa "ExperimentalWarning" por stderr; no le sirve a nadie aquí.
    const emitir = process.emitWarning;
    process.emitWarning = (w, ...resto) => (String(w).includes('SQLite') ? undefined : emitir.call(process, w, ...resto));
    try {
      moduloSqlite = await import('node:sqlite');
    } finally {
      process.emitWarning = emitir;
    }
    if (typeof moduloSqlite?.DatabaseSync !== 'function') moduloSqlite = null;
  } catch {
    moduloSqlite = null;
  }
  return moduloSqlite;
}

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS meta(clave TEXT PRIMARY KEY, valor TEXT);
CREATE TABLE IF NOT EXISTS archivos(
  id INTEGER PRIMARY KEY, ruta TEXT UNIQUE NOT NULL, mtime INTEGER, tamano INTEGER,
  clase TEXT NOT NULL, origen TEXT NOT NULL, archivo TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS trozos(
  id INTEGER PRIMARY KEY, archivo_id INTEGER NOT NULL, tipo TEXT NOT NULL, origen TEXT NOT NULL,
  seccion TEXT, linea INTEGER, texto TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS trozos_archivo ON trozos(archivo_id);
CREATE VIRTUAL TABLE IF NOT EXISTS fts USING fts5(
  seccion, texto, content='trozos', content_rowid='id', tokenize='unicode61 remove_diacritics 2'
);
CREATE TRIGGER IF NOT EXISTS trozos_ai AFTER INSERT ON trozos BEGIN
  INSERT INTO fts(rowid, seccion, texto) VALUES (new.id, new.seccion, new.texto);
END;
CREATE TRIGGER IF NOT EXISTS trozos_ad AFTER DELETE ON trozos BEGIN
  INSERT INTO fts(fts, rowid, seccion, texto) VALUES ('delete', old.id, old.seccion, old.texto);
END;
`;

/** Abre (o crea) la base. Si el esquema guardado es de otra versión, la rehace desde cero. */
function abrirDb(sqlite, ruta = rutaDb()) {
  asegurarDir(path.dirname(ruta));
  let db = new sqlite.DatabaseSync(ruta);
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  let version = null;
  try {
    version = db.prepare("SELECT valor FROM meta WHERE clave = 'version'").get()?.valor ?? null;
  } catch {
    version = null;
  }
  if (version !== null && version !== VERSION_ESQUEMA) {
    db.close();
    for (const s of ['', '-wal', '-shm']) fs.rmSync(ruta + s, { force: true });
    db = new sqlite.DatabaseSync(ruta);
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  }
  db.exec(ESQUEMA);
  db.prepare("INSERT OR REPLACE INTO meta(clave, valor) VALUES ('version', ?)").run(VERSION_ESQUEMA);
  return db;
}

const barras = (p) => p.split(path.sep).join('/');

// ---------------------------------------------------------------- qué se indexa

/** Archivos de datos junto a una skill: references/*.md, datos/*.json|csv, plantillas/*.csv|md */
function datosDeSkill(dir) {
  const salida = [];
  const buscar = (sub, exts) => {
    let nombres = [];
    try {
      nombres = fs.readdirSync(path.join(dir, sub), { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of nombres) {
      if (e.isFile() && exts.includes(path.extname(e.name).toLowerCase())) salida.push(path.join(dir, sub, e.name));
    }
  };
  buscar('references', ['.md']);
  buscar('datos', ['.json', '.csv']);
  buscar('plantillas', ['.csv', '.md']);
  return salida;
}

/** Recorre un espejo buscando documentación de texto (sin .git ni node_modules). */
function archivosDeEspejo(raiz) {
  const salida = [];
  const pila = [raiz];
  while (pila.length) {
    const dir = pila.pop();
    let entradas = [];
    try {
      entradas = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entradas) {
      if (e.isDirectory()) {
        if (!SALTAR_DIRS.has(e.name)) pila.push(path.join(dir, e.name));
      } else if (e.isFile() && EXT_DOCS.has(path.extname(e.name).toLowerCase())) {
        salida.push(path.join(dir, e.name));
      }
    }
  }
  return salida;
}

/**
 * Lista de archivos a indexar: [{ ruta, clase, origen, archivo }].
 * `skillsLista` y `espejos` se pueden pasar directo (pruebas); si no, se leen del índice y de la config.
 */
export async function fuentes({ skills = true, docs = true, cwd, configDir, skillsLista, espejos } = {}) {
  const salida = [];
  const vistas = new Set();
  const meter = (f) => {
    const clave = path.resolve(f.ruta);
    if (vistas.has(clave)) return;
    vistas.add(clave);
    salida.push({ ...f, ruta: clave });
  };
  if (skills) {
    let lista = skillsLista;
    if (!lista) {
      const { obtenerIndice, todasLasSkills } = await import('./indice.mjs');
      // Las skills del proyecto cambian según la carpeta desde donde se corre: no entran (se borrarían y volverían).
      lista = todasLasSkills(obtenerIndice({ configDir, cwd })).filter((s) => s.tipo === 'skill' && s.clavePlugin !== 'proyecto');
    }
    for (const s of lista) {
      meter({ ruta: s.ruta, clase: 'skill', origen: s.id, archivo: path.basename(s.ruta) });
      for (const r of datosDeSkill(s.dir)) meter({ ruta: r, clase: 'dato', origen: s.id, archivo: barras(path.relative(s.dir, r)) });
    }
  }
  if (docs) {
    let lista = espejos;
    if (!lista) {
      const e = await import('./espejos.mjs');
      lista = e.instalados(e.dirEspejos());
    }
    for (const m of lista) {
      for (const r of archivosDeEspejo(m.ruta)) meter({ ruta: r, clase: 'doc', origen: m.nombre, archivo: barras(path.relative(m.ruta, r)) });
    }
  }
  return salida;
}

// ---------------------------------------------------------------- indexar

/** Toma el candado de indexación; null si otra indexación está corriendo (candado de menos de 30 min). */
function tomarCandado() {
  const ruta = rutaCandado();
  asegurarDir(path.dirname(ruta));
  for (let intento = 0; intento < 2; intento++) {
    try {
      const fd = fs.openSync(ruta, 'wx');
      fs.writeSync(fd, String(process.pid));
      fs.closeSync(fd);
      return () => fs.rmSync(ruta, { force: true });
    } catch {
      try {
        if (Date.now() - fs.statSync(ruta).mtimeMs < 30 * 60 * 1000) return null;
        fs.rmSync(ruta, { force: true });
      } catch {
        // desapareció entre medio: se reintenta
      }
    }
  }
  return null;
}

export function hilosPorDefecto() {
  const nucleos = os.availableParallelism?.() ?? os.cpus().length ?? 1;
  return Math.max(1, Math.min(8, nucleos - 2));
}

/**
 * Parte las tareas en pasajes usando `hilos` obreros (1 = en este mismo hilo) y llama
 * `alListo(tarea, trozos)` en el hilo principal por cada archivo, en lotes (`alLote(lista)`).
 */
async function trocear(tareas, hilos, alLote) {
  const TAM = 40;
  const lotes = [];
  for (let i = 0; i < tareas.length; i += TAM) lotes.push(tareas.slice(i, i + TAM));
  const enSitio = (lote) => alLote(lote.map((t) => [t, trocearArchivo(t)]));
  if (hilos <= 1 || lotes.length <= 1) {
    for (const l of lotes) enSitio(l);
    return;
  }
  const { Worker } = await import('node:worker_threads');
  let siguiente = 0;
  let fallo = null;
  const guardar = alLote;
  alLote = (lista) => {
    if (fallo) return;
    try {
      guardar(lista);
    } catch (e) {
      fallo = e;
      siguiente = lotes.length; // se deja de repartir trabajo
    }
  };
  await new Promise((resolver) => {
    let vivos = 0;
    const arrancar = () => {
      let obrero;
      try {
        obrero = new Worker(new URL('./biblioteca-obrero.mjs', import.meta.url));
      } catch {
        return false;
      }
      vivos++;
      let actual = null;
      const dar = () => {
        if (siguiente >= lotes.length) {
          actual = null;
          obrero.terminate();
          return;
        }
        actual = siguiente++;
        obrero.postMessage({ lote: actual, tareas: lotes[actual] });
      };
      obrero.on('message', ({ lote, resultados }) => {
        alLote(lotes[lote].map((t, i) => [t, resultados[i]]));
        dar();
      });
      obrero.on('error', () => {
        // Si un obrero se cae, su lote se hace aquí mismo.
        if (actual !== null) enSitio(lotes[actual]);
        actual = null;
      });
      obrero.on('exit', () => {
        if (actual !== null) enSitio(lotes[actual]);
        actual = null;
        if (--vivos === 0) {
          while (siguiente < lotes.length) enSitio(lotes[siguiente++]);
          resolver();
        }
      });
      dar();
      return true;
    };
    const n = Math.min(hilos, lotes.length);
    for (let i = 0; i < n; i++) arrancar();
    if (vivos === 0) {
      while (siguiente < lotes.length) enSitio(lotes[siguiente++]);
      resolver();
    }
  });
  if (fallo) throw fallo;
}

/**
 * Indexa de forma incremental: solo vuelve a leer archivos cuyo mtime o tamaño cambió,
 * y borra los pasajes de archivos que ya no existen. Devuelve un resumen.
 */
export async function indexar({ skills = true, docs = true, hilos = hilosPorDefecto(), cwd, configDir, skillsLista, espejos, avisar = null } = {}) {
  const sqlite = await cargarSqlite();
  if (!sqlite) throw new Error(SIN_SQLITE);
  const soltar = tomarCandado();
  if (!soltar) return { ocupado: true };
  const t0 = Date.now();
  let db;
  try {
    db = abrirDb(sqlite);
    const clases = new Set([...(skills ? ['skill', 'dato'] : []), ...(docs ? ['doc'] : [])]);
    const lista = await fuentes({ skills, docs, cwd, configDir, skillsLista, espejos });
    const previos = new Map();
    for (const f of db.prepare('SELECT id, ruta, mtime, tamano, clase, origen FROM archivos').all()) previos.set(f.ruta, f);

    const pendientes = [];
    const vistos = new Set();
    let saltados = 0;
    for (const f of lista) {
      let st;
      try {
        st = fs.statSync(f.ruta);
      } catch {
        continue;
      }
      if (!st.isFile() || st.size > MAX_ARCHIVO) {
        saltados++;
        continue;
      }
      vistos.add(f.ruta);
      const p = previos.get(f.ruta);
      const mtime = Math.floor(st.mtimeMs);
      if (p && p.mtime === mtime && p.tamano === st.size && p.origen === f.origen && p.clase === f.clase) continue;
      pendientes.push({ ...f, mtime, tamano: st.size });
    }

    const borrarArchivo = db.prepare('DELETE FROM archivos WHERE id = ?');
    const borrarTrozos = db.prepare('DELETE FROM trozos WHERE archivo_id = ?');
    const meterArchivo = db.prepare('INSERT INTO archivos(ruta, mtime, tamano, clase, origen, archivo) VALUES (?, ?, ?, ?, ?, ?)');
    const meterTrozo = db.prepare('INSERT INTO trozos(archivo_id, tipo, origen, seccion, linea, texto) VALUES (?, ?, ?, ?, ?, ?)');

    // 1) Los que desaparecieron (solo de las clases que se están indexando).
    let quitados = 0;
    db.exec('BEGIN');
    try {
      for (const [ruta, p] of previos) {
        if (!clases.has(p.clase) || vistos.has(ruta)) continue;
        borrarTrozos.run(p.id);
        borrarArchivo.run(p.id);
        quitados++;
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }

    // 2) Los nuevos o cambiados: se leen en paralelo y se guardan aquí, un lote por transacción.
    let hechos = 0;
    let pasajes = 0;
    const tty = process.stderr.isTTY;
    let ultimoAviso = 0;
    await trocear(pendientes, hilos, (lote) => {
      db.exec('BEGIN');
      try {
        for (const [f, trozos] of lote) {
          const p = previos.get(f.ruta);
          if (p) {
            borrarTrozos.run(p.id);
            borrarArchivo.run(p.id);
          }
          // Aunque no tenga pasajes (binario, vacío) se registra, para no volver a leerlo cada vez.
          const id = meterArchivo.run(f.ruta, f.mtime, f.tamano, f.clase, f.origen, f.archivo).lastInsertRowid;
          for (const t of trozos ?? []) {
            meterTrozo.run(id, f.clase, f.origen, t.seccion ?? '', t.linea ?? 1, t.texto);
            pasajes++;
          }
          hechos++;
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      if (tty && Date.now() - ultimoAviso > 250) {
        ultimoAviso = Date.now();
        process.stderr.write(`\r  indexando… ${hechos}/${pendientes.length} archivos, ${pasajes} pasajes`);
      }
      avisar?.(hechos, pendientes.length);
    });
    if (tty && pendientes.length) process.stderr.write('\n');
    if (quitados || hechos) db.exec("INSERT INTO fts(fts) VALUES ('optimize')");
    const fecha = new Date().toISOString();
    db.prepare("INSERT OR REPLACE INTO meta(clave, valor) VALUES ('ultimo_indice', ?)").run(fecha);
    const totales = db.prepare('SELECT (SELECT count(*) FROM archivos) AS archivos, (SELECT count(*) FROM trozos) AS pasajes').get();
    db.close();
    db = null;
    try {
      escribirJSON(rutaEstadoFondo(), { ...(leerJSON(rutaEstadoFondo(), {}) ?? {}), indexada: fecha });
    } catch {
      // solo es para el hook
    }
    return {
      ocupado: false, archivos: hechos, pasajes, quitados, saltados, totalArchivos: Number(totales.archivos), totalPasajes: Number(totales.pasajes),
      segundos: (Date.now() - t0) / 1000, bytes: tamanoDb(), hilos,
    };
  } finally {
    try {
      db?.close();
    } catch {
      // nada
    }
    soltar();
  }
}

export function tamanoDb(ruta = rutaDb()) {
  let total = 0;
  for (const s of ['', '-wal']) {
    try {
      total += fs.statSync(ruta + s).size;
    } catch {
      // no existe
    }
  }
  return total;
}

// ---------------------------------------------------------------- buscar

/** Raíces buscables de un texto: solo letras y dígitos, sin repetir (máx. 24). */
export function raicesDe(texto) {
  return [...new Set(terminos(String(texto ?? '').slice(0, 2000)).map((s) => s.replace(/[^a-z0-9]/g, '')).filter((s) => s.length >= 2))].slice(0, 24);
}

/**
 * Consulta FTS5 segura a partir de texto libre: cada raíz como prefijo ("raiz"*), unidas con OR.
 * Como la raíz solo trae [a-z0-9] y va entre comillas, ningún texto puede romper la sintaxis.
 */
export function consultaFts(texto) {
  return raicesDe(texto).map((s) => (s.length >= 3 ? `"${s}"*` : `"${s}"`)).join(' OR ');
}

/** Pasajes que mejor encajan (bm25: el título de la sección pesa más que el cuerpo). */
export async function buscarPasajes(texto, { k = 5, tipo = null, espejo = null } = {}) {
  const sqlite = await cargarSqlite();
  if (!sqlite) throw new Error(SIN_SQLITE);
  if (!fs.existsSync(rutaDb())) return { sinDb: true, hits: [], raices: [] };
  const raices = raicesDe(texto);
  const q = consultaFts(texto);
  if (!q) return { sinDb: false, hits: [], raices };
  const db = new sqlite.DatabaseSync(rutaDb(), { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 3000');
    const filtros = [];
    const params = [q];
    if (tipo) {
      filtros.push('t.tipo = ?');
      params.push(tipo);
    }
    if (espejo) {
      filtros.push("t.tipo = 'doc' AND t.origen = ?");
      params.push(espejo);
    }
    const cuantos = Math.max(1, Math.min(20, Number(k) || 5));
    // Se piden de más porque muchas docs repiten el mismo texto en varios archivos (copias generadas).
    params.push(Math.max(50, cuantos * 10));
    const sql = `SELECT t.id, t.tipo, t.origen, t.seccion, t.linea, t.texto, a.archivo, a.ruta, bm25(fts, 3.0, 1.0) AS puntaje
      FROM fts JOIN trozos t ON t.id = fts.rowid JOIN archivos a ON a.id = t.archivo_id
      WHERE fts MATCH ? ${filtros.length ? 'AND ' + filtros.join(' AND ') : ''}
      ORDER BY puntaje LIMIT ?`;
    const hits = [];
    const vistos = new Set();
    for (const h of db.prepare(sql).all(...params)) {
      const clave = normalizar(h.texto).replace(/\s+/g, ' ').slice(0, 400);
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      hits.push(h);
      if (hits.length >= cuantos) break;
    }
    return { sinDb: false, hits, raices };
  } finally {
    db.close();
  }
}

/** ¿Cuántas raíces de la consulta aparecen (como prefijo de alguna palabra) en esta línea? */
function puntajeLinea(linea, raices) {
  const palabras = tokenizar(linea);
  let n = 0;
  for (const r of raices) if (palabras.some((p) => p.startsWith(r))) n++;
  return n;
}

/** Recorta un pasaje a ≤ max caracteres alrededor de las líneas que más encajan. */
export function recortarPasaje(texto, raices, max = MAX_HIT) {
  const t = String(texto ?? '').trim();
  if (t.length <= max) return t;
  const lineas = t.split('\n');
  let mejor = 0;
  let mejorP = -1;
  lineas.forEach((l, i) => {
    const p = puntajeLinea(l, raices);
    if (p > mejorP) {
      mejorP = p;
      mejor = i;
    }
  });
  let a = mejor;
  let b = mejor;
  let largo = lineas[mejor].length;
  if (largo > max) {
    // Una sola línea larguísima: ventana alrededor de la primera coincidencia.
    const norm = normalizar(lineas[mejor]);
    const pos = Math.max(0, Math.min(...raices.map((r) => norm.indexOf(r)).filter((i) => i >= 0), norm.length));
    const ini = Math.max(0, Math.min(pos - Math.floor(max / 3), lineas[mejor].length - max));
    return (ini > 0 ? '…' : '') + lineas[mejor].slice(ini, ini + max - 2) + '…';
  }
  // Se crece hacia abajo primero (lo que sigue suele explicar la línea) y luego hacia arriba.
  let crecio = true;
  while (crecio) {
    crecio = false;
    if (b + 1 < lineas.length && largo + lineas[b + 1].length + 1 <= max - 2) {
      b++;
      largo += lineas[b].length + 1;
      crecio = true;
    }
    if (a > 0 && largo + lineas[a - 1].length + 1 <= max - 2) {
      a--;
      largo += lineas[a].length + 1;
      crecio = true;
    }
  }
  return (a > 0 ? '…\n' : '') + lineas.slice(a, b + 1).join('\n') + (b < lineas.length - 1 ? '\n…' : '');
}

/** Encabezado de un resultado: `[tipo] origen › sección (archivo:línea)` */
export function encabezadoHit(h) {
  const seccion = String(h.seccion ?? '').replace(/\s+/g, ' ').trim();
  return `[${h.tipo}] ${h.origen}${seccion ? ` › ${seccion}` : ''} (${h.archivo}:${h.linea})`;
}

/** Texto final para Claude: encabezado + pasaje recortado por cada resultado, ≤ ~3,000 caracteres en total. */
export function formatearHits(hits, raices, { max = MAX_SALIDA } = {}) {
  const partes = [];
  let total = 0;
  for (const h of hits) {
    const bloque = `${encabezadoHit(h)}\n${recortarPasaje(h.texto, raices)}`;
    if (partes.length && total + bloque.length + 2 > max) break;
    partes.push(bloque.length > max ? bloque.slice(0, max - 1) + '…' : bloque);
    total += bloque.length + 2;
  }
  return partes.join('\n\n');
}

// ---------------------------------------------------------------- estado

export async function estado() {
  const sqlite = await cargarSqlite();
  if (!sqlite) throw new Error(SIN_SQLITE);
  if (!fs.existsSync(rutaDb())) return { sinDb: true };
  const db = new sqlite.DatabaseSync(rutaDb(), { readOnly: true });
  try {
    const porTipo = db.prepare('SELECT tipo, count(*) AS pasajes, count(DISTINCT archivo_id) AS archivos FROM trozos GROUP BY tipo ORDER BY tipo').all();
    const porEspejo = db.prepare("SELECT origen, count(*) AS pasajes, count(DISTINCT archivo_id) AS archivos FROM trozos WHERE tipo = 'doc' GROUP BY origen ORDER BY origen").all();
    const ultimo = db.prepare("SELECT valor FROM meta WHERE clave = 'ultimo_indice'").get()?.valor ?? null;
    const archivos = Number(db.prepare('SELECT count(*) AS n FROM archivos').get().n);
    return { sinDb: false, porTipo, porEspejo, ultimo, archivos, bytes: tamanoDb() };
  } finally {
    db.close();
  }
}

// ---------------------------------------------------------------- secciones de una skill (arana leer)

/**
 * Secciones `## ` de un SKILL.md ya leído. `lineasCuerpo` son las líneas después del frontmatter y
 * `desplazamiento` cuántas líneas ocupaba este (para que la numeración sea la del archivo).
 */
export async function seccionesDeSkill(lineasCuerpo, desplazamiento = 0) {
  const { seccionesMarkdown } = await import('./biblioteca-trozos.mjs');
  return seccionesMarkdown(lineasCuerpo, { niveles: 2, desplazamiento, tituloInicio: '(inicio)' });
}

/** Las secciones que mejor encajan con una consulta: la mejor y las que tengan ≥ 70 % de su puntaje (máx. 3). */
export function elegirSecciones(secciones, consulta) {
  const raices = raicesDe(consulta);
  if (!raices.length) return [];
  const conPuntaje = secciones.map((s) => {
    const titulo = new Set(terminos(s.titulo));
    const cuerpo = s.lineas.join('\n');
    const palabras = new Set(tokenizar(cuerpo));
    let p = 0;
    for (const r of raices) {
      if ([...titulo].some((t) => t.startsWith(r) || r.startsWith(t))) p += 3;
      let n = 0;
      for (const w of palabras) if (w.startsWith(r)) n++;
      if (n) p += 1 + Math.min(2, Math.log2(1 + n) / 2);
    }
    return { s, p };
  });
  const mejor = Math.max(0, ...conPuntaje.map((x) => x.p));
  if (!mejor) return [];
  return conPuntaje.filter((x) => x.p >= mejor * 0.7).sort((a, b) => b.p - a.p).slice(0, 3).map((x) => x.s).sort((a, b) => a.linea - b.linea);
}
