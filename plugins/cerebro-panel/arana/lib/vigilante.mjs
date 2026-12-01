// El vigilante: hace cumplir la regla dura del usuario, "nada de este sistema sigue vivo cuando Claude se cierra".
// Una sola instancia (archivo de pid + revisión de que ese pid vive). Cada 20 s revisa si Claude corre
// (Windows: tasklist, imagen claude.exe sin importar mayúsculas = app de escritorio y binario de Claude Code;
// macOS/Linux: pgrep -if claude, sin contarse a sí mismo ni a procesos node). Si Claude falta en 2 revisiones
// seguidas: apaga Ollama, cierra el panel y su ventana, detiene indexar/aprender de la araña y sale.
// También sale solo si en 10 minutos no hay nada que vigilar (ni Ollama ni panel).
// Lo arrancan lib/local.mjs (cada vez que se usa Ollama) y servidor/abrir.mjs (al iniciar o abrir el panel).
// Bitácora: <dirDatos>/vigilante.log (una línea por acción, últimas ~200).
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirDatos, asegurarDir, raizPlugin } from './rutas.mjs';

export const INTERVALO = 20_000;
export const OCIOSO = 10 * 60_000;
export const AUSENCIAS_PARA_APAGAR = 2;
const ARANA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'arana.mjs');

export const rutaPid = (datos = dirDatos()) => path.join(datos, 'vigilante.pid');
export const rutaLog = (datos = dirDatos()) => path.join(datos, 'vigilante.log');

const dormirReal = (ms) => new Promise((r) => setTimeout(r, ms));
export function viveReal(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code === 'EPERM'; // existe pero es de otro usuario
  }
}

function leerPid(ruta) {
  try {
    const n = Number(fs.readFileSync(ruta, 'utf8').split(/\r?\n/)[0].trim());
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

/** Agrega una línea a la bitácora y la deja en las últimas ~200. Nunca lanza. */
export function registrar(texto, { datos = dirDatos(), ahora = Date.now() } = {}) {
  try {
    const ruta = rutaLog(asegurarDir(datos));
    fs.appendFileSync(ruta, `${new Date(ahora).toISOString()} ${texto}\n`);
    const lineas = fs.readFileSync(ruta, 'utf8').split('\n').filter(Boolean);
    if (lineas.length > 250) fs.writeFileSync(ruta, lineas.slice(-200).join('\n') + '\n');
  } catch {
    // la bitácora es opcional
  }
}

// ---------------------------------------------------------------- ¿Claude corre?

/** Pids de claude.exe en la salida CSV de `tasklist /FO CSV /NH`, sin el propio. */
export function claudeEnTasklist(salida, propio = process.pid) {
  const pids = [];
  for (const l of String(salida ?? '').split(/\r?\n/)) {
    const m = /^"([^"]*)","(\d+)"/.exec(l.trim());
    if (m && m[1].toLowerCase() === 'claude.exe' && Number(m[2]) !== propio) pids.push(Number(m[2]));
  }
  return pids;
}

/**
 * true si Claude corre, false si no, null si no se pudo saber (eso nunca cuenta como ausencia).
 */
export function claudePresente({ plataforma = process.platform, spawnSync: ss = spawnSync, propio = process.pid } = {}) {
  const op = { encoding: 'utf8', windowsHide: true, timeout: 15000 };
  if (plataforma === 'win32') {
    const r = ss('tasklist', ['/FO', 'CSV', '/NH'], op);
    if (r.status !== 0 || !r.stdout) return null;
    return claudeEnTasklist(r.stdout, propio).length > 0;
  }
  const r = ss('pgrep', ['-if', 'claude'], op);
  if (r.status === 1) return false; // pgrep: nada coincide
  if (r.status !== 0) return null;
  const pids = String(r.stdout).split(/\s+/).map(Number).filter((n) => n > 0 && n !== propio);
  if (!pids.length) return false;
  // Fuera procesos node (este vigilante, la araña, el panel: su ruta lleva ".claude") y el propio pgrep/ps.
  const ps = ss('ps', ['-o', 'pid=,comm=', '-p', pids.join(',')], op);
  if (ps.status !== 0 && !ps.stdout) return null;
  return String(ps.stdout).split(/\r?\n/).some((l) => {
    const m = /^\s*(\d+)\s+(.+?)\s*$/.exec(l);
    if (!m || Number(m[1]) === propio) return false;
    const nombre = path.posix.basename(m[2]).toLowerCase();
    return !/^(node|nodejs|pgrep|ps)$/.test(nombre);
  });
}

// ---------------------------------------------------------------- decisión (pura)

/**
 * Un paso del vigilante. `claude`: true/false/null. `trabajo`: hay Ollama o panel vivos.
 * Devuelve { estado, accion: 'seguir' | 'apagar' | 'ocioso' }.
 */
export function paso(estado, { claude, trabajo, ahora }, { ausencias = AUSENCIAS_PARA_APAGAR, ocioso = OCIOSO } = {}) {
  const e = { ausencias: estado?.ausencias ?? 0, ultimoTrabajo: estado?.ultimoTrabajo ?? ahora };
  if (claude === false) e.ausencias++;
  else if (claude === true) e.ausencias = 0;
  if (trabajo) e.ultimoTrabajo = ahora;
  if (e.ausencias >= ausencias) return { estado: e, accion: 'apagar' };
  if (!trabajo && ahora - e.ultimoTrabajo >= ocioso) return { estado: e, accion: 'ocioso' };
  return { estado: e, accion: 'seguir' };
}

// ---------------------------------------------------------------- una sola instancia

/** Pid del vigilante vivo, o null. */
export function vigilanteVivo({ datos = dirDatos(), vive = viveReal } = {}) {
  const pid = leerPid(rutaPid(datos));
  return pid && vive(pid) ? pid : null;
}

/** Toma el archivo de pid. { ok: true } o { ok: false, pid } si ya hay otro vigilante vivo. */
export function tomarPid({ datos = dirDatos(), pid = process.pid, vive = viveReal } = {}) {
  const ruta = rutaPid(asegurarDir(datos));
  for (let intento = 0; intento < 3; intento++) {
    try {
      const fd = fs.openSync(ruta, 'wx');
      fs.writeSync(fd, `${pid}\n`);
      fs.closeSync(fd);
      return { ok: true };
    } catch {
      const otro = leerPid(ruta);
      if (otro && otro !== pid && vive(otro)) return { ok: false, pid: otro };
      fs.rmSync(ruta, { force: true }); // viejo o a medio escribir
    }
  }
  return { ok: false, pid: null };
}

function soltarPid({ datos, pid }) {
  if (leerPid(rutaPid(datos)) === pid) fs.rmSync(rutaPid(datos), { force: true });
}

/** Arranca el vigilante separado y oculto si no corre ya. No espera a que termine. */
export function iniciarVigilante({ datos = dirDatos(), vive = viveReal, spawn: sp = spawn, extra = [] } = {}) {
  const pid = vigilanteVivo({ datos, vive });
  if (pid) return { yaCorria: true, pid };
  const hijo = sp(process.execPath, [ARANA, 'vigilante', 'correr', ...extra], { detached: true, stdio: 'ignore', windowsHide: true });
  hijo.on?.('error', () => {});
  hijo.unref?.();
  return { yaCorria: false, pid: hijo.pid };
}

/** Detiene el vigilante que esté corriendo (para pruebas y `arana vigilante detener`). */
export function detenerVigilante({ datos = dirDatos(), vive = viveReal } = {}) {
  const pid = vigilanteVivo({ datos, vive });
  if (!pid) return null;
  try {
    process.kill(pid);
  } catch {
    // ya terminó
  }
  fs.rmSync(rutaPid(datos), { force: true });
  return pid;
}

// ---------------------------------------------------------------- qué hay que vigilar y cómo apagarlo

/** ¿Panel o su ventana vivos? (según sus archivos de pid) */
export function hayPanel({ datos = dirDatos(), vive = viveReal } = {}) {
  return ['servidor.pid', 'navegador.pid'].some((n) => {
    const pid = leerPid(path.join(datos, n));
    return pid ? vive(pid) : false;
  });
}

/** ¿Ese pid es un proceso node? (antes de matar un pid leído de un archivo, por si se reusó) */
export function esNode(pid, { plataforma = process.platform, spawnSync: ss = spawnSync } = {}) {
  const op = { encoding: 'utf8', windowsHide: true, timeout: 15000 };
  if (plataforma === 'win32') {
    const r = ss('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], op);
    const m = /^"([^"]*)","(\d+)"/m.exec(String(r.stdout ?? ''));
    return !!m && Number(m[2]) === pid && /^node(\.exe)?$/i.test(m[1]);
  }
  const r = ss('ps', ['-o', 'comm=', '-p', String(pid)], op);
  return /(^|\/)node(js)?\s*$/i.test(String(r.stdout ?? '').trim());
}

/** Apaga todo lo de este sistema: Ollama, panel + ventana, e indexar/aprender si corren. */
export async function apagarTodo({ datos = dirDatos(), plataforma = process.platform, spawnSync: ss = spawnSync, vive = viveReal, log = (t) => registrar(t, { datos }), apagarOllama = null } = {}) {
  try {
    const apagar = apagarOllama ?? (await import('./local.mjs')).apagar;
    const r = await apagar({ datos, plataforma, spawnSync: ss });
    log(`Ollama: ${r.descargados.length ? `descargué ${r.descargados.join(', ')}; ` : ''}detuve ${r.detenidos.join(', ') || 'nada (no corría)'}${r.quedan ? ` · OJO: quedan ${r.quedan} procesos ollama` : ''}${r.quedaApi ? ' · OJO: la API sigue respondiendo' : ''}`);
  } catch (e) {
    log(`Ollama: error al apagar: ${e?.message ?? e}`);
  }
  try {
    const abrir = path.join(raizPlugin(), 'servidor', 'abrir.mjs');
    const x = ss(process.execPath, [abrir, 'cerrar'], { encoding: 'utf8', windowsHide: true, timeout: 30000 });
    const texto = String(x.stdout ?? '').trim().split(/\r?\n/).filter(Boolean).join(' · ');
    log(`panel: ${texto || `abrir.mjs cerrar salió con ${x.status}`}`);
  } catch (e) {
    log(`panel: error al cerrar: ${e?.message ?? e}`);
  }
  for (const [nombre, archivo] of [['biblioteca indexar', 'biblioteca.lock'], ['aprender', 'aprender.pid']]) {
    const pid = leerPid(path.join(datos, archivo));
    if (!pid || pid === process.pid || !vive(pid) || !esNode(pid, { plataforma, spawnSync: ss })) continue;
    let ok = false;
    if (plataforma === 'win32') ok = ss('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, timeout: 15000 }).status === 0;
    else {
      try {
        process.kill(pid, 'SIGTERM');
        ok = true;
      } catch {
        ok = false;
      }
    }
    log(`${nombre} (pid ${pid}): ${ok ? 'detenido' : 'no pude detenerlo'}`);
  }
}

// ---------------------------------------------------------------- el bucle

/**
 * Corre el vigilante hasta que apaga todo o se queda sin nada que vigilar.
 * Todo es inyectable: claudePresente, hayOllama, hayPanel, apagarTodo, dormir, ahora, intervalo, ocioso, pid, vive, log.
 * Devuelve { salida: 'apagado' | 'ocioso' | 'otro', pid? }.
 */
export async function correr(dIn = {}) {
  const datos = dIn.datos ?? dirDatos();
  const d = {
    pid: process.pid,
    vive: viveReal,
    ahora: Date.now,
    dormir: dormirReal,
    intervalo: INTERVALO,
    ocioso: OCIOSO,
    ...dIn,
    datos,
  };
  d.log ??= (t) => registrar(t, { datos, ahora: d.ahora() });
  d.claudePresente ??= async () => claudePresente({ propio: d.pid });
  d.hayOllama ??= async () => !!(await (await import('./local.mjs')).vivo({ datos }));
  d.hayPanel ??= async () => hayPanel({ datos, vive: d.vive });
  d.apagarTodo ??= () => apagarTodo({ datos, vive: d.vive, log: d.log });

  const t = tomarPid({ datos, pid: d.pid, vive: d.vive });
  if (!t.ok) return { salida: 'otro', pid: t.pid };
  d.log(`vigilante arrancó (pid ${d.pid}${d.simulado ? ', simulando que Claude está cerrado' : ''})`);
  let estado = null;
  try {
    for (;;) {
      const claude = await d.claudePresente();
      const trabajo = (await d.hayOllama()) || (await d.hayPanel());
      const r = paso(estado, { claude, trabajo, ahora: d.ahora() }, { ocioso: d.ocioso });
      estado = r.estado;
      if (claude === null) d.log('no pude saber si Claude corre (tasklist/pgrep falló); no cuenta como ausencia');
      else if (claude === false && r.accion === 'seguir') d.log(`Claude no aparece (${estado.ausencias}/${AUSENCIAS_PARA_APAGAR})`);
      if (r.accion === 'apagar') {
        d.log(`Claude no está en ${AUSENCIAS_PARA_APAGAR} revisiones seguidas: apago todo`);
        await d.apagarTodo();
        d.log('vigilante terminó');
        return { salida: 'apagado' };
      }
      if (r.accion === 'ocioso') {
        d.log(`nada que vigilar (ni Ollama ni panel) en ${Math.round(d.ocioso / 60000)} min: vigilante terminó`);
        return { salida: 'ocioso' };
      }
      await d.dormir(d.intervalo);
    }
  } finally {
    soltarPid({ datos, pid: d.pid });
  }
}
