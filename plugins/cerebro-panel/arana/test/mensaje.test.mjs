// Clase: lo que mete la app en el mensaje no es lo que pidió la persona (visto en uso real, dic 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { temporal } from '../ayudas-de-prueba.mjs';

process.env.XDG_STATE_HOME = path.join(temporal(), 'estado');
const { textoHumano } = await import('../lib/mensaje.mjs');
const { avanzarTema } = await import('../lib/ganchos.mjs');
const { buscarRecetas } = await import('../lib/recetas.mjs');

test('quita los avisos de la app y deja lo que escribió la persona', () => {
  assert.equal(textoHumano('<system-reminder>\nTu carpeta es un documento de Excel\n</system-reminder>\n\nhola'), 'hola');
  assert.equal(textoHumano('Sí, súbelo\n<system-reminder id="a1">otra sesión</system-reminder id="a1">'), 'Sí, súbelo');
  assert.equal(textoHumano('<task-notification><task-id>x</task-id></task-notification>'), '');
  assert.equal(textoHumano('Tool loaded.\n<system-reminder>x</system-reminder>'), '');
  assert.equal(textoHumano('This session is being continued from a previous conversation that ran out of context.'), '');
  assert.equal(textoHumano('<agent-message from="z">\n[Subagent hand-back] informe de licencias</agent-message>'), '');
  assert.equal(textoHumano(undefined), '');
  assert.equal(textoHumano({ raro: 1 }), '');
});

test('conserva lo pegado y lo que manda otra sesión, sin el sobre', () => {
  assert.equal(textoHumano('<pasted_content id="8">error de wrangler</pasted_content id="8">'), 'error de wrangler');
  assert.match(textoHumano('Another Claude session sent a message:\n<cross-session-message from="x">haz el calendario</cross-session-message>'), /^haz el calendario/);
});

test('"Claude," al inicio es a quién se le habla; "Claude API" sí es tema', () => {
  assert.equal(textoHumano('Oye Claude, revisa la tienda'), 'revisa la tienda');
  assert.equal(textoHumano('Claude API: cuánto cuesta'), 'Claude API: cuánto cuesta');
  assert.equal(textoHumano('usa <div> y a < b'), 'usa <div> y a < b');
});

test('el tema caduca: una mención vieja sale tras 6 mensajes con contenido; los "sí" no la empujan', () => {
  let r = avanzarTema([], ['amazon', 'venta', 'linea']);
  for (let i = 0; i < 20; i++) r = avanzarTema(r.turnos, ['sub']);
  assert.ok(r.historia.has('amazon'));
  for (let i = 0; i < 6; i++) r = avanzarTema(r.turnos, [`a${i}`, `b${i}`, `c${i}`]);
  assert.ok(!r.historia.has('amazon'));
  assert.equal(r.turnos.length, 6);
  assert.ok(avanzarTema('dañado', ['x', 'y', 'z']).historia.has('x'));
});

test('receta: en un mensaje largo dos palabras sueltas no bastan, en uno corto sí', () => {
  const recetas = [{ id: 'r', cuando: 'claude terminal logueado sesion', hacer: 'x' }];
  assert.equal(buscarRecetas('claude en la terminal', { recetas }).length, 1);
  const relleno = Array.from({ length: 60 }, (_, i) => `palabra${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}q`).join(' ');
  assert.equal(buscarRecetas(`claude terminal ${relleno}`, { recetas }).length, 0);
  assert.equal(buscarRecetas(`claude terminal logueado sesion ${relleno}`, { recetas }).length, 1);
});
