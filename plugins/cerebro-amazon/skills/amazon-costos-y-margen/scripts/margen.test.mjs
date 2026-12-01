// node --test plugins/cerebro-amazon
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular } from './margen.mjs';

const base = { precio: 116, costo: 10, tc: 1, flete: 0, arancel: 0, dta: 0, comision: 10, fba: 20, almacen: 0, ppc: 0, devoluciones: 0, 'tarifas-con-iva': 'no', 'comision-minima': 0 };

test('cuentas a mano: sin IVA, sin aranceles ni anuncios', () => {
  const r = calcular(base);
  assert.equal(r.ingresoSinIva, 100); // 116 / 1.16
  assert.equal(r.costoPuesto, 10);
  assert.equal(r.desgloseVender.comision, 11.6); // 10% del precio CON IVA
  assert.equal(r.utilidad, 58.4); // 100 - 10 - 11.6 - 20
  assert.equal(r.margen, 58.4);
});

test('IGI y DTA se calculan sobre valor en aduana (costo + flete), en pesos', () => {
  const r = calcular({ ...base, costo: 5, flete: 1, tc: 20, arancel: 35, dta: 0.8 });
  assert.equal(r.desglosePuesto.producto, 100);
  assert.equal(r.desglosePuesto.flete, 20);
  assert.equal(r.desglosePuesto.igi, 42); // 35% de 120
  assert.equal(r.desglosePuesto.dta, 0.96);
});

test('gastos por envío se reparten entre las unidades', () => {
  const r = calcular({ ...base, aduana: 3000, 'flete-local': 1000, unidades: 200 });
  assert.equal(r.desglosePuesto.aduanaPorUnidad, 15);
  assert.equal(r.desglosePuesto.fleteLocalPorUnidad, 5);
});

test('IVA no acreditable sube el costo', () => {
  const a = calcular({ ...base, arancel: 10 });
  const b = calcular({ ...base, arancel: 10, 'iva-no-acreditable': true });
  assert.ok(b.costoPuesto > a.costoPuesto);
  assert.ok(b.utilidad < a.utilidad);
});

test('el precio mínimo de verdad da el margen meta', () => {
  const e = { ...base, precio: 200, costo: 60, ppc: 12, 'margen-meta': 25 };
  const r = calcular(e);
  assert.ok(r.precioMinimo > 0);
  assert.ok(calcular({ ...e, precio: r.precioMinimo }).margen >= 25);
  assert.ok(calcular({ ...e, precio: r.precioMinimo - 2 }).margen < 25);
});

test('ACOS de equilibrio deja la utilidad en cero', () => {
  const r = calcular({ ...base, ppc: 0 });
  const enCero = calcular({ ...base, ppc: r.acosEquilibrio });
  assert.ok(Math.abs(enCero.utilidad) < 0.05, `quedó ${enCero.utilidad}`);
});

test('faltan datos obligatorios o vienen mal: error claro', () => {
  assert.throws(() => calcular({ ...base, precio: undefined }), /falta --precio/);
  assert.throws(() => calcular({ ...base, fba: 'abc' }), /--fba debe ser un número/);
  assert.throws(() => calcular({ ...base, comision: -5 }), /--comision/);
});

test('Amazon México: tarifas con IVA incluido y comisión mínima de 8', () => {
  const r = calcular({ ...base, 'tarifas-con-iva': 'si', 'comision-minima': 8, fba: 58 });
  assert.equal(r.desgloseVender.fba, 50); // 58 / 1.16
  assert.equal(r.desgloseVender.comision, 10); // 11.6 / 1.16
  const barato = calcular({ ...base, precio: 40, 'tarifas-con-iva': 'si', 'comision-minima': 8 });
  assert.equal(barato.desgloseVender.comision, 6.9); // mínimo 8 con IVA → 6.90 sin IVA
});
