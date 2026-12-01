// El vigilante: decide apagar todo solo tras 2 ausencias seguidas de Claude, una sola instancia,
// y sale solo si no queda nada que vigilar. Todo con funciones falsas (sin procesos reales).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { temporal } from '../ayudas-de-prueba.mjs';

const base = temporal('cerebro-vigilante-');
process.env.XDG_STATE_HOME = path.join(base, 'estado');
const V = await import('../lib/vigilante.mjs');

/** Dependencias falsas para correr(): `claude` es la secuencia de respuestas (la última se repite). */
function falso({ claude = [true], ollama = [false], panel = [false], pid = 5000, vive = () => false, datos = temporal('cerebro-vig-datos-') } = {}) {
  let t = 0;
  let i = 0;
  const reg = { apagado: 0, revisiones: 0, log: [] };
  const toma = (lista) => lista[Math.min(i, lista.length - 1)];
  const d = {
    datos, pid, vive,
    intervalo: 20_000,
    ahora: () => t,
    dormir: async (ms) => { t += ms; i++; },
    claudePresente: async () => { reg.revisiones++; return toma(claude); },
    hayOllama: async () => toma(ollama),
    hayPanel: async () => toma(panel),
    apagarTodo: async () => { reg.apagado++; },
    log: (x) => reg.log.push(x),
  };
  return { d, reg, tiempo: () => t };
}

test('paso: apagar solo tras 2 ausencias SEGUIDAS; null no cuenta', () => {
  let e = null;
  const p = (claude) => { const r = V.paso(e, { claude, trabajo: true, ahora: 0 }); e = r.estado; return r.accion; };
  assert.equal(p(false), 'seguir');
  assert.equal(p(true), 'seguir');
  assert.equal(p(false), 'seguir');
  assert.equal(p(null), 'seguir');
  assert.equal(e.ausencias, 1);
  assert.equal(p(false), 'apagar');
});

test('correr: con Claude presente-ausente-ausente apaga todo una vez y sale', async () => {
  const { d, reg } = falso({ claude: [true, false, false], ollama: [true] });
  const r = await V.correr(d);
  assert.equal(r.salida, 'apagado');
  assert.equal(reg.apagado, 1);
  assert.equal(reg.revisiones, 3);
  assert.ok(reg.log.some((x) => /Claude no aparece \(1\/2\)/.test(x)));
  assert.ok(reg.log.some((x) => /apago todo/.test(x)));
  assert.equal(fs.existsSync(V.rutaPid(d.datos)), false, 'suelta su archivo de pid al salir');
});

test('correr: ausencias sueltas (no seguidas) nunca apagan', async () => {
  const seq = [];
  for (let k = 0; k < 40; k++) seq.push(k % 2 === 0);
  const { d, reg } = falso({ claude: [...seq, true], ollama: [true, ...Array(39).fill(true), false] });
  d.ocioso = 60_000;
  const r = await V.correr(d);
  assert.equal(r.salida, 'ocioso');
  assert.equal(reg.apagado, 0);
});

test('correr: sale solo tras 10 min sin Ollama ni panel', async () => {
  const { d, reg, tiempo } = falso({ claude: [true], ollama: [true, true, false], panel: [false] });
  const r = await V.correr(d);
  assert.equal(r.salida, 'ocioso');
  assert.equal(reg.apagado, 0);
  // Revisiones en t = 0, 20 s, 40 s…; el último trabajo se vio en t = 20 s y sale justo 10 min después.
  assert.equal(tiempo(), 20_000 + V.OCIOSO);
  assert.ok(reg.log.some((x) => /nada que vigilar/.test(x)));
});

test('una sola instancia: si otro vigilante vivo tiene el pid, este sale sin hacer nada', async () => {
  const { d, reg } = falso({ claude: [false], pid: 5000, vive: (p) => p === 4000 });
  fs.mkdirSync(d.datos, { recursive: true });
  fs.writeFileSync(V.rutaPid(d.datos), '4000\n');
  const r = await V.correr(d);
  assert.deepEqual(r, { salida: 'otro', pid: 4000 });
  assert.equal(reg.revisiones, 0);
  assert.equal(reg.apagado, 0);
  assert.equal(fs.readFileSync(V.rutaPid(d.datos), 'utf8').trim(), '4000', 'no toca el pid del otro');
});

test('una sola instancia: un archivo de pid viejo (proceso muerto) se reemplaza', async () => {
  const { d } = falso({ claude: [false], pid: 5000, vive: () => false });
  fs.mkdirSync(d.datos, { recursive: true });
  fs.writeFileSync(V.rutaPid(d.datos), '4000\n');
  assert.equal((await V.correr(d)).salida, 'apagado');
});

test('iniciarVigilante: no lanza otro si ya corre; si no, lo lanza separado y oculto', () => {
  const datos = temporal('cerebro-vig-ini-');
  fs.writeFileSync(V.rutaPid(datos), '4000\n');
  assert.deepEqual(V.iniciarVigilante({ datos, vive: () => true, spawn: () => assert.fail('no debía lanzar') }), { yaCorria: true, pid: 4000 });
  const lanzados = [];
  const r = V.iniciarVigilante({ datos, vive: () => false, spawn: (exe, args, op) => { lanzados.push({ exe, args, op }); return { pid: 99, unref() {}, on() {} }; } });
  assert.deepEqual(r, { yaCorria: false, pid: 99 });
  assert.deepEqual(lanzados[0].args.slice(-2), ['vigilante', 'correr']);
  assert.equal(lanzados[0].op.detached, true);
  assert.equal(lanzados[0].op.windowsHide, true);
});

test('claudeEnTasklist: claude.exe sin importar mayúsculas, sin node ni el propio pid', () => {
  const salida = [
    '"Claude.exe","100","Console","1","300,000 K"',
    '"claude.exe","200","Console","1","30,000 K"',
    '"node.exe","300","Console","1","30,000 K"',
    '"claude-helper.exe","400","Console","1","3,000 K"',
  ].join('\r\n');
  assert.deepEqual(V.claudeEnTasklist(salida, 999), [100, 200]);
  assert.deepEqual(V.claudeEnTasklist(salida, 200), [100]);
  assert.deepEqual(V.claudeEnTasklist('"node.exe","300","Console","1","1 K"', 1), []);
});

test('claudePresente: Windows con tasklist; Linux con pgrep sin contar node ni a sí mismo; fallo = null', () => {
  const win = (stdout, status = 0) => V.claudePresente({ plataforma: 'win32', propio: 1, spawnSync: () => ({ status, stdout }) });
  assert.equal(win('"claude.exe","10","Console","1","1 K"'), true);
  assert.equal(win('"node.exe","10","Console","1","1 K"'), false);
  assert.equal(win('', 1), null);
  const unix = (pgrep, ps) => V.claudePresente({
    plataforma: 'linux', propio: 1,
    spawnSync: (cmd) => (cmd === 'pgrep' ? pgrep : ps),
  });
  assert.equal(unix({ status: 1, stdout: '' }), false);
  assert.equal(unix({ status: 0, stdout: '1\n20\n' }, { status: 0, stdout: '   20 node\n' }), false);
  assert.equal(unix({ status: 0, stdout: '1\n20\n30\n' }, { status: 0, stdout: '   20 node\n   30 claude\n' }), true);
  assert.equal(unix({ status: 0, stdout: '1\n' }, { status: 0, stdout: '' }), false);
  assert.equal(unix({ status: 3, stdout: '' }), null);
});

test('apagarTodo: apaga Ollama, cierra el panel con abrir.mjs y detiene indexar si su pid es node', async () => {
  const datos = temporal('cerebro-vig-apagar-');
  fs.writeFileSync(path.join(datos, 'biblioteca.lock'), '321');
  fs.writeFileSync(path.join(datos, 'aprender.pid'), '654\n'); // vivo pero ya no es node: no se toca
  const comandos = [];
  const log = [];
  let ollama = 0;
  await V.apagarTodo({
    datos, plataforma: 'win32', vive: () => true, log: (x) => log.push(x),
    apagarOllama: async () => { ollama++; return { descargados: ['gemma3:12b'], detenidos: ['ollama.exe'], quedaApi: false }; },
    spawnSync: (c, a) => {
      comandos.push([path.basename(c), ...a.map((x) => (x.endsWith('abrir.mjs') ? 'abrir.mjs' : x))].join(' '));
      if (c === 'tasklist') return { status: 0, stdout: a[1] === 'PID eq 321' ? '"node.exe","321","Console","1","1 K"' : '"notepad.exe","654","Console","1","1 K"' };
      return { status: 0, stdout: c === process.execPath ? 'Cerré la ventana del panel.\nPanel detenido.\n' : '' };
    },
  });
  assert.equal(ollama, 1);
  assert.ok(comandos.some((x) => / abrir\.mjs cerrar$/.test(x)));
  assert.ok(comandos.includes('taskkill /PID 321 /T /F'));
  assert.ok(!comandos.includes('taskkill /PID 654 /T /F'));
  assert.ok(log.some((x) => /Ollama: descargué gemma3:12b; detuve ollama\.exe/.test(x)));
  assert.ok(log.some((x) => /panel: Cerré la ventana del panel\. · Panel detenido\./.test(x)));
  assert.ok(log.some((x) => /biblioteca indexar \(pid 321\): detenido/.test(x)));
});

test('registrar: la bitácora se queda en las últimas ~200 líneas', () => {
  const datos = temporal('cerebro-vig-log-');
  for (let k = 0; k < 300; k++) V.registrar(`línea ${k}`, { datos, ahora: 0 });
  const lineas = fs.readFileSync(V.rutaLog(datos), 'utf8').trim().split('\n');
  assert.ok(lineas.length <= 250 && lineas.length >= 200);
  assert.match(lineas.at(-1), /línea 299$/);
});

test('hayPanel: según servidor.pid o navegador.pid vivos', () => {
  const datos = temporal('cerebro-vig-panel-');
  assert.equal(V.hayPanel({ datos, vive: () => true }), false);
  fs.writeFileSync(path.join(datos, 'servidor.pid'), '55\n4317\n');
  assert.equal(V.hayPanel({ datos, vive: (p) => p === 55 }), true);
  assert.equal(V.hayPanel({ datos, vive: () => false }), false);
});
