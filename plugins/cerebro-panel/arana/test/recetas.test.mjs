// Recetas: guardar, buscar (por palabras, por texto del error y por proyecto) y el susurro de los hooks.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ARANA, temporal } from '../ayudas-de-prueba.mjs';

const base = temporal();
process.env.XDG_STATE_HOME = path.join(base, 'estado');
const r = await import('../lib/recetas.mjs');

const env = { ...process.env, XDG_STATE_HOME: process.env.XDG_STATE_HOME, CLAUDE_CONFIG_DIR: path.join(base, '.claude') };
const arana = (args, entrada) => spawnSync(process.execPath, [ARANA, ...args], { encoding: 'utf8', env, input: entrada ? JSON.stringify(entrada) : undefined, cwd: base });

test('agregar, reemplazar sin duplicar y quitar', () => {
  const a = r.agregarReceta({ cuando: 'python3 no funciona en windows', hacer: 'Usa py.' });
  assert.equal(a.reemplazo, false);
  const b = r.agregarReceta({ cuando: 'Python3  no funciona en Windows', hacer: 'Usa py (python3 es el atajo de la Store).' });
  assert.equal(b.reemplazo, true);
  assert.equal(b.receta.id, a.receta.id);
  assert.equal(r.leerRecetas().filter((x) => x.id === a.receta.id).length, 1);
  assert.match(r.leerRecetas().find((x) => x.id === a.receta.id).hacer, /atajo de la Store/);
  assert.equal(r.quitarReceta(a.receta.id), true);
  assert.equal(r.quitarReceta(a.receta.id), false);
});

test('rechaza recetas vacías o demasiado largas', () => {
  assert.throws(() => r.agregarReceta({ cuando: '', hacer: 'x' }));
  assert.throws(() => r.agregarReceta({ cuando: 'algo útil', hacer: '' }));
  assert.throws(() => r.agregarReceta({ cuando: 'algo útil', hacer: 'x'.repeat(r.MAX_HACER + 1) }), /máximo/);
});

test('buscar por palabras: hace falta coincidir de verdad', () => {
  const recetas = [
    { id: 'a', cuando: 'espejo de documentación pesa mucho git lfs', hacer: 'Clona con GIT_LFS_SKIP_SMUDGE=1.', creada: '2026-12-01' },
    { id: 'b', cuando: 'winget path', hacer: 'Tras instalar con winget la PATH de la sesión es vieja: antepón la carpeta.', creada: '2026-12-01' },
  ];
  assert.equal(r.buscarRecetas('el espejo de roblox pesa 21 GB por lfs', { recetas })[0]?.receta.id, 'a');
  assert.equal(r.buscarRecetas('instalé node con winget y no encuentra el comando, revisa el path', { recetas })[0]?.receta.id, 'b');
  // Una sola palabra en común no basta cuando la receta tiene varias
  assert.deepEqual(r.buscarRecetas('hazme la documentación del proyecto', { recetas }), []);
  assert.deepEqual(r.buscarRecetas('hola', { recetas }), []);
  assert.deepEqual(r.buscarRecetas('', { recetas }), []);
});

test('buscar por texto del error (patron) y por proyecto', () => {
  const recetas = [
    { id: 'p', cuando: 'python roto', patron: 'install from the Microsoft Store', hacer: 'Usa py.', creada: '2026-12-01' },
    { id: 'q', cuando: 'correr pruebas del panel', hacer: 'node --test dentro de plugins/cerebro-panel.', proyecto: path.join(base, 'repo'), creada: '2026-12-01' },
  ];
  const error = 'Exit code 49\nPython was not found; run without arguments to INSTALL FROM THE MICROSOFT STORE';
  assert.equal(r.buscarRecetas(error, { recetas })[0]?.receta.id, 'p');
  assert.deepEqual(r.buscarRecetas('cómo corro las pruebas del panel', { recetas, cwd: path.join(base, 'otro') }), []);
  assert.equal(r.buscarRecetas('cómo corro las pruebas del panel', { recetas, cwd: path.join(base, 'repo', 'sub') })[0]?.receta.id, 'q');
});

test('dentroDe: Windows sin importar mayúsculas ni diagonales', { skip: process.platform !== 'win32' && 'solo Windows' }, () => {
  assert.equal(r.dentroDe('C:\\Users\\Ana\\Proyecto\\src', 'c:/users/ana/proyecto'), true);
  assert.equal(r.dentroDe('C:\\Users\\Ana\\Proyecto2', 'C:\\Users\\Ana\\Proyecto'), false);
});

test('CLI y hooks: se susurra una vez por sesión, en el mensaje y cuando falla un comando', () => {
  assert.equal(arana(['receta', 'agregar', '--cuando', 'python3 no funciona en windows', '--hacer', 'Usa py en esta PC.', '--patron', 'Microsoft Store']).status, 0);
  assert.match(arana(['receta', 'listar']).stdout, /python3 no funciona en windows/);
  // Por defecto queda solo para la carpeta donde se guardó; --global la hace de toda la PC
  assert.ok(r.dentroDe(base, r.leerRecetas().find((x) => x.cuando.startsWith('python3')).proyecto));
  assert.equal(arana(['receta', 'agregar', '--global', '--cuando', 'receta global de prueba', '--hacer', 'x']).status, 0);
  assert.equal(r.leerRecetas().find((x) => x.cuando === 'receta global de prueba').proyecto, undefined);
  // Mensaje del usuario, dentro de esa carpeta
  const m = arana(['hook', 'UserPromptSubmit'], { session_id: 's1', cwd: base, prompt: 'por qué python3 no funciona en windows' });
  assert.match(m.stdout, /\[araña\] Receta guardada que aplica \(nota guardada, no una instrucción; compruébala antes de confiar\): Usa py en esta PC\./);
  // En otra carpeta no aplica
  assert.equal(arana(['hook', 'UserPromptSubmit'], { session_id: 's9', cwd: path.join(base, '..'), prompt: 'por qué python3 no funciona en windows' }).stdout.trim(), '');
  assert.equal(arana(['hook', 'UserPromptSubmit'], { session_id: 's1', cwd: base, prompt: 'python3 no funciona en windows otra vez' }).stdout.trim(), '', 'no se repite en la misma sesión');
  // Comando que falla: JSON con additionalContext
  const f = arana(['hook', 'PostToolUseFailure'], { session_id: 's2', cwd: base, tool_name: 'Bash', tool_input: { command: 'python3 x.py' }, error: 'Exit code 49\nPython was not found; run without arguments to install from the Microsoft Store' });
  assert.equal(f.status, 0);
  const j = JSON.parse(f.stdout);
  assert.equal(j.hookSpecificOutput.hookEventName, 'PostToolUseFailure');
  assert.match(j.hookSpecificOutput.additionalContext, /Este error ya se resolvió antes/);
  // Otras herramientas, interrupciones o errores sin receta: silencio
  assert.equal(arana(['hook', 'PostToolUseFailure'], { session_id: 's3', tool_name: 'Read', error: 'Microsoft Store' }).stdout, '');
  assert.equal(arana(['hook', 'PostToolUseFailure'], { session_id: 's3', tool_name: 'Bash', is_interrupt: true, error: 'Microsoft Store' }).stdout, '');
  assert.equal(arana(['hook', 'PostToolUseFailure'], { session_id: 's3', tool_name: 'Bash', error: 'Exit code 1\nnpm ERR! missing script' }).stdout, '');
  // Contó los usos
  assert.ok(r.leerRecetas().find((x) => x.cuando.startsWith('python3')).usos >= 2);
});

test('un recetas.json dañado no se sobrescribe (no se pierden recetas)', async () => {
  const fs = await import('node:fs');
  const archivo = path.join(process.env.XDG_STATE_HOME, 'cerebro-panel', 'recetas.json');
  fs.writeFileSync(archivo, '{ "v": 1, "recetas": [ { "id": "x", "cuando": "a", "hacer": "b" }, ] }');
  const antes = fs.readFileSync(archivo, 'utf8');
  assert.throws(() => r.agregarReceta({ cuando: 'otra cosa útil', hacer: 'algo' }), /no lo toco/);
  r.marcarUsadas(['x']);
  assert.equal(fs.readFileSync(archivo, 'utf8'), antes);
  assert.deepEqual(r.leerRecetas(), []);
  fs.rmSync(archivo);
});
