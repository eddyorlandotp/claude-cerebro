import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { credito, pagoFijo, tirMensual } from './credito.mjs';

const cerca = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} no es ~${b}`);

test('pago fijo método francés: 100,000 al 12% anual a 12 meses = 8,884.88', () => {
  cerca(pagoFijo(100000, 12, 12), 8884.88);
  cerca(pagoFijo(120000, 0, 12), 10000);
});

test('tabla cuadra: el capital suma el monto y el saldo termina en 0', () => {
  const r = credito({ monto: 100000, tasa: 12, meses: 12, iva: 0 });
  assert.equal(r.filas.length, 12);
  cerca(r.filas.reduce((s, f) => s + f.capital, 0), 100000);
  cerca(r.filas.at(-1).saldo, 0);
  cerca(r.filas[0].interes, 1000);
  cerca(r.totalIntereses, 8884.88 * 12 - 100000, 0.05);
});

test('sin comisiones ni IVA, el costo anual efectivo es la tasa efectiva (1+r)^12-1', () => {
  const r = credito({ monto: 100000, tasa: 12, meses: 12, iva: 0 });
  cerca(r.costoAnualEfectivoSinIvaPct, (Math.pow(1.01, 12) - 1) * 100, 0.001);
  cerca(r.costoAnualEfectivoConIvaPct, r.costoAnualEfectivoSinIvaPct, 0.001);
});

test('comisión de apertura e IVA suben el costo por encima de la tasa', () => {
  const base = credito({ monto: 200000, tasa: 24, meses: 24, iva: 0 });
  const conApertura = credito({ monto: 200000, tasa: 24, meses: 24, apertura: 3, iva: 0 });
  const conIva = credito({ monto: 200000, tasa: 24, meses: 24, apertura: 3, iva: 16 });
  assert.ok(conApertura.costoAnualEfectivoSinIvaPct > base.costoAnualEfectivoSinIvaPct + 1);
  assert.ok(conIva.costoAnualEfectivoConIvaPct > conApertura.costoAnualEfectivoConIvaPct);
  cerca(conIva.recibidoNeto, 200000 - 6000 * 1.16);
  cerca(conIva.totalIvaIntereses, conIva.totalIntereses * 0.16);
});

test('tasa cero sin comisiones cuesta 0%', () => {
  const r = credito({ monto: 12000, tasa: 0, meses: 12, iva: 16 });
  cerca(r.costoAnualEfectivoConIvaPct, 0, 1e-6);
  assert.equal(tirMensual(100, [50, 50]), 0);
});

test('errores claros', () => {
  assert.throws(() => credito({ tasa: 10, meses: 12 }), /--monto/);
  assert.throws(() => credito({ monto: 1000, tasa: 10, meses: 0 }), /--meses/);
  assert.throws(() => credito({ monto: 1000, tasa: -1, meses: 12 }), /--tasa/);
  assert.throws(() => credito({ monto: 1000, tasa: 10, meses: 12, apertura: 100 }), /apertura/);
});

test('el JSON de referencia trae fecha, fuentes y sin_verificar', () => {
  const d = JSON.parse(fs.readFileSync(new URL('../datos/bancos-mx.json', import.meta.url), 'utf8'));
  assert.equal(d.verificado, '2026-12-01');
  assert.match(d.cat.fuente, /banxico/);
  for (const p of Object.values(d.terminales_y_pasarelas_2026_12).filter((x) => typeof x === 'object')) assert.match(p.fuente, /^https:\/\//);
  assert.ok(d.sin_verificar.length > 0);
});
