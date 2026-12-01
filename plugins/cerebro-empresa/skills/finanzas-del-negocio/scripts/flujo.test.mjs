import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leerMovimientos, proyectar } from './flujo.mjs';

test('la plantilla se lee y avisa la semana en que se rompe el mínimo', () => {
  const m = leerMovimientos(fs.readFileSync(new URL('../plantillas/flujo.csv', import.meta.url), 'utf8'));
  const r = proyectar(m, { minimo: 20000 });
  assert.equal(r.saldoInicial, 85000);
  assert.equal(r.filas.length, 13);
  assert.equal(r.filas[0].saldo, 93500); // +18000 -6000 -3500
  assert.ok(r.primeraBajo >= 1 && r.primeraBajo <= 13);
});

test('repetidos cada N semanas y pagos únicos', () => {
  const m = leerMovimientos('tipo,concepto,monto,semana,cada\nsaldo,b,100,,\ningreso,x,10,2,3\negreso,y,50,4,\n');
  const r = proyectar(m, { semanas: 8 });
  assert.deepEqual(r.filas.map((f) => f.entra), [0, 10, 0, 0, 10, 0, 0, 10]);
  assert.equal(r.filas[3].sale, 50);
  assert.equal(r.filas[7].saldo, 100 + 30 - 50);
});

test('errores claros', () => {
  assert.throws(() => leerMovimientos('a,b\n'), /falta la columna/);
  assert.throws(() => leerMovimientos('tipo,concepto,monto\ngasto,x,1\n'), /tipo debe ser/);
  assert.throws(() => leerMovimientos('tipo,concepto,monto\negreso,x,abc\n'), /monto inválido/);
});
