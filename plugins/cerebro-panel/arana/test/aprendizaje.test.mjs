// La araña aprende qué sugerencias sirven: conteos, factor, lectura del aviso y aprendizaje del historial.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { temporal } from '../ayudas-de-prueba.mjs';

const base = temporal();
process.env.XDG_STATE_HOME = path.join(base, 'estado');
const a = await import('../lib/aprendizaje.mjs');
const { recomendar } = await import('../lib/recomendar.mjs');

test('factor: sin historial no juzga; ignorada muchas veces baja; usada sube', () => {
  assert.equal(a.factorDe(undefined), 1);
  assert.equal(a.factorDe({ sug: 3, uso: 0 }), 1);
  assert.ok(a.factorDe({ sug: 4, uso: 0 }) < 1);
  assert.ok(a.factorDe({ sug: 12, uso: 0 }) < a.factorDe({ sug: 4, uso: 0 }));
  assert.ok(a.factorDe({ sug: 6, uso: 4 }) > 1);
});

test('coincide por id completo o por nombre (skill leída por ruta)', () => {
  assert.ok(a.coincide('cerebro-web:seo-tecnico', 'cerebro-web:seo-tecnico'));
  assert.ok(a.coincide('cerebro-web:seo-tecnico', 'seo-tecnico'));
  assert.ok(!a.coincide('cerebro-web:seo-tecnico', 'cerebro-web:landing-que-convierte'));
});

test('lee los ids del aviso de la araña y no confunde recetas', () => {
  assert.deepEqual(a.idsDeAviso('[araña] Skills que encajan: document-skills:pptx, claude-api:claude-api. Apagadas que servirían: netlify-skills:netlify-blobs.'),
    ['document-skills:pptx', 'claude-api:claude-api', 'netlify-skills:netlify-blobs']);
  assert.deepEqual(a.idsDeAviso('[araña] Skills en suspensión que encajan (…`arana leer <id>`): cerebro-web:seo-tecnico — SEO técnico y vistas…'), ['cerebro-web:seo-tecnico']);
  assert.deepEqual(a.idsDeAviso('[araña] Receta guardada que aplica: usa py: python3 es un atajo'), []);
  assert.deepEqual(a.idsDeAviso('hola'), []);
});

test('registrarTurno cuenta sugeridas y usadas', () => {
  a.registrarTurno(['x:uno', 'x:dos'], ['dos']);
  a.registrarTurno(['x:uno'], []);
  const r = a.leerAprendizaje().skills;
  assert.deepEqual([r['x:uno'].sug, r['x:uno'].uso], [2, 0]);
  assert.deepEqual([r['x:dos'].sug, r['x:dos'].uso], [1, 1]);
});

test('aprende del historial: sugerida y usada en el mismo turno, o ignorada', async () => {
  const config = path.join(base, '.claude');
  const dir = path.join(config, 'projects', 'proy');
  fs.mkdirSync(dir, { recursive: true });
  let n = 0;
  const id = () => `u${++n}`;
  const lineas = [];
  const prompt = (t) => lineas.push(JSON.stringify({ type: 'user', uuid: id(), timestamp: '2026-12-01T00:00:00Z', message: { role: 'user', content: t } }));
  const aviso = (t) => lineas.push(JSON.stringify({ type: 'attachment', timestamp: '2026-12-01T00:00:01Z', attachment: { type: 'hook_success', hookEvent: 'UserPromptSubmit', content: t } }));
  const usarSkill = (nombre) => lineas.push(JSON.stringify({ type: 'assistant', uuid: id(), timestamp: '2026-12-01T00:00:02Z', message: { role: 'assistant', content: [{ type: 'tool_use', id: id(), name: 'Skill', input: { skill: nombre } }] } }));
  prompt('hazme el SEO del sitio');
  aviso('[araña] Skills que encajan: cerebro-web:seo-tecnico.');
  usarSkill('cerebro-web:seo-tecnico');
  prompt('ahora una landing');
  aviso('[araña] Skills que encajan: cerebro-web:landing-que-convierte.');
  prompt('gracias');
  fs.writeFileSync(path.join(dir, 's1.jsonl'), lineas.join('\n') + '\n');
  const r = await a.aprenderDeHistorial({ configDir: config });
  assert.equal(r.archivos, 1);
  const s = a.leerAprendizaje().skills;
  assert.deepEqual([s['cerebro-web:seo-tecnico'].sug, s['cerebro-web:seo-tecnico'].uso], [1, 1]);
  assert.deepEqual([s['cerebro-web:landing-que-convierte'].sug, s['cerebro-web:landing-que-convierte'].uso], [1, 0]);
});

test('una skill ignorada muchas veces deja de sugerirse; las demás no cambian', () => {
  const indice = { plugins: [{ nombre: 'web', clave: 'web@x', activo: true, skills: [
    { id: 'web:landing-que-convierte', nombre: 'landing-que-convierte', desc: 'Estructura de una landing que convierte: hero, precios, CTA. Usa al decir landing, página de ventas.' },
  ] }] };
  const texto = 'hazme una landing para vender el curso';
  assert.equal(recomendar(indice, texto, { aprendizaje: { skills: {} } })[0]?.id, 'web:landing-que-convierte');
  const ignorada = { skills: { 'web:landing-que-convierte': { sug: 12, uso: 0 } } };
  assert.deepEqual(recomendar(indice, texto, { aprendizaje: ignorada }), []);
});
