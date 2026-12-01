// Modelo local (Ollama): todo con fetch/spawn falsos, sin red y sin Ollama real.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ARANA, temporal, escribir } from '../ayudas-de-prueba.mjs';

const base = temporal('cerebro-local-');
process.env.XDG_STATE_HOME = path.join(base, 'estado');
const L = await import('../lib/local.mjs');

const respuesta = (json, ok = true, status = 200) => ({ ok, status, json: async () => json, text: async () => JSON.stringify(json) });

/** fetch falso: `rutas` mapea '/api/x' a una función (cuerpo) => json, o lanza si la API está "apagada". */
function fetchFalso(rutas, registro = []) {
  return async (url, op = {}) => {
    registro.push({ url, cuerpo: op.body ? JSON.parse(op.body) : null });
    assert.ok(url.startsWith('http://127.0.0.1:11434/'), `solo 127.0.0.1: ${url}`);
    const ruta = new URL(url).pathname;
    const f = rutas[ruta];
    if (!f) throw new Error('ECONNREFUSED');
    return respuesta(await f(op.body ? JSON.parse(op.body) : null));
  };
}

function reloj() {
  let t = 1_000_000;
  return { ahora: () => t, dormir: async (ms) => { t += ms; } };
}

// ---------------------------------------------------------------- trozos

test('trocear: corta en encabezados, respeta el máximo y conserva los números de línea', () => {
  const secciones = [];
  for (let s = 1; s <= 4; s++) {
    secciones.push(`## Sección ${s}`, '');
    for (let p = 0; p < 6; p++) secciones.push(`Párrafo ${s}.${p} ` + 'texto '.repeat(30), '');
  }
  secciones.push('```', '# esto no es encabezado', '```');
  const texto = secciones.join('\n');
  const trozos = L.trocear(texto, 1200);
  const lineas = texto.split('\n');
  assert.ok(trozos.length > 4);
  for (const t of trozos) {
    assert.ok(t.texto.length <= 1200, `trozo de ${t.texto.length}`);
    t.nums.forEach((n, k) => assert.equal(t.lineas[k], lineas[n - 1]));
  }
  // Cada sección empieza un trozo (se corta primero en encabezados).
  for (let s = 1; s <= 4; s++) assert.ok(trozos.some((t) => t.lineas[0] === `## Sección ${s}`));
  // Ninguna línea se pierde ni se repite.
  const todos = trozos.flatMap((t) => t.nums);
  assert.deepEqual(todos, [...new Set(todos)]);
  assert.equal(trozos.flatMap((t) => t.lineas).filter((l) => l.trim()).length, lineas.filter((l) => l.trim()).length);
});

test('trocear: una línea enorme se parte en pedazos con el mismo número', () => {
  const t = L.trocear('a\n' + 'x'.repeat(5000) + '\nb', 1000);
  assert.ok(t.every((x) => x.texto.length <= 1000));
  assert.ok(t.flatMap((x) => x.nums).filter((n) => n === 2).length >= 5);
});

// ---------------------------------------------------------------- resumir

function documento(secciones, caracteres) {
  const salida = [];
  for (let s = 1; s <= secciones; s++) {
    salida.push(`# Tema ${s}`, '');
    while (salida.join('\n').length < s * caracteres) salida.push(`Dato del tema ${s}: ` + 'palabra '.repeat(20), '');
  }
  return salida.join('\n');
}

test('resumir: texto corto = una sola llamada', async () => {
  const llamadas = [];
  const r = await L.resumir('# Hola\n\nUn texto corto.', { palabras: 50, generar: async (op) => { llamadas.push(op); return { texto: 'resumen corto' }; } });
  assert.equal(r.resumen, 'resumen corto');
  assert.equal(llamadas.length, 1);
  assert.equal(r.trozos, 1);
  assert.match(llamadas[0].prompt, /máximo 50 palabras/);
  assert.match(llamadas[0].sistema, /español/);
});

test('resumir: map-reduce en orden (cada trozo, luego los resúmenes en orden)', async () => {
  const texto = documento(3, 3500);
  const llamadas = [];
  const r = await L.resumir(texto, {
    palabras: 50, numCtx: 2048, enfoque: 'los datos',
    generar: async (op) => {
      llamadas.push(op.prompt);
      const m = /parte (\d+) de (\d+)/.exec(op.prompt);
      return { texto: m ? `R${m[1]}` : 'FINAL', evalCount: 10, evalDuration: 1e9 };
    },
  });
  assert.ok(r.trozos >= 3, `trozos: ${r.trozos}`);
  assert.equal(llamadas.length, r.trozos + 1);
  for (let i = 0; i < r.trozos; i++) assert.match(llamadas[i], new RegExp(`parte ${i + 1} de ${r.trozos}`));
  // El trozo 1 lleva el tema 1 y el último el tema 3.
  assert.match(llamadas[0], /Tema 1/);
  assert.match(llamadas[r.trozos - 1], /Tema 3/);
  const final = llamadas.at(-1);
  assert.match(final, /Únelos en un solo resumen de máximo 50 palabras/);
  assert.match(final, /Prioriza lo que importa para: los datos/);
  const posiciones = Array.from({ length: r.trozos }, (_, i) => final.indexOf(`[Parte ${i + 1}]\nR${i + 1}`));
  assert.ok(posiciones.every((p) => p >= 0));
  assert.deepEqual(posiciones, [...posiciones].sort((a, b) => a - b));
  assert.equal(r.resumen, 'FINAL');
  assert.equal(r.llamadas, r.trozos + 1);
  assert.equal(r.evalCount, 10 * (r.trozos + 1));
});

test('resumir: si los resúmenes juntos no caben, se reducen por grupos antes del final', async () => {
  const texto = documento(6, 3500);
  const llamadas = [];
  const r = await L.resumir(texto, {
    palabras: 50, numCtx: 2048,
    generar: async (op) => {
      llamadas.push(op.prompt);
      if (/Únelos en un solo resumen/.test(op.prompt)) return { texto: 'FINAL' };
      return { texto: 'resumen largo '.repeat(150) }; // ~2100 caracteres: no caben varios juntos
    },
  });
  assert.equal(r.resumen, 'FINAL');
  assert.ok(r.rondas >= 2, `rondas: ${r.rondas}`);
  const intermedias = llamadas.filter((p) => /resúmenes parciales consecutivos/.test(p));
  assert.ok(intermedias.length >= 1);
  // Orden: primero todos los trozos, luego intermedias, al final la unión.
  const ultimaParte = llamadas.findLastIndex((p) => /Esta es la parte/.test(p));
  assert.ok(ultimaParte < llamadas.indexOf(intermedias[0]));
  assert.match(llamadas.at(-1), /Únelos en un solo resumen/);
});

// ---------------------------------------------------------------- preguntar

const TEXTO = ['# Guía', '', 'El puerto del panel es 4317.', 'Se abre con abrir.mjs.', '', '## Otra cosa', '', 'Nada más.'].join('\n');

test('preguntar: "no está en el texto" se respeta tal cual', async () => {
  const r = await L.preguntar(TEXTO, '¿Cuál es la capital de Francia?', { generar: async () => ({ texto: 'No está en el texto.' }) });
  assert.equal(r.noEsta, true);
  assert.equal(L.formatearRespuesta(r), 'no está en el texto');
  assert.deepEqual(r.citas, []);
});

test('preguntar: las citas salen copiadas del archivo y se descartan las inventadas', async () => {
  let prompt = '';
  const r = await L.preguntar(TEXTO, '¿Qué puerto usa el panel?', {
    generar: async (op) => {
      prompt = op.prompt;
      return { texto: 'Usa el puerto 4317.\nCitas:\nL3: El puerto es 9999 (cita mal copiada)\nL42: inventada' };
    },
  });
  assert.match(prompt, /L3: El puerto del panel es 4317\./);
  assert.match(prompt, /Pregunta: ¿Qué puerto usa el panel\?/);
  assert.equal(r.noEsta, false);
  assert.equal(r.respuesta, 'Usa el puerto 4317.');
  assert.deepEqual(r.citas, [{ num: 3, linea: 'El puerto del panel es 4317.' }]);
  assert.deepEqual(r.invalidas, [42]);
  const salida = L.formatearRespuesta(r);
  assert.match(salida, /L3: El puerto del panel es 4317\./);
  assert.doesNotMatch(salida, /9999/);
  assert.match(salida, /L42; se descartaron/);
});

test('preguntar: sin citas válidas lo advierte', async () => {
  const r = await L.preguntar(TEXTO, '¿Qué puerto?', { generar: async () => ({ texto: 'El 4317.' }) });
  assert.match(L.formatearRespuesta(r), /no citó ninguna línea/);
});

test('preguntar: en un texto largo manda primero los trozos que tienen los términos de la pregunta', async () => {
  const lineas = [];
  for (let s = 1; s <= 60; s++) {
    lineas.push(`## Sección ${s}`, '');
    for (let p = 0; p < 8; p++) lineas.push(`Relleno genérico ${s}.${p} ` + 'lorem ipsum dolor '.repeat(6), '');
  }
  lineas.push('## Configuración del vigilante', '', 'El vigilante revisa cada veinte segundos si Claude sigue abierto.');
  const texto = lineas.join('\n');
  let prompt = '';
  const r = await L.preguntar(texto, '¿Cada cuánto revisa el vigilante?', { numCtx: 2048, generar: async (op) => { prompt = op.prompt; return { texto: 'Cada veinte segundos.\nCitas:\nL' + lineas.length + ': x' }; } });
  assert.ok(r.trozosEnviados < r.trozosTotales);
  assert.match(prompt, /El vigilante revisa cada veinte segundos/);
  assert.equal(r.citas[0].num, lineas.length);
});

// ---------------------------------------------------------------- configuración

test('configLocal: valores por defecto y switch de apagado', () => {
  assert.deepEqual(L.configLocal({}), { activo: true, modelo: 'gemma3:12b', numCtx: 8192 });
  assert.deepEqual(L.configLocal({ arana: { local: { activo: false, modelo: 'qwen3:8b', num_ctx: 4096 } } }), { activo: false, modelo: 'qwen3:8b', numCtx: 4096 });
});

test('con arana.local.activo false no se toca la red ni se arranca nada', async () => {
  let tocado = false;
  const d = { config: { arana: { local: { activo: false } } }, fetch: async () => { tocado = true; throw new Error('no'); }, spawn: () => { tocado = true; }, vigilante: async () => { tocado = true; } };
  await assert.rejects(L.generar({ prompt: 'x' }, d), (e) => e.code === 'LOCAL_APAGADO' && /arana\.local\.activo: false/.test(e.message));
  await assert.rejects(L.asegurar(d), (e) => e.code === 'LOCAL_APAGADO');
  assert.equal(tocado, false);
});

test('CLI: resumir y preguntar con el switch apagado dan un mensaje de una línea', () => {
  const dir = temporal('cerebro-local-cli-');
  const estado = path.join(dir, 'estado');
  escribir(path.join(estado, 'cerebro-panel', 'config.json'), { arana: { local: { activo: false } } });
  escribir(path.join(dir, 'a.md'), '# x\n\nhola\n');
  const env = { ...process.env, XDG_STATE_HOME: estado };
  for (const a of [['resumir', path.join(dir, 'a.md')], ['preguntar', path.join(dir, 'a.md'), '¿qué?']]) {
    const r = spawnSync(process.execPath, [ARANA, ...a], { env, encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.equal(r.stderr.trim().split('\n').length, 1);
    assert.match(r.stderr, /desactivado/);
  }
});

test('leerEntrada: tope de 2 MB', () => {
  assert.throws(() => L.leerEntrada('grande.md', { stat: () => ({ size: 3 * 1024 * 1024 }), leer: () => Buffer.alloc(1) }), /2 MB/);
  assert.throws(() => L.leerEntrada('-', { leer: () => Buffer.alloc(L.MAX_ENTRADA + 1) }), /2 MB/);
  assert.equal(L.leerEntrada('-', { leer: () => Buffer.from('hola') }), 'hola');
});

// ---------------------------------------------------------------- prender / apagar

test('buscarOllama: PATH primero, luego la carpeta de instalación de Windows', () => {
  const win = { plataforma: 'win32', env: { PATH: 'C:\\bin;C:\\otra', LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local' } };
  assert.equal(L.buscarOllama({ ...win, existe: (p) => p === 'C:\\otra\\ollama.exe' }), 'C:\\otra\\ollama.exe');
  assert.equal(L.buscarOllama({ ...win, existe: (p) => p === 'C:\\Users\\u\\AppData\\Local\\Programs\\Ollama\\ollama.exe' }), 'C:\\Users\\u\\AppData\\Local\\Programs\\Ollama\\ollama.exe');
  assert.equal(L.buscarOllama({ plataforma: 'linux', env: { PATH: '/usr/bin', HOME: '/home/u' }, existe: (p) => p === '/usr/local/bin/ollama' }), '/usr/local/bin/ollama');
  assert.equal(L.buscarOllama({ ...win, existe: () => false }), null);
});

test('asegurar: arranca el vigilante, lanza `ollama serve` oculto y separado, y espera a que responda', async () => {
  const datos = temporal('cerebro-local-datos-');
  const r0 = reloj();
  let intentos = 0;
  let vigilante = 0;
  const lanzados = [];
  const registro = [];
  const d = {
    ...r0, datos, config: {}, plataforma: 'win32', env: { PATH: '', LOCALAPPDATA: 'C:\\L' },
    existe: (p) => p.endsWith('ollama.exe'),
    vigilante: async () => { vigilante++; },
    spawn: (exe, args, op) => { lanzados.push({ exe, args, op }); return { pid: 4242, unref() {}, on() {} }; },
    fetch: fetchFalso({ '/api/version': () => { if (lanzados.length && ++intentos > 3) return { version: '0.40.0' }; throw new Error('ECONNREFUSED'); } }, registro),
  };
  const r = await L.asegurar(d);
  assert.equal(vigilante, 1);
  assert.equal(r.arrancado, true);
  assert.equal(lanzados.length, 1);
  assert.deepEqual(lanzados[0].args, ['serve']);
  assert.equal(lanzados[0].op.detached, true);
  assert.equal(lanzados[0].op.windowsHide, true);
  assert.equal(lanzados[0].op.env.OLLAMA_HOST, '127.0.0.1:11434');
  assert.equal(fs.readFileSync(path.join(datos, 'ollama.pid'), 'utf8').trim(), '4242');
  assert.ok(registro.every((x) => x.url.startsWith('http://127.0.0.1:11434/')));
});

test('asegurar: si Ollama ya responde no lanza nada, pero igual asegura el vigilante', async () => {
  let vigilante = 0;
  const d = { datos: temporal(), config: {}, vigilante: async () => { vigilante++; }, spawn: () => assert.fail('no debía lanzar'), fetch: fetchFalso({ '/api/version': () => ({ version: '0.40.0' }) }) };
  const r = await L.asegurar(d);
  assert.equal(r.arrancado, false);
  assert.equal(vigilante, 1);
});

test('generar: manda modelo, num_ctx, keep_alive 5m y stream false', async () => {
  const registro = [];
  const d = {
    datos: temporal(), config: { arana: { local: { modelo: 'gemma3:12b', num_ctx: 4096 } } }, vigilante: async () => {},
    fetch: fetchFalso({ '/api/version': () => ({ version: '0.40.0' }), '/api/generate': () => ({ response: ' hola ', eval_count: 20, eval_duration: 1e9 }) }, registro),
  };
  const r = await L.generar({ prompt: 'p', sistema: 's', maxTokens: 99, temperatura: 0 }, d);
  assert.equal(r.texto, 'hola');
  assert.equal(r.evalCount, 20);
  const cuerpo = registro.find((x) => x.url.endsWith('/api/generate')).cuerpo;
  assert.deepEqual(cuerpo, { model: 'gemma3:12b', prompt: 'p', system: 's', stream: false, keep_alive: '5m', options: { num_ctx: 4096, num_predict: 99, temperature: 0 } });
});

test('apagar (Windows): descarga el modelo, mata nuestro pid y cualquier ollama que quede', async () => {
  const datos = temporal('cerebro-local-apagar-');
  fs.writeFileSync(path.join(datos, 'ollama.pid'), '777\n');
  let arriba = true;
  let pidVivo = true;
  let otros = ['"ollama.exe","800","Console","1","1 K"', '"ollama app.exe","801","Console","1","1 K"'];
  const registro = [];
  const comandos = [];
  const d = {
    ...reloj(), datos, config: {}, plataforma: 'win32',
    vive: (p) => p === 777 && pidVivo,
    spawnSync: (c, a) => {
      if (c === 'tasklist') return { status: 0, stdout: ['"claude.exe","1","Console","1","1 K"', ...otros].join('\r\n') };
      comandos.push([c, ...a].join(' '));
      if (a[1] === '777') pidVivo = false;
      if (a[0] === '/IM') otros = otros.filter((l) => !l.startsWith(`"${a[1]}"`));
      arriba = false;
      return { status: 128 }; // taskkill /T suele salir distinto de 0 aunque haya cerrado: no se le cree
    },
    fetch: fetchFalso({
      '/api/version': () => { if (!arriba) throw new Error('ECONNREFUSED'); return { version: '0.40.0' }; },
      '/api/ps': () => ({ models: [{ name: 'gemma3:12b', size: 9e9, size_vram: 9e9 }] }),
      '/api/generate': () => ({}),
    }, registro),
  };
  const r = await L.apagar(d);
  assert.deepEqual(r.descargados, ['gemma3:12b']);
  assert.deepEqual(registro.find((x) => x.url.endsWith('/api/generate')).cuerpo, { model: 'gemma3:12b', keep_alive: 0 });
  assert.ok(comandos.includes('taskkill /PID 777 /T /F'));
  assert.ok(comandos.includes('taskkill /IM ollama app.exe /T /F'));
  assert.ok(comandos.includes('taskkill /IM ollama.exe /T /F'));
  assert.deepEqual(r.detenidos, ['pid 777 (el que arrancó la araña)', '1 ollama app.exe', '1 ollama.exe']);
  assert.equal(r.quedan, 0);
  assert.equal(fs.existsSync(path.join(datos, 'ollama.pid')), false);
  assert.equal(r.quedaApi, false);
});

test('cargados: GPU, CPU o mezcla según size_vram', async () => {
  const d = { fetch: fetchFalso({ '/api/ps': () => ({ models: [{ name: 'a', size: 100, size_vram: 100 }, { name: 'b', size: 100, size_vram: 0 }, { name: 'c', size: 100, size_vram: 40 }] }) }) };
  assert.deepEqual((await L.cargados(d)).map((m) => m.donde), ['GPU', 'CPU', 'mixto (40% en GPU)']);
});
