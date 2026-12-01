// Pruebas de la biblioteca local (SQLite FTS5): troceo, índice incremental, búsqueda y `arana leer --seccion`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ARANA, temporal, escribir } from '../ayudas-de-prueba.mjs';

const base = temporal();
process.env.XDG_STATE_HOME = path.join(base, 'estado-propio');
const { trozosMarkdown, trozosJson, trozosCsv, MAX_PASAJE } = await import('../lib/biblioteca-trozos.mjs');
const { consultaFts, recortarPasaje, cargarSqlite } = await import('../lib/biblioteca.mjs');
const haySqlite = Boolean(await cargarSqlite());
const conSqlite = { skip: !haySqlite && 'este Node no trae node:sqlite' };

test('markdown: secciones por encabezado, sin confundir # dentro de código, y secciones largas partidas', () => {
  const largo = Array.from({ length: 40 }, (_, i) => `Párrafo ${i} con bastante texto para que la sección pase del tope de caracteres permitido.\n`).join('\n');
  const md = `---\ntitle: Guía\n---\nIntro breve.\n\n## Instalación\nCorre npm i.\n\n\`\`\`bash\n# esto es un comentario, no un título\nnpm i\n\`\`\`\n\n### Detalle\nMás.\n\n## Largo\n${largo}`;
  const t = trozosMarkdown(md, { niveles: 3 });
  assert.equal(t[0].seccion, 'Guía');
  assert.equal(t[0].linea, 4);
  const inst = t.find((x) => x.seccion === 'Instalación');
  assert.equal(inst.linea, 6);
  assert.match(inst.texto, /# esto es un comentario/);
  assert.ok(!t.some((x) => x.seccion.startsWith('esto es')));
  // Una subsección de casi nada se pega a la anterior en vez de ser un pasaje suelto
  assert.ok(!t.some((x) => x.seccion === 'Detalle'));
  assert.match(inst.texto, /### Detalle\nMás\.$/);
  // Un encabezado sin cuerpo pasa como contexto al título de la siguiente
  const solo = trozosMarkdown('# Página\n\n<!-- generado -->\n\n# Precios\nCada llamada cuesta un crédito y hay tope diario.\n');
  assert.deepEqual(solo.map((x) => [x.seccion, x.linea]), [['Página › Precios', 5]]);
  const largos = t.filter((x) => x.seccion === 'Largo');
  assert.ok(largos.length >= 3, `partes: ${largos.length}`);
  assert.ok(largos.every((x) => x.texto.length <= MAX_PASAJE));
  assert.ok(largos[1].linea > largos[0].linea);
  const lineas = md.split('\n');
  for (const p of largos) assert.equal(lineas[p.linea - 1].trim(), p.texto.split('\n')[0].trim(), 'la línea apunta al inicio del pasaje');
  // Con niveles 2 (SKILL.md), ### no parte
  assert.ok(!trozosMarkdown(md, { niveles: 2 }).some((x) => x.seccion === 'Detalle'));
});

test('JSON: aplanado en `ruta.de.la.clave: valor`, un grupo por clave de primer nivel', () => {
  const crudo = JSON.stringify({ comisiones: { juguetes: { porcentaje: 15, minimo: 0.3 }, libros: [{ nombre: 'tapa dura', tasa: 8 }] }, version: 2 }, null, 2);
  const t = trozosJson(crudo);
  assert.deepEqual(t.map((x) => x.seccion), ['comisiones', 'version']);
  assert.match(t[0].texto, /^comisiones\.juguetes\.porcentaje: 15$/m);
  assert.match(t[0].texto, /^comisiones\.libros\[0\]\.nombre: tapa dura$/m);
  assert.equal(t[1].texto, 'version: 2');
  assert.equal(t[1].linea, crudo.split('\n').findIndex((l) => l.includes('"version"')) + 1);
  // JSON roto: se trata como texto, sin lanzar
  assert.ok(trozosJson('{ roto').length === 1);
});

test('CSV: un pasaje por ~20 filas, cada uno con el encabezado', () => {
  const filas = Array.from({ length: 45 }, (_, i) => `producto${i},${i * 2}`);
  const t = trozosCsv(['nombre,precio', ...filas].join('\n'));
  assert.equal(t.length, 3);
  for (const p of t) assert.ok(p.texto.startsWith('nombre,precio\n'));
  assert.equal(t[0].seccion, 'filas 1-20');
  assert.equal(t[0].linea, 2);
  assert.equal(t[2].texto.split('\n').length, 6);
  assert.deepEqual(trozosCsv(''), []);
});

test('consultaFts solo deja raíces de letras y dígitos, entre comillas', () => {
  assert.equal(consultaFts('las importaciones'), '"import"*');
  for (const raro of ['"', '*', 'AND', 'OR NOT', 'NEAR(', '🚀🔥', '', '   ', 'a:b -c ^d', "'; DROP TABLE trozos; --"]) {
    const q = consultaFts(raro);
    assert.match(q, /^("[a-z0-9]+"\*?( OR "[a-z0-9]+"\*?)*)?$/, raro);
  }
});

test('recortarPasaje deja ≤ 600 caracteres alrededor de lo que encaja', () => {
  const texto = Array.from({ length: 60 }, (_, i) => (i === 40 ? 'aquí se explica la importación de CSV' : `relleno número ${i} sin nada interesante`)).join('\n');
  const r = recortarPasaje(texto, ['import']);
  assert.ok(r.length <= 610, `midió ${r.length}`);
  assert.match(r, /importación de CSV/);
  assert.ok(r.startsWith('…'));
});

// ---------------------------------------------------------------- integración con el CLI

function instalacion() {
  const raiz = temporal();
  const configDir = path.join(raiz, '.claude');
  const plugin = path.join(raiz, 'plugins', 'demo');
  escribir(path.join(plugin, '.claude-plugin', 'plugin.json'), { name: 'demo', version: '1.0.0' });
  const dirSkill = path.join(plugin, 'skills', 'importar');
  escribir(path.join(dirSkill, 'SKILL.md'), [
    '---', 'name: importar', 'description: Importar datos de tiendas', 'disable-model-invocation: true', 'arana: suspendida', '---', '',
    '# Tiendas', '', 'Intro de la skill.', '',
    '## Importación de catálogos', 'Para la importación usa el script con la carpeta ${CLAUDE_SKILL_DIR}.', 'Revisa los encabezados.', '',
    '## Exportar reportes', 'Genera un reporte semanal en PDF.', '',
    '## Errores comunes', 'Si truena, revisa la codificación UTF-8.', '',
  ].join('\n'));
  escribir(path.join(dirSkill, 'references', 'guia.md'), '# Guía\n\n## Webhooks de pago\nLos webhooks firmados se validan con HMAC.\n');
  escribir(path.join(dirSkill, 'datos', 'comisiones.json'), { comisiones: { juguetes: { porcentaje: 15 } }, envios: { gratis: 'desde 299' } });
  escribir(path.join(dirSkill, 'datos', 'tabla.csv'), 'pais,impuesto\nMéxico,16\nChile,19\n');
  escribir(path.join(dirSkill, 'notas.md'), 'no se indexa: no está en references/, datos/ ni plantillas/ zanahoria');
  const instalados = { version: 2, plugins: { 'demo@local': [{ scope: 'user', installPath: plugin, version: '1.0.0' }] } };
  escribir(path.join(configDir, 'plugins', 'installed_plugins.json'), instalados);
  escribir(path.join(configDir, 'settings.json'), { enabledPlugins: { 'demo@local': true } });

  const espejos = path.join(raiz, 'espejos');
  const espejo = path.join(espejos, 'demo--docs');
  fs.mkdirSync(path.join(espejo, '.git'), { recursive: true });
  escribir(path.join(espejo, 'docs', 'datastore.md'), '# DataStore\n\n## Guardar datos del jugador\nUsa SetAsync para guardar progreso; con UpdateAsync evitas carreras.\n\n## Límites\nCada llave guarda hasta 4 MB.\n');
  escribir(path.join(espejo, 'docs', 'vieja.md'), '# Página vieja\n\nTexto con la palabra ornitorrinco.\n');
  escribir(path.join(espejo, 'docs', 'notas.txt'), 'Notas sueltas sobre importaciones masivas y lotes.\n');
  escribir(path.join(espejo, 'node_modules', 'x', 'README.md'), '# Paquete\nzanahoria en node_modules\n');
  fs.writeFileSync(path.join(espejo, 'docs', 'binario.md'), Buffer.from([0x23, 0x20, 0x00, 0x01, 0x7a, 0x61, 0x6e, 0x61, 0x68, 0x6f, 0x72, 0x69, 0x61]));
  escribir(path.join(espejo, 'docs', 'enorme.md'), '# Enorme\n' + 'zanahoria '.repeat(120_000));
  const datos = path.join(raiz, 'estado');
  escribir(path.join(datos, 'cerebro-panel', 'config.json'), { espejos: { dir: espejos } });
  const env = { ...process.env, CLAUDE_CONFIG_DIR: configDir, XDG_STATE_HOME: datos, HOME: raiz, USERPROFILE: raiz };
  delete env.CLAUDE_PROJECT_DIR;
  return { raiz, configDir, dirSkill, espejo, datos, env };
}

function correr(e, args, entrada = '') {
  const r = spawnSync(process.execPath, [ARANA, ...args], { input: entrada, encoding: 'utf8', env: e.env, cwd: e.raiz, timeout: 60000 });
  return { codigo: r.status, salida: r.stdout, error: r.stderr };
}

test('indexar y buscar: acentos, plurales, tipos y espejos', conSqlite, () => {
  const e = instalacion();
  assert.match(correr(e, ['biblioteca', 'buscar', 'importación']).salida, /arana biblioteca indexar/);
  const r = correr(e, ['biblioteca', 'indexar', '--hilos', '1']);
  assert.equal(r.codigo, 0, r.error);
  // SKILL.md + guia.md + 2 de datos + 3 docs (binario registrado sin pasajes); el enorme se salta
  assert.match(r.salida, /Indexé 8 archivos nuevos o cambiados \(\d+ pasajes\) y quité 0; salté 1 de más de 1 MB\./);
  assert.match(r.salida, /con 1 hilo · base /);

  const imp = correr(e, ['biblioteca', 'buscar', 'importaciones', '--tipo', 'skill']);
  assert.equal(imp.codigo, 0, imp.error);
  assert.match(imp.salida.split('\n')[0], /^\[skill\] demo:importar › Importación de catálogos \(SKILL\.md:12\)$/);
  assert.match(imp.salida, /Para la importación usa el script/);

  const docs = correr(e, ['biblioteca', 'buscar', 'guardar datos jugador', '--tipo', 'doc']);
  assert.match(docs.salida.split('\n')[0], /^\[doc\] demo--docs › DataStore › Guardar datos del jugador \(docs\/datastore\.md:3\)$/);
  assert.match(docs.salida, /rutas de docs relativas a /);
  assert.match(correr(e, ['biblioteca', 'buscar', 'importacion masiva', '--espejo', 'demo--docs']).salida, /\(docs\/notas\.txt:1\)/);
  assert.match(correr(e, ['biblioteca', 'buscar', 'importacion', '--espejo', 'no-existe']).salida, /nada en la biblioteca local encaja/);

  const dato = JSON.parse(correr(e, ['biblioteca', 'buscar', 'comisión juguetes', '--json']).salida);
  assert.equal(dato[0].tipo, 'dato');
  assert.equal(dato[0].archivo, 'datos/comisiones.json');
  assert.match(dato[0].texto, /comisiones\.juguetes\.porcentaje: 15/);
  assert.ok(path.isAbsolute(dato[0].ruta));
  assert.match(correr(e, ['biblioteca', 'buscar', 'impuesto Chile']).salida, /\[dato\] demo:importar › filas 1-2 \(datos\/tabla\.csv:2\)/);
  assert.match(correr(e, ['biblioteca', 'buscar', 'webhooks firmados']).salida, /references\/guia\.md:3/);
  // Lo que no debe entrar: node_modules, archivos fuera de references/datos/plantillas, binarios, enormes
  assert.match(correr(e, ['biblioteca', 'buscar', 'zanahoria']).salida, /nada en la biblioteca local encaja/);

  const est = correr(e, ['biblioteca', 'estado']).salida;
  assert.match(est, /último índice 20\d\d-/);
  assert.match(est, /^ {2}doc +\d+ pasajes +3 archivos$/m);
  assert.match(est, /demo--docs/);
});

test('indexar es incremental: toma un archivo cambiado y quita uno borrado', conSqlite, () => {
  const e = instalacion();
  correr(e, ['biblioteca', 'indexar', '--hilos', '1']);
  assert.match(correr(e, ['biblioteca', 'indexar', '--hilos', '1']).salida, /Indexé 0 archivos nuevos o cambiados \(0 pasajes\) y quité 0/);
  assert.match(correr(e, ['biblioteca', 'buscar', 'ornitorrinco']).salida, /docs\/vieja\.md/);
  fs.rmSync(path.join(e.espejo, 'docs', 'vieja.md'));
  const ds = path.join(e.espejo, 'docs', 'datastore.md');
  fs.writeFileSync(ds, '# DataStore\n\n## Sesiones bloqueadas\nUsa MemoryStore para candados de sesión con caducidad.\n');
  const futuro = new Date(Date.now() + 5000);
  fs.utimesSync(ds, futuro, futuro);
  assert.match(correr(e, ['biblioteca', 'indexar', '--docs', '--hilos', '1']).salida, /Indexé 1 archivos nuevos o cambiados \(1 pasajes\) y quité 1; salté 1/);
  assert.match(correr(e, ['biblioteca', 'buscar', 'ornitorrinco']).salida, /nada en la biblioteca local encaja/);
  assert.match(correr(e, ['biblioteca', 'buscar', 'candados memorystore']).salida, /Sesiones bloqueadas/);
  assert.match(correr(e, ['biblioteca', 'buscar', 'SetAsync']).salida, /nada en la biblioteca local encaja/);
  // --docs no toca las skills
  assert.match(correr(e, ['biblioteca', 'buscar', 'importaciones']).salida, /Importación de catálogos/);
});

test('consultas raras nunca truenan', conSqlite, () => {
  const e = instalacion();
  correr(e, ['biblioteca', 'indexar', '--hilos', '1']);
  for (const q of ['"', '*', 'AND', 'OR NOT', 'NEAR(', '🚀🔥', '"importación', 'import*', 'a:b -c ^d', "'; DROP TABLE trozos; --", '((()))']) {
    const r = correr(e, ['biblioteca', 'buscar', q]);
    assert.equal(r.codigo, 0, `${q}: ${r.error}`);
    assert.equal(r.error, '', q);
  }
  const vacia = correr(e, ['biblioteca', 'buscar', '']);
  assert.equal(vacia.codigo, 2);
  assert.match(vacia.error, /^Uso: arana biblioteca buscar/);
  assert.match(correr(e, ['biblioteca', 'buscar', '--json', '🚀']).salida, /^\[\]/);
  assert.equal(correr(e, ['biblioteca', 'buscar', 'x', '--tipo', 'raro']).codigo, 2);
  // Y la base sigue sana
  assert.match(correr(e, ['biblioteca', 'buscar', 'importaciones']).salida, /Importación de catálogos/);
});

test('mismos resultados con varios hilos que con uno', conSqlite, () => {
  const a = instalacion();
  const b = instalacion();
  for (const e of [a, b]) {
    for (let i = 0; i < 130; i++) escribir(path.join(e.espejo, 'docs', 'serie', `p${i}.md`), `# Página ${i}\n\n## Sección ${i}\nTexto de relleno codigo${i}x sobre colas y reintentos.\n`);
  }
  const uno = correr(a, ['biblioteca', 'indexar', '--hilos', '1']);
  const varios = correr(b, ['biblioteca', 'indexar', '--hilos', '3']);
  assert.equal(varios.codigo, 0, varios.error);
  const totales = (s) => /Total: (\d+) archivos, (\d+) pasajes/.exec(s).slice(1).join('/');
  assert.equal(totales(varios.salida), totales(uno.salida));
  assert.match(varios.salida, /con 3 hilos/);
  assert.match(correr(b, ['biblioteca', 'buscar', 'codigo77x']).salida, /docs\/serie\/p77\.md:3/);
});

test('leer --indice y --seccion; leer normal no cambia', () => {
  const e = instalacion();
  const normal = correr(e, ['leer', 'demo:importar']);
  assert.equal(normal.codigo, 0, normal.error);
  assert.match(normal.salida, /^# skill demo:importar · carpeta: .+importar\n# Tiendas\n/);
  assert.match(normal.salida, /## Exportar reportes/);
  assert.ok(!normal.salida.includes('Secciones ('));

  const indice = correr(e, ['leer', 'demo:importar', '--indice']).salida;
  assert.equal(indice.split('\n')[0], normal.salida.split('\n')[0]);
  assert.match(indice, /L12 +4 líneas {2}Importación de catálogos/);
  assert.match(indice, /L16 +3 líneas {2}Exportar reportes/);
  assert.match(indice, /L8 +4 líneas {2}Tiendas/);
  assert.ok(!indice.includes('Genera un reporte'));

  const sec = correr(e, ['leer', 'demo:importar', '--seccion', 'importaciones']).salida;
  assert.equal(sec.split('\n')[0], normal.salida.split('\n')[0]);
  assert.match(sec, /## Importación de catálogos\nPara la importación usa el script con la carpeta .+importar\./);
  assert.ok(!sec.includes('Exportar reportes'));
  assert.match(correr(e, ['leer', 'demo:importar', '--seccion', 'codificación']).salida, /## Errores comunes/);
  const nada = correr(e, ['leer', 'demo:importar', '--seccion', 'ornitorrinco']);
  assert.equal(nada.codigo, 0);
  assert.match(nada.salida, /ninguna sección encaja/);
  assert.match(nada.salida, /Exportar reportes/);
});

test('SessionStart menciona la biblioteca y la indexa en segundo plano, salvo con biblioteca: false', () => {
  const e = instalacion();
  const inicio = correr(e, ['hook', 'SessionStart'], JSON.stringify({ session_id: 's1', source: 'startup', cwd: e.raiz }));
  assert.equal(inicio.codigo, 0);
  const marca = path.join(e.datos, 'cerebro-panel', 'biblioteca.json');
  if (haySqlite) {
    assert.match(inicio.salida, /arana biblioteca buscar "<tema>"/);
    assert.ok(JSON.parse(fs.readFileSync(marca, 'utf8')).lanzada, 'se lanzó la indexación');
  }
  const otra = instalacion();
  escribir(path.join(otra.datos, 'cerebro-panel', 'config.json'), { arana: { biblioteca: false } });
  const sin = correr(otra, ['hook', 'SessionStart'], JSON.stringify({ session_id: 's1', source: 'startup', cwd: otra.raiz }));
  assert.equal(sin.codigo, 0);
  assert.match(sin.salida, /skills están en suspensión/);
  assert.ok(!sin.salida.includes('biblioteca'));
  assert.ok(!fs.existsSync(path.join(otra.datos, 'cerebro-panel', 'biblioteca.json')));
});
