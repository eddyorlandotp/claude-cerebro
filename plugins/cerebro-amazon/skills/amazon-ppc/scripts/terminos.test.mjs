import test from 'node:test';
import assert from 'node:assert/strict';
import { leerCsv, numero, analizar } from './terminos.mjs';
import { calcularReorden } from '../../amazon-fba-inventario/scripts/reorden.mjs';

test('números en formatos de Amazon y de México', () => {
  assert.equal(numero('$1,234.50'), 1234.5);
  assert.equal(numero('1.234,50'), 1234.5);
  assert.equal(numero('12,5'), 12.5);
  assert.equal(numero('25%'), 25);
  assert.equal(numero(''), 0);
});

test('CSV con comillas, BOM y punto y coma', () => {
  const f = leerCsv('﻿"a";"b, c"\r\n1;"x ""y"""\r\n');
  assert.deepEqual(f, [['a', 'b, c'], ['1', 'x "y"']]);
});

test('separa negativos, caros y ganadores (cabeceras en inglés, suma campañas)', () => {
  const csv = [
    'Campaign Name,Customer Search Term,Clicks,Spend,7 Day Total Sales ,7 Day Total Orders (#)',
    'A,termo acero,30,"$150.00",$0.00,0',
    'B,termo acero,10,$50.00,$0.00,0',
    'A,termo 1 litro,40,$120.00,"$1,000.00",4',
    'A,termo barato,20,$90.00,$100.00,1',
    'A,poco dato,3,$9.00,$0.00,0',
  ].join('\n');
  const r = analizar(leerCsv(csv), { acosMeta: 25, clicsMin: 12 });
  assert.equal(r.terminos, 4);
  assert.deepEqual(r.negativos.map((x) => x.termino), ['termo acero']);
  assert.equal(r.negativos[0].gasto, 200);
  assert.deepEqual(r.ganadores.map((x) => x.termino), ['termo 1 litro']);
  assert.deepEqual(r.caros.map((x) => x.termino), ['termo barato']);
});

test('cabeceras en español y error claro si faltan columnas', () => {
  const r = analizar(leerCsv('Término de búsqueda,Clics,Gasto,Ventas,Pedidos\nfoo,20,100,0,0\n'));
  assert.equal(r.negativos.length, 1);
  assert.throws(() => analizar(leerCsv('x,y\n1,2\n')), /no encontré las columnas/);
});

test('reorden: pide cuando el stock no alcanza el tiempo de reposición', () => {
  const r = calcularReorden({ 'ventas-dia': 10, stock: 500, produccion: 20, transito: 30, recepcion: 10, seguridad: 10, cobertura: 60 });
  assert.equal(r.espera, 60);
  assert.equal(r.puntoReorden, 700);
  assert.equal(r.pedirAhora, true);
  assert.equal(r.cantidadSugerida, 800); // 10 × (60+10+60) − 500
  const holgado = calcularReorden({ 'ventas-dia': 2, stock: 500, produccion: 20, transito: 30 });
  assert.equal(holgado.pedirAhora, false);
  assert.ok(holgado.diasParaPedir > 0);
});
