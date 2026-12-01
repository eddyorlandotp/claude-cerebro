// arana citas: archivos y líneas, skills, cifras contra su fuente, fechas viejas y URLs (con fetch falso).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ARANA, temporal, escribir } from '../ayudas-de-prueba.mjs';
import { revisarCitas, formatearCitas, valoresNumero, rutasDeLinea, candidatosRuta, deGitBash, fechasDeLinea, cifrasDeLinea } from '../lib/citas.mjs';

const HOY = new Date(Date.UTC(2026, 11, 1));
const sinSkills = () => ({ existe: true, candidatas: [] });

function carpeta() {
  const dir = temporal('cerebro-citas-');
  escribir(path.join(dir, 'datos', 'encuesta.csv'), 'region,pymes\nnorte,25%\nsur,"1.250"\n');
  escribir(path.join(dir, 'notas.md'), 'uno\ndos\ntres\n');
  return dir;
}
const revisar = (texto, dir, extra = {}) => revisarCitas(texto, { cwd: dir, hoy: HOY, buscarSkillFn: sinSkills, ...extra });
const tipos = (r) => r.problemas.map((p) => p.tipo);

test('archivo limpio: sin problemas', async () => {
  const dir = carpeta();
  const r = await revisar('Ver notas.md:2 y [notas](notas.md#L3).\nEl norte tiene 25% (datos/encuesta.csv).\nVerificado nov 2026.\n', dir);
  assert.deepEqual(r.problemas, []);
  assert.equal(r.revisadas.archivos, 3);
  assert.equal(r.revisadas.cifras, 1);
  assert.match(formatearCitas(r), /^Veredicto: sin problemas en \d+ referencias revisadas\.$/);
});

test('línea que no existe y archivo que no existe', async () => {
  const dir = carpeta();
  const r = await revisar('La regla está en notas.md:40.\nY en `src/fantasma.ts:12`.\nRango notas.md:2-9.\n', dir);
  assert.deepEqual(tipos(r), ['línea', 'archivo', 'línea']);
  assert.match(r.problemas[0].detalle, /tiene 3/);
  assert.equal(r.problemas[1].ref, 'src/fantasma.ts:12');
});

test('rutas de Windows: se reconocen y se comprueban', async () => {
  const p = rutasDeLinea('Ver C:\\proyecto\\src\\app.ts:12 y D:/datos/x.md.');
  assert.deepEqual(p.map((x) => [x.ref, x.linea]), [['C:\\proyecto\\src\\app.ts', 12], ['D:/datos/x.md', null]]);
  assert.deepEqual(candidatosRuta('C:\\a\\b.md', { cwd: '/tmp', plataforma: 'win32' }), ['C:\\a\\b.md']);
  assert.equal(deGitBash('/c/Users/x.md', 'win32'), 'c:/Users/x.md');
  assert.equal(deGitBash('/c/Users/x.md', 'linux'), '/c/Users/x.md');
  // Ruta absoluta real de esta máquina (con \ en Windows), existente y con línea de más.
  const dir = carpeta();
  const abs = path.join(dir, 'notas.md');
  const r = await revisar(`Ver ${abs}:2 y ${abs}:7 y ${path.join(dir, 'nada.md')}`, dir);
  assert.deepEqual(tipos(r), ['línea', 'archivo']);
});

test('cifra que no coincide con su fuente (35% contra 25%)', async () => {
  const dir = carpeta();
  const r = await revisar('El 35% de las pymes del norte vende en línea (fuente: datos/encuesta.csv).\nEn el sur son 1,250 negocios\nsegún datos/encuesta.csv.\n', dir);
  assert.deepEqual(tipos(r), ['cifra']);
  assert.match(r.problemas[0].ref, /^35% \(encuesta\.csv\)/);
  assert.equal(r.problemas[0].detalle, 'número no encontrado en la fuente');
});

test('números: separadores de miles y coma o punto decimal', () => {
  assert.deepEqual(valoresNumero('1.250,50'), [1250.5]);
  assert.deepEqual(valoresNumero('1,250.50'), [1250.5]);
  assert.deepEqual(valoresNumero('1,250').sort((a, b) => a - b), [1.25, 1250]);
  assert.deepEqual(valoresNumero('1\u00a0250\u00a0000'), [1250000]);
  assert.deepEqual(valoresNumero('3,5'), [3.5]);
  // Años sueltos, números de un dígito y versiones no cuentan como cifras.
  assert.deepEqual(cifrasDeLinea('En 2026 hubo 3 casos y v12 pero $40 y 7%').map((c) => c.texto), ['$40', '7%']);
});

test('fechas viejas: "verificado <mes> <año>" e ISO', async () => {
  assert.equal(fechasDeLinea('Precios (verificado nov 2026)')[0].fecha.toISOString().slice(0, 10), '2026-11-30');
  const dir = carpeta();
  const r = await revisar('Precios verificado marzo 2026.\nCorte 2026-11-20.\nDato de 2025-01-15.\n', dir);
  assert.deepEqual(r.problemas.map((p) => [p.linea, p.tipo]), [[1, 'fecha'], [3, 'fecha']]);
  assert.match(r.problemas[0].detalle, /posiblemente viejo/);
  const laxo = await revisar('Precios verificado marzo 2026.\n', dir, { dias: 400 });
  assert.deepEqual(laxo.problemas, []);
});

test('skills: id inventado, `node:fs` no cuenta, nada dentro de bloques de código', async () => {
  const dir = carpeta();
  const pedidas = [];
  const buscarSkillFn = (id) => {
    pedidas.push(id);
    return id === 'cerebro-base:modo-mentor' ? { existe: true, candidatas: [] } : { existe: false, candidatas: ['cerebro-base:modo-mentor'] };
  };
  const r = await revisar('Usa `arana leer cerebro-base:modo-mentor`, `cerebro-base:inventada` e importa `node:fs`.\n```\nver falso/archivo.md:99\n```\n', dir, { buscarSkillFn });
  assert.deepEqual(pedidas, ['cerebro-base:modo-mentor', 'cerebro-base:inventada']);
  assert.deepEqual(tipos(r), ['skill']);
  assert.match(r.problemas[0].detalle, /quisiste decir cerebro-base:modo-mentor/);
});

test('URLs: sin --red solo se cuentan; con --red, fetch falso y tope de 20', async () => {
  const dir = carpeta();
  const texto = 'Doc https://ejemplo.test/ok. Rota https://ejemplo.test/404 y lenta https://ejemplo.test/lenta\n' +
    Array.from({ length: 22 }, (_, i) => `https://ejemplo.test/n${i}`).join(' ');
  const r0 = await revisar(texto, dir);
  assert.equal(r0.urlsSinRevisar, 25);
  assert.match(formatearCitas(r0), /25 URLs sin revisar \(agrega --red\)/);
  const pedidas = [];
  const fetchFn = async (url, opciones) => {
    pedidas.push([url, opciones.method, Object.keys(opciones).sort().join(',')]);
    if (url.endsWith('/lenta')) throw Object.assign(new Error('timeout'), { name: 'TimeoutError' });
    return { status: url.endsWith('/404') ? 404 : 200, body: null };
  };
  const r = await revisar(texto, dir, { red: true, fetchFn });
  assert.equal(r.revisadas.urls, 20);
  assert.equal(r.urlsOmitidas, 5);
  assert.deepEqual(r.problemas.map((p) => p.detalle), ['HTTP 404', 'sin respuesta en 8 s']);
  assert.ok(pedidas.every(([, m, k]) => m === 'HEAD' && k === 'method,redirect,signal'));
  assert.ok(pedidas.some(([u]) => u === 'https://ejemplo.test/ok'));
});

test('CLI: tabla, veredicto, código de salida y stdin', () => {
  const dir = carpeta();
  const doc = path.join(dir, 'informe.md');
  fs.writeFileSync(doc, 'El 35% del norte (datos/encuesta.csv).\nVer notas.md:40.\nVerificado ene 2020.\n');
  const env = { ...process.env, XDG_STATE_HOME: path.join(dir, 'estado'), CLAUDE_CONFIG_DIR: path.join(dir, '.claude') };
  const mal = spawnSync(process.execPath, [ARANA, 'citas', doc], { encoding: 'utf8', cwd: dir, env });
  assert.equal(mal.status, 2);
  const lineas = mal.stdout.trim().split('\n');
  assert.equal(lineas.length, 4);
  assert.match(lineas.at(-1), /^Veredicto: 3 problemas/);
  const bien = spawnSync(process.execPath, [ARANA, 'citas', '-'], { encoding: 'utf8', cwd: dir, env, input: 'Ver notas.md:1\n' });
  assert.equal(bien.status, 0, bien.stderr);
  assert.match(bien.stdout, /sin problemas/);
  const json = spawnSync(process.execPath, [ARANA, 'citas', doc, '--json'], { encoding: 'utf8', cwd: dir, env });
  assert.equal(JSON.parse(json.stdout).problemas.length, 3);
  const sinArg = spawnSync(process.execPath, [ARANA, 'citas'], { encoding: 'utf8', cwd: dir, env });
  assert.equal(sinArg.status, 2);
  assert.match(sinArg.stderr, /Uso: arana citas/);
});
