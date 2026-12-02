import test from 'node:test';
import assert from 'node:assert/strict';
import {
  movimientoEsperado, normalAcumulada, probabilidadTocar, parsearInstrumento, putCall, maxPain,
  topStrikes, skewSimple, ivAtm, vencimientos, elegirVencimiento, vencimientoCercanoRelevante,
} from './opciones.mjs';

test('movimiento esperado: precio × IV × raíz(días/365)', () => {
  const r = movimientoEsperado({ precio: 60000, iv: 55, dias: 365 });
  assert.equal(r.usd, 33000);
  assert.equal(r.pct, 55);
  const d = movimientoEsperado({ precio: 60000, iv: 55, dias: 1 });
  assert.equal(d.usd, +(60000 * 0.55 / Math.sqrt(365)).toFixed(2)); // ≈ 1727.3
  assert.throws(() => movimientoEsperado({ precio: 60000, iv: 0, dias: 1 }), /iv/);
  assert.throws(() => movimientoEsperado({ precio: 60000, iv: 55 }), /falta --dias/);
});

test('normal acumulada: valores conocidos', () => {
  assert.ok(Math.abs(normalAcumulada(0) - 0.5) < 1e-7);
  assert.ok(Math.abs(normalAcumulada(1.96) - 0.975) < 1e-4);
  assert.ok(Math.abs(normalAcumulada(-1) - 0.158655) < 1e-5);
});

test('probabilidad de tocar el stop (reflexión, sin tendencia)', () => {
  const r = probabilidadTocar({ precio: 60000, stop: 61050, iv: 55, dias: 1 });
  assert.equal(r.distanciaUsd, 1050);
  assert.equal(r.enMovimientos, 0.61);
  assert.ok(r.probabilidad > 0.53 && r.probabilidad < 0.56, `fue ${r.probabilidad}`);
  // stop lejano: casi imposible en 1 día; simétrico arriba/abajo en distancia logarítmica
  assert.ok(probabilidadTocar({ precio: 60000, stop: 40000, iv: 55, dias: 1 }).probabilidad < 0.001);
  const arriba = probabilidadTocar({ precio: 100, stop: 110, iv: 50, dias: 7 });
  const abajo = probabilidadTocar({ precio: 100, stop: 100 / 1.1, iv: 50, dias: 7 });
  assert.equal(arriba.probabilidad, abajo.probabilidad);
  assert.throws(() => probabilidadTocar({ precio: 100, stop: 100, iv: 50, dias: 1 }), /igual/);
});

test('parsear nombres de instrumentos de Deribit', () => {
  assert.deepEqual(parsearInstrumento('BTC-27DEC26-60000-C'), { moneda: 'BTC', vencimiento: '27DEC26', strike: 60000, tipo: 'call' });
  assert.deepEqual(parsearInstrumento('ETH-3DEC26-3100-P'), { moneda: 'ETH', vencimiento: '3DEC26', strike: 3100, tipo: 'put' });
  assert.equal(parsearInstrumento('SOL_USDC-5DEC26-1d5-C').strike, 1.5);
  assert.equal(parsearInstrumento('BTC-PERPETUAL'), null);
});

// Cadena de juguete para un vencimiento: precio 100
const cadena = [
  { tipo: 'call', strike: 90, oi: 10, volumen: 1, iv: 50 },
  { tipo: 'call', strike: 100, oi: 30, volumen: 5, iv: 48 },
  { tipo: 'call', strike: 110, oi: 50, volumen: 4, iv: 46 },
  { tipo: 'put', strike: 90, oi: 40, volumen: 6, iv: 56 },
  { tipo: 'put', strike: 100, oi: 20, volumen: 2, iv: 49 },
  { tipo: 'put', strike: 110, oi: 5, volumen: 0, iv: 47 },
];

test('put/call por interés abierto y por volumen', () => {
  const r = putCall(cadena);
  assert.equal(r.oiCalls, 90);
  assert.equal(r.oiPuts, 65);
  assert.equal(r.porInteresAbierto, +(65 / 90).toFixed(3));
  assert.equal(r.porVolumen, +(8 / 10).toFixed(3));
  assert.equal(putCall([{ tipo: 'put', oi: 5, volumen: 1 }]).porInteresAbierto, null);
});

test('max pain: strike donde los compradores cobran menos', () => {
  // pago(90) = puts 100·20 + 110·5 = 200+100 = 300; pago(100) = call90·10·10 + put110·5·10 = 100+50 = 150
  // pago(110) = call90·20·10 + call100·10·30 + put? 0 = 200+300 = 500
  const r = maxPain(cadena);
  assert.equal(r.strike, 100);
  assert.equal(r.pagoTotal, 150);
  assert.equal(r.strikeMin, 90);
  assert.equal(r.strikeMax, 110);
  assert.equal(maxPain([]), null);
});

test('top strikes por interés abierto', () => {
  assert.deepEqual(topStrikes(cadena, 'call', 2), [{ strike: 110, oi: 50 }, { strike: 100, oi: 30 }]);
  assert.deepEqual(topStrikes(cadena, 'put', 1), [{ strike: 90, oi: 40 }]);
});

test('skew simple: puts 10% abajo contra calls 10% arriba', () => {
  const s = skewSimple(cadena, 100);
  assert.equal(s.ivPuts, 56);
  assert.equal(s.ivCalls, 46);
  assert.equal(s.diferencia, 10);
  assert.equal(s.nPuts, 1);
  const vacio = skewSimple(cadena, 1000);
  assert.equal(vacio.diferencia, null);
});

test('IV at the money', () => {
  assert.deepEqual(ivAtm(cadena, 101), { strike: 100, iv: 48.5 });
});

test('vencimientos: agrupar, elegir el grande cercano y el cercano relevante', () => {
  const dia = 86400000, ahora = 1_000 * dia;
  const ops = [
    { vencimiento: 'A', expiracion: ahora + 1 * dia, tipo: 'call', oi: 1 },
    { vencimiento: 'B', expiracion: ahora + 3 * dia, tipo: 'put', oi: 40 },
    { vencimiento: 'C', expiracion: ahora + 25 * dia, tipo: 'call', oi: 100 },
    { vencimiento: 'C', expiracion: ahora + 25 * dia, tipo: 'put', oi: 50 },
    { vencimiento: 'D', expiracion: ahora + 120 * dia, tipo: 'call', oi: 500 },
  ];
  const lista = vencimientos(ops);
  assert.deepEqual(lista.map((v) => v.vencimiento), ['A', 'B', 'C', 'D']);
  assert.equal(lista[2].oiTotal, 150);
  assert.equal(elegirVencimiento(lista, ahora).vencimiento, 'C'); // D tiene más, pero está fuera de 40 días
  assert.equal(elegirVencimiento(lista, ahora, 200).vencimiento, 'D');
  assert.equal(vencimientoCercanoRelevante(lista, ahora).vencimiento, 'B'); // A es < 5% del total
});
