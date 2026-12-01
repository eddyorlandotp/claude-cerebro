// Rutas de Windows (con \ y letra de unidad) en el intérprete del transcript.
// Son funciones puras: corren igual en Linux, macOS y Windows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificar, resumir, skillPorRuta } from '../lib/transcript.mjs';

const w = String.raw;

test('skillPorRuta reconoce un SKILL.md con rutas de Windows', () => {
  const r = skillPorRuta('Read', { file_path: w`C:\Users\ana\.claude\plugins\cache\cerebro\cerebro-web\0.4.0\skills\seo-tecnico\SKILL.md` });
  assert.equal(r?.nombre, 'seo-tecnico');
  assert.equal(skillPorRuta('Read', { file_path: 'C:/Users/ana/.claude/skills/mia/SKILL.md' })?.nombre, 'mia');
  assert.equal(skillPorRuta('Read', { file_path: w`C:\Users\ana\proyecto\SKILL.md` }), null);
});

test('arana leer se detecta con ruta \\ y desde PowerShell', () => {
  const cmd = w`node C:\Users\ana\.claude\plugins\cache\cerebro\cerebro-panel\0.4.0\arana\bin\arana.mjs leer cerebro-web:seo-tecnico`;
  assert.deepEqual(skillPorRuta('Bash', { command: cmd }), { id: 'cerebro-web:seo-tecnico' });
  assert.deepEqual(skillPorRuta('PowerShell', { command: cmd }), { id: 'cerebro-web:seo-tecnico' });
});

test('PowerShell es un comando y se resume con su texto', () => {
  assert.equal(clasificar('PowerShell'), 'comando');
  assert.equal(resumir('PowerShell', { command: 'Get-ChildItem' }, null), 'Get-ChildItem');
});

test('rutas de Windows se muestran relativas al proyecto (sin importar mayúsculas ni separador)', () => {
  const cwd = w`C:\Users\ana\proyecto`;
  assert.equal(resumir('Read', { file_path: w`C:\Users\ana\proyecto\src\app.js` }, cwd), w`src\app.js`);
  assert.equal(resumir('Edit', { file_path: w`c:\users\ana\Proyecto\README.md` }, cwd), 'README.md');
  assert.equal(resumir('Read', { file_path: 'C:/Users/ana/proyecto/a/b.js' }, cwd), 'a/b.js');
  assert.equal(resumir('Read', { file_path: w`D:\otra\cosa.txt` }, cwd), w`D:\otra\cosa.txt`);
  // Linux sigue igual
  assert.equal(resumir('Read', { file_path: '/home/ana/p/x.js' }, '/home/ana/p'), 'x.js');
});

test('una ruta de Windows larga se recorta en un separador', () => {
  const larga = w`C:\Users\ana\proyecto-muy-largo\carpeta-uno\carpeta-dos\carpeta-tres\carpeta-cuatro\archivo-final.js`;
  const r = resumir('Read', { file_path: larga }, null);
  assert.ok(r.length <= 80, r);
  assert.match(r, /^…\\/);
});
