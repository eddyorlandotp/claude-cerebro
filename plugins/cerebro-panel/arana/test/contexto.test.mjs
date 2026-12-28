import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arana-contexto-'));
process.env.XDG_STATE_HOME = path.join(dir, 'estado');
const { tamanoDeContexto, escalonPendiente, avisoDeContexto, medirChat, formatearMedicion, ESCALONES } = await import('../lib/contexto.mjs');

const linea = (o) => JSON.stringify(o);
const asistente = (id, uso, contenido = [{ type: 'text', text: 'hola' }], extra = {}) =>
  linea({ type: 'assistant', message: { id, model: 'x', usage: uso, content: contenido }, ...extra });
const uso = (leida, escrita = 0, salida = 10) => ({ input_tokens: 5, cache_read_input_tokens: leida, cache_creation_input_tokens: escrita, output_tokens: salida });

function transcript(nombre, lineas) {
  const f = path.join(dir, nombre);
  fs.writeFileSync(f, lineas.join('\n') + '\n');
  return f;
}

test('tamaño de contexto: la última llamada del chat principal (no la de un subagente)', () => {
  const f = transcript('a.jsonl', [
    asistente('m1', uso(90_000, 2_000)),
    asistente('m2', uso(300_000, 4_000)),
    asistente('s1', uso(20_000), undefined, { isSidechain: true }),
    linea({ type: 'user', message: { content: 'ya' } }),
  ]);
  assert.equal(tamanoDeContexto(f), 304_005);
  assert.equal(tamanoDeContexto(path.join(dir, 'no-existe.jsonl')), 0);
});

test('escalones: avisa una vez por escalón y vuelve a empezar tras compactar', () => {
  assert.deepEqual(escalonPendiente(100_000, 0), { avisar: 0, guardar: 0 });
  assert.deepEqual(escalonPendiente(240_000, 0), { avisar: 0, guardar: 0 });
  assert.deepEqual(escalonPendiente(260_000, 0), { avisar: ESCALONES[0], guardar: ESCALONES[0] });
  assert.deepEqual(escalonPendiente(300_000, ESCALONES[0]), { avisar: 0, guardar: ESCALONES[0] });
  assert.deepEqual(escalonPendiente(410_000, ESCALONES[0]), { avisar: ESCALONES[1], guardar: ESCALONES[1] });
  assert.deepEqual(escalonPendiente(120_000, ESCALONES[1]), { avisar: 0, guardar: 0 }); // se compactó
});

test('aviso del hook: sale al cruzar el escalón, no se repite, y se puede apagar', () => {
  const chico = transcript('b.jsonl', [asistente('m1', uso(95_000))]);
  assert.equal(avisoDeContexto({ sesion: 's-b', transcript: chico }), '');
  const grande = transcript('c.jsonl', [asistente('m1', uso(95_000)), asistente('m2', uso(412_000))]);
  const t = avisoDeContexto({ sesion: 's-c', transcript: grande });
  assert.match(t, /~412k tokens/);
  assert.match(t, /chat nuevo/);
  assert.equal(avisoDeContexto({ sesion: 's-c', transcript: grande }), ''); // ya se dijo
  assert.equal(avisoDeContexto({ sesion: null, transcript: grande }), '');
  assert.equal(avisoDeContexto({ sesion: 's-d', transcript: undefined }), '');
});

test('medir chat: no cuenta dos veces el mismo mensaje y reparte el costo', async () => {
  const f = transcript('d.jsonl', [
    asistente('m1', uso(100_000, 10_000, 1_000), [{ type: 'tool_use', id: 't1', name: 'Bash', input: {} }]),
    asistente('m1', uso(100_000, 10_000, 1_000), [{ type: 'text', text: 'segundo bloque del mismo mensaje' }]),
    linea({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: 'x'.repeat(5000) }, { type: 'image', source: { data: 'abc' } }] }] } }),
    asistente('m2', uso(400_000, 5_000, 2_000)),
    asistente('m3', uso(110_000, 0, 500)), // tras compactar
  ]);
  const m = await medirChat(f);
  assert.equal(m.llamadas, 3);
  assert.equal(m.salida, 3_500);
  assert.equal(m.cacheLeida, 610_000);
  assert.equal(m.inicio, 110_005);
  assert.equal(m.maximo, 405_005);
  assert.equal(m.final, 110_005);
  assert.equal(m.compactaciones, 1);
  assert.equal(m.imagenes, 1);
  assert.equal(m.resultados[0].nombre, 'Bash');
  assert.equal(m.resultados[0].caracteres, 5000);
  assert.equal(m.reparto.salida + m.reparto.entrada + m.reparto.cacheEscrita + m.reparto.cacheLeida >= 99, true);
  assert.match(formatearMedicion(m), /Llamadas al modelo: 3/);
});

test('tras compactar no repite el aviso en las siguientes 6 horas, y no recomienda compactar', () => {
  const grande = transcript('e1.jsonl', [asistente('m1', uso(260_000))]);
  const chico = transcript('e2.jsonl', [asistente('m1', uso(180_000))]);
  const t = avisoDeContexto({ sesion: 's-e', transcript: grande });
  assert.match(t, /260k/);
  assert.match(t, /ni sugieras compactar/);
  assert.equal(avisoDeContexto({ sesion: 's-e', transcript: chico }), ''); // se compactó: vuelve a empezar
  assert.equal(avisoDeContexto({ sesion: 's-e', transcript: grande }), ''); // pero descansa
});

test('halla el uso aunque el final del chat sean capturas pesadas', () => {
  const f = transcript('f.jsonl', [asistente('m1', uso(270_000)), linea({ type: 'user', message: { content: [{ type: 'tool_result', content: [{ type: 'image', source: { data: 'x'.repeat(2_000_000) } }] }] } })]);
  assert.equal(tamanoDeContexto(f), 270_005);
});
