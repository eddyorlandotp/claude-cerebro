#!/usr/bin/env node
// Lanzador del panel para Windows (y respaldo en macOS). En Linux se usa abrir.sh, que sabe de Hyprland.
// Mismos subcomandos que abrir.sh: estado | iniciar | monitores | abrir | cerrar
// Opciones: --monitor NOMBRE  --demo  --puerto N  --ventana
// Sin dependencias: solo módulos de Node. No usa IA ni internet.
//
// SIN VERIFICAR EN WINDOWS REAL: se escribió y se probó en Linux (arranque, estado y cierre del
// servidor). La detección de monitores, la búsqueda del navegador y la posición de la ventana en
// Windows hay que comprobarlas en la máquina (ver docs/PROMPT-LOCAL.md, sección Windows).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirDatos, rutas, asegurarDir } from '../arana/lib/rutas.mjs';
import { iniciarVigilante } from '../arana/lib/vigilante.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const WIN = process.platform === 'win32';
const DATOS = asegurarDir(dirDatos());
const ARCHIVO_NAV = path.join(DATOS, 'navegador.pid');
const PERFIL = path.join(DATOS, 'perfil-navegador');

const decir = (t) => console.log(t);
const fallar = (t) => { console.error(`abrir.mjs: ${t}`); process.exit(1); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- argumentos ----------
const [accion = 'estado', ...resto] = process.argv.slice(2);
const op = { demo: false, ventana: false, puerto: Number(process.env.TELARANA_PUERTO) || 4317, monitor: '' };
for (let i = 0; i < resto.length; i++) {
  const a = resto[i];
  if (a === '--demo') op.demo = true;
  else if (a === '--ventana') op.ventana = true;
  else if (a === '--puerto') op.puerto = Number(resto[++i]);
  else if (a === '--monitor') op.monitor = String(resto[++i] ?? '');
  else fallar(`opción desconocida: ${a}`);
}
if (!Number.isInteger(op.puerto) || op.puerto < 1 || op.puerto > 65535) fallar('el puerto debe ser un número');
if (/[^A-Za-z0-9_.:\\-]/.test(op.monitor)) fallar('nombre de monitor inválido');

// ---------- servidor ----------
async function salud(puerto) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 1500);
    const r = await fetch(`http://127.0.0.1:${puerto}/salud`, { signal: c.signal });
    clearTimeout(t);
    const j = await r.json();
    return j && j.ok ? Number(j.pid ?? 0) : null;
  } catch { return null; }
}

function leerPid(archivo) {
  try {
    const [a, b] = fs.readFileSync(archivo, 'utf8').split(/\r?\n/);
    return { pid: Number(a), extra: b ?? '' };
  } catch { return null; }
}

const vive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

/** Devuelve { pid, puerto } si el panel guardado en servidor.pid sigue vivo y responde como panel. */
async function panelVivo() {
  const g = leerPid(rutas.pid());
  if (!g || !Number.isInteger(g.pid) || !/^\d+$/.test(g.extra)) return null;
  if (!vive(g.pid)) return null;
  return (await salud(g.extra)) === g.pid ? { pid: g.pid, puerto: Number(g.extra) } : null;
}

async function iniciar() {
  // El vigilante cierra el panel (y su ventana) cuando Claude se cierra: nada de esto sobrevive a Claude.
  try { iniciarVigilante(); } catch (e) { console.error(`No pude arrancar el vigilante: ${e.message}`); }
  const v = await panelVivo();
  if (v) { op.puerto = v.puerto; decir(`El panel ya estaba corriendo en http://127.0.0.1:${v.puerto}`); return true; }
  if ((await salud(op.puerto)) !== null) { decir(`Ya hay un panel respondiendo en http://127.0.0.1:${op.puerto} (lo arrancó alguien más); uso ese.`); return true; }
  const registro = fs.openSync(path.join(DATOS, 'servidor.log'), 'a');
  const args = [path.join(AQUI, 'servidor.mjs'), '--puerto', String(op.puerto)];
  if (op.demo) args.push('--demo');
  // detached + unref: el servidor sigue vivo cuando termina el comando de Claude. windowsHide evita la ventana negra.
  spawn(process.execPath, args, { detached: true, stdio: ['ignore', registro, registro], windowsHide: true }).unref();
  for (let i = 0; i < 25; i++) {
    await dormir(200);
    if ((await salud(op.puerto)) !== null) { decir(`Panel arrancado en http://127.0.0.1:${op.puerto}${op.demo ? ' (demo)' : ''}`); return true; }
  }
  console.error(`El panel no respondió. Revisa ${path.join(DATOS, 'servidor.log')}`);
  return false;
}

// ---------- monitores ----------
/** Lista de { nombre, ancho, alto, x, y, principal }. Vacía si no se pudo detectar (no es error). */
function monitores() {
  if (!WIN) return [];
  const guion = 'Add-Type -AssemblyName System.Windows.Forms; ' +
    '[System.Windows.Forms.Screen]::AllScreens | ForEach-Object { ' +
    '"{0}|{1}|{2}|{3}|{4}|{5}" -f $_.DeviceName, $_.Bounds.Width, $_.Bounds.Height, $_.Bounds.X, $_.Bounds.Y, $_.Primary }';
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', guion], { encoding: 'utf8', timeout: 15000, windowsHide: true });
  if (r.status !== 0 || !r.stdout) return [];
  return r.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [dev, w, h, x, y, prim] = l.split('|');
    return { nombre: dev.replace(/^\\\\\.\\/, ''), ancho: Number(w), alto: Number(h), x: Number(x), y: Number(y), principal: /true/i.test(prim) };
  }).filter((m) => m.nombre && Number.isFinite(m.ancho));
}

// ---------- navegador ----------
function navegador() {
  const existe = (p) => { try { return p && fs.statSync(p).isFile() ? p : null; } catch { return null; } };
  if (WIN) {
    const bases = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
    const relativos = [
      ['Google', 'Chrome', 'Application', 'chrome.exe'],
      ['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'],
      ['Chromium', 'Application', 'chrome.exe'],
      ['Microsoft', 'Edge', 'Application', 'msedge.exe'], // Edge viene con Windows: último recurso seguro
    ];
    for (const rel of relativos) for (const b of bases) { const p = existe(path.join(b, ...rel)); if (p) return p; }
    return null;
  }
  if (process.platform === 'darwin') {
    for (const app of ['Google Chrome', 'Brave Browser', 'Chromium', 'Microsoft Edge']) {
      const p = existe(`/Applications/${app}.app/Contents/MacOS/${app}`);
      if (p) return p;
    }
    return null;
  }
  for (const n of ['chromium', 'brave', 'brave-browser', 'google-chrome', 'google-chrome-stable']) {
    const r = spawnSync('sh', ['-c', `command -v ${n}`], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

/**
 * Cierra todo proceso de navegador que use el perfil propio del panel (y solo ese perfil: nunca toca el
 * navegador del usuario). Devuelve cuántos procesos principales cerró.
 */
function cerrarVentanasDelPerfil() {
  try {
    if (WIN) {
      // Se compara por la carpeta del perfil en la línea de comandos; -like no necesita escapar diagonales.
      const guion = `$p = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*--user-data-dir=${PERFIL.replace(/'/g, "''")}*' }; ` +
        `$n = @($p | Where-Object { $_.CommandLine -notlike '*--type=*' }).Count; ` +
        `$p | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; $n`;
      const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', guion], { encoding: 'utf8', timeout: 15000, windowsHide: true });
      return Number(String(r.stdout ?? '').trim().split(/\s+/).pop()) || 0;
    }
    const r = spawnSync('pkill', ['-f', `--user-data-dir=${PERFIL}`], { timeout: 5000 });
    return r.status === 0 ? 1 : 0;
  } catch {
    return 0;
  }
}

async function abrir() {
  if (!(await iniciar())) process.exit(1);
  // Una sola ventana: si quedó una abierta de antes (reinstalación, doble clic), se cierra primero.
  cerrarVentanasDelPerfil();
  const url = `http://127.0.0.1:${op.puerto}`;
  const nav = navegador();
  if (!nav) { decir(`No encontré Chrome, Brave ni Edge. Abre a mano: ${url}`); return; }
  // Perfil propio: así la ventana es un proceso nuestro (se puede cerrar sin tocar el navegador del usuario)
  // y el navegador respeta --window-position en vez de reusar una ventana ya abierta.
  const args = [`--app=${url}`, `--user-data-dir=${PERFIL}`, '--no-first-run', '--no-default-browser-check', '--disable-session-crashed-bubble'];
  let donde = '';
  if (op.monitor) {
    const lista = monitores();
    const m = lista.find((x) => x.nombre.toLowerCase() === op.monitor.toLowerCase());
    if (m) {
      args.push(`--window-position=${m.x},${m.y}`, `--window-size=${m.ancho},${m.alto}`);
      donde = ` en ${m.nombre} (${m.ancho}x${m.alto})`;
    } else {
      decir(`No encontré el monitor "${op.monitor}"; abro donde decida el sistema. Disponibles: ${lista.map((x) => x.nombre).join(', ') || 'ninguno detectado'}`);
    }
  }
  if (!op.ventana) args.push('--start-fullscreen');
  const hijo = spawn(nav, args, { detached: true, stdio: 'ignore', windowsHide: false });
  hijo.unref();
  try { fs.writeFileSync(ARCHIVO_NAV, `${hijo.pid}\n${PERFIL}\n`); } catch { /* sin archivo solo se pierde el cierre automático */ }
  decir(`Panel abierto${donde}: ${url}`);
  decir('Teclas: F pantalla completa · 1–5 minimizar zonas · 0 restaurar. Se cierra con /cerebro-panel:cerrar-panel');
}

async function cerrar() {
  const n = leerPid(ARCHIVO_NAV);
  if (n && Number.isInteger(n.pid) && n.pid > 0) {
    let cerrada = false;
    if (WIN) {
      // /T cierra también los procesos hijos del navegador de ese perfil; solo el pid que nosotros lanzamos.
      cerrada = spawnSync('taskkill', ['/PID', String(n.pid), '/T', '/F'], { windowsHide: true }).status === 0;
    } else if (vive(n.pid)) {
      try { process.kill(n.pid); cerrada = true; } catch { /* ya no estaba */ }
    }
    if (cerrada) decir('Cerré la ventana del panel.');
  }
  // El pid guardado puede ser un lanzador que ya terminó (el navegador reusa su proceso si el perfil
  // ya estaba abierto): se cierran todas las ventanas que usan el perfil del panel.
  const extra = cerrarVentanasDelPerfil();
  if (extra) decir(`Cerré ${extra} proceso(s) del navegador del panel que seguían abiertos.`);
  fs.rmSync(ARCHIVO_NAV, { force: true });
  const v = await panelVivo();
  if (v) {
    try { process.kill(v.pid); } catch { /* ya terminó */ }
    for (let i = 0; i < 20 && vive(v.pid); i++) await dormir(100);
    if (vive(v.pid)) { try { process.kill(v.pid, 'SIGKILL'); } catch { /* nada */ } }
    fs.rmSync(rutas.pid(), { force: true });
    decir('Panel detenido.');
  } else {
    fs.rmSync(rutas.pid(), { force: true });
    decir('El panel no estaba corriendo.');
  }
}

switch (accion) {
  case 'estado': {
    const v = await panelVivo();
    decir(v ? `corriendo http://127.0.0.1:${v.puerto} (pid ${v.pid})` : 'detenido');
    break;
  }
  case 'iniciar': if (!(await iniciar())) process.exit(1); break;
  case 'monitores':
    for (const m of monitores()) decir(`${m.nombre}  ${m.ancho}x${m.alto}  ${m.x},${m.y}  ${m.principal ? '(principal)' : ''}`.trimEnd());
    break;
  case 'abrir': await abrir(); break;
  case 'cerrar': await cerrar(); break;
  default: fallar('uso: abrir.mjs estado|iniciar|monitores|abrir|cerrar [--monitor NOMBRE] [--demo] [--puerto N] [--ventana]');
}
