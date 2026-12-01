import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leerProductos, clasificar, partirLinea } from './abc.mjs';

test('clasifica por participación acumulada', () => {
  const p = leerProductos('producto,ventas\nA1,500\nB1,300\nC1,100\nD1,60\nE1,40\n');
  const r = clasificar(p);
  assert.equal(r.total, 1000);
  // acumulados: 50, 80, 90, 96, 100
  assert.deepEqual(r.filas.map((f) => f.clase), ['A', 'A', 'B', 'C', 'C']);
  assert.equal(r.resumen.A.productos, 2);
});

test('acepta unidades x precio y ordena de mayor a menor', () => {
  const r = clasificar(leerProductos('producto,unidades,precio\nx,10,5\ny,100,20\n'));
  assert.equal(r.filas[0].producto, 'y');
  assert.equal(r.filas[0].ventas, 2000);
  assert.equal(r.filas[1].ventas, 50);
});

test('el primer producto siempre es A aunque pese más de 80%', () => {
  const r = clasificar(leerProductos('producto,ventas\ngrande,900\nchico,100\n'));
  assert.equal(r.filas[0].clase, 'A');
  assert.equal(r.filas[1].clase, 'C'); // acumulado 100% > 95%
});

test('cortes personalizados y comillas en nombres', () => {
  assert.deepEqual(partirLinea('"Taza, azul",10'), ['Taza, azul', '10']);
  const r = clasificar(leerProductos('producto,ventas\na,60\nb,30\nc,10\n'), { a: 60, b: 90 });
  assert.deepEqual(r.filas.map((f) => f.clase), ['A', 'B', 'C']);
});

test('la plantilla se lee y errores claros', () => {
  const p = leerProductos(fs.readFileSync(new URL('../plantillas/productos.csv', import.meta.url), 'utf8'));
  assert.ok(p.length >= 8);
  assert.throws(() => leerProductos('x,y\n1,2\n'), /falta la columna "producto"/);
  assert.throws(() => leerProductos('producto,ventas\na,abc\n'), /número inválido/);
  assert.throws(() => clasificar([{ producto: 'a', ventas: 1 }], { a: 90, b: 80 }), /cortes/);
});
