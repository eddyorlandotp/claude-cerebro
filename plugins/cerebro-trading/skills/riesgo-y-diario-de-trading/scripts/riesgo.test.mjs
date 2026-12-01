import test from 'node:test';
import assert from 'node:assert/strict';
import { tamanoPosicion, lotesForex, estadisticas } from './riesgo.mjs';

test('tamaño de posición: pierde exactamente el % elegido si pega el stop', () => {
  const r = tamanoPosicion({ cuenta: 20000, riesgo: 1, entrada: 100, stop: 98 });
  assert.equal(r.maxPerdida, 200);
  assert.equal(r.unidades, 100); // 200 / 2
  assert.equal(r.distanciaStopPct, 2);
});

test('comisiones reducen el tamaño; margen insuficiente recorta', () => {
  const con = tamanoPosicion({ cuenta: 20000, riesgo: 1, entrada: 100, stop: 98, comision: 0.1 });
  assert.ok(con.unidades < 100);
  const r = tamanoPosicion({ cuenta: 1000, riesgo: 2, entrada: 100, stop: 99.9 });
  assert.equal(r.recortada, true);
  assert.ok(r.margenNecesario <= 1000);
});

test('riesgo exagerado se rechaza', () => {
  assert.throws(() => tamanoPosicion({ cuenta: 1000, riesgo: 10, entrada: 10, stop: 9 }), /demasiado/);
  assert.throws(() => tamanoPosicion({ cuenta: 1000, riesgo: 1, entrada: 10, stop: 10 }), /iguales/);
});

test('forex: lotes por pips', () => {
  const r = lotesForex({ cuenta: 2000, riesgo: 1, stopPips: 20, valorPip: 10 });
  assert.equal(r.maxPerdida, 20);
  assert.equal(r.lotes, 0.1);
  assert.equal(r.microlotes, 10);
});

test('diario: acierto, expectativa en R, racha y caída', () => {
  const f = [
    { lado: 'compra', entrada: 100, stop: 99, salida: 102, cantidad: 1 },  // +2R
    { lado: 'compra', entrada: 100, stop: 99, salida: 99, cantidad: 1 },   // -1R
    { lado: 'venta', entrada: 100, stop: 101, salida: 101, cantidad: 1 },  // -1R
    { lado: 'venta', entrada: 100, stop: 101, salida: 98.5, cantidad: 1 }, // +1.5R
  ];
  const r = estadisticas(f);
  assert.equal(r.operaciones, 4);
  assert.equal(r.tasaAcierto, 0.5);
  assert.equal(r.rPromedio, 0.375);
  assert.equal(r.peorRacha, 2);
  assert.equal(r.caidaMaxima, -2);
  assert.equal(r.confiable, false);
});
