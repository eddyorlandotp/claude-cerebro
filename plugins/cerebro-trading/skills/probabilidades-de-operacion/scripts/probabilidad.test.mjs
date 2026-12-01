// Pruebas sin red: velas sintéticas de caminata aleatoria (sin tendencia).
import test from 'node:test';
import assert from 'node:assert/strict';
import { azar, armarPool, simular, repasoHistorico, veredicto, velasCsv, velasLocal, quitarTendencia, tendencia } from './probabilidad.mjs';

const MS = 300e3;
function caminata(n = 8000, semilla = 7) {
  const r = azar(semilla);
  const v = [];
  let p = 100;
  const t0 = Date.UTC(2026, 9, 1);
  for (let i = 0; i < n; i++) {
    const o = p;
    const c = o * (1 + (r() - 0.5) * 0.004);
    v.push({ t: t0 + i * MS, o, h: Math.max(o, c) * (1 + r() * 0.001), l: Math.min(o, c) * (1 - r() * 0.001), c });
    p = c;
  }
  return v;
}

const velas = caminata();
const pool = armarPool(velas, MS);
const ultima = velas[velas.length - 1];
const plan = (extra = {}) => ({ pool, ms: MS, velas, desde: ultima.t, entrada: ultima.c, barras: 96, ...extra });

test('sin tendencia y R = 1: casi un volado', () => {
  const e = ultima.c;
  const mc = simular(plan({ stop: e * 0.99, meta: e * 1.01, simulaciones: 6000 }));
  const parte = mc.pMeta / (mc.pMeta + mc.pStop);
  assert.ok(Math.abs(parte - 0.5) < 0.06, `meta primero ${parte}`);
  assert.match(veredicto(mc).texto, /Casi un volado|equilibrio/);
});

test('misma semilla, mismo resultado; otra semilla, otro', () => {
  const e = ultima.c;
  const a = simular(plan({ stop: e * 0.99, meta: e * 1.02, simulaciones: 2000, semilla: 19 }));
  const b = simular(plan({ stop: e * 0.99, meta: e * 1.02, simulaciones: 2000, semilla: 19 }));
  const c = simular(plan({ stop: e * 0.99, meta: e * 1.02, simulaciones: 2000, semilla: 5 }));
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('meta lejana: el stop gana y el veredicto lo dice', () => {
  const e = ultima.c;
  const mc = simular(plan({ stop: e * 0.995, meta: e * 1.05, simulaciones: 3000 }));
  assert.ok(mc.pStop > mc.pMeta);
  assert.match(veredicto(mc).texto, /stop/);
});

test('venta (corto): stop arriba y meta abajo', () => {
  const e = ultima.c;
  const mc = simular(plan({ lado: 'venta', stop: e * 1.01, meta: e * 0.99, simulaciones: 3000 }));
  assert.ok(mc.pMeta > 0 && mc.pStop > 0);
  assert.throws(() => simular(plan({ lado: 'venta', stop: e * 0.99, meta: e * 0.98 })), /stop va arriba/);
  assert.throws(() => simular(plan({ stop: e * 1.01, meta: e * 1.02 })), /stop va abajo/);
});

test('repaso histórico usa la misma hora del día y cuenta resultados', () => {
  const e = ultima.c;
  const h = repasoHistorico(plan({ stop: e * 0.99, meta: e * 1.01 }));
  assert.ok(h.intentos >= 20, `intentos ${h.intentos}`);
  assert.equal(h.meta + h.stop + h.ninguno, h.intentos);
});

test('los huecos (cierres de mercado) no entran al pool', () => {
  const v = [
    { t: 0, o: 1, h: 1, l: 1, c: 1 }, { t: MS, o: 1, h: 1.1, l: 0.9, c: 1.05 },
    { t: 10 * MS, o: 2, h: 2, l: 2, c: 2 }, // hueco: no se compara contra 1.05
  ];
  const p = armarPool(v, MS);
  const total = [...p.values()].reduce((s, l) => s + l.length, 0);
  assert.equal(total, 1);
});

test('--fuente local: baja a la base solo lo que falta y lee de ahí', async () => {
  const { abrirDb } = await import('../../datos-de-mercado/scripts/mercado.mjs');
  const db = await abrirDb(':memory:');
  const llamadas = [];
  const fetch = async (url) => {
    llamadas.push(url);
    const u = new URL(url);
    const s = +u.searchParams.get('startTime'), e = +u.searchParams.get('endTime'), lim = +u.searchParams.get('limit');
    const out = [];
    for (let t = Math.ceil(s / MS) * MS; t <= e && out.length < lim; t += MS) out.push([t, '100', '101', '99', '100.5', '5']);
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => out };
  };
  const ahora = Date.UTC(2026, 10, 30, 12);
  const v = await velasLocal('BTCUSDT', '5m', { db, fetch, esperar: async () => {}, ahora, dias: 10 });
  assert.equal(v.length, 10 * 288);
  assert.deepEqual(Object.keys(v[0]), ['t', 'o', 'h', 'l', 'c']);
  const antes = llamadas.length;
  const otra = await velasLocal('BTCUSDT', '5m', { db, fetch, esperar: async () => {}, ahora, dias: 10 });
  assert.equal(otra.length, v.length);
  assert.equal(llamadas.length, antes); // segunda vez: nada que bajar
  db.close();
});

test('tendencia: con deriva alcista favorece compras; sin tendencia queda simétrico', () => {
  const r = azar(11);
  const v = [];
  let p = 100;
  for (let i = 0; i < 8000; i++) {
    const o = p, c = o * (1 + (r() - 0.5) * 0.004 + 0.0004); // deriva de +0.04% por vela
    v.push({ t: Date.UTC(2026, 9, 1) + i * MS, o, h: Math.max(o, c) * (1 + r() * 0.001), l: Math.min(o, c) * (1 - r() * 0.001), c });
    p = c;
  }
  const pl = armarPool(v, MS);
  const e = 100;
  const base = { pool: pl, ms: MS, desde: v[v.length - 1].t, entrada: e, barras: 96, simulaciones: 4000 };
  const parte = (m) => m.pMeta / (m.pMeta + m.pStop);
  const compra = simular({ ...base, stop: e * 0.99, meta: e * 1.01 });
  const venta = simular({ ...base, lado: 'venta', stop: e * 1.01, meta: e * 0.99 });
  assert.ok(parte(compra) > 0.7 && parte(venta) < 0.3, `con tendencia: compra ${parte(compra)} venta ${parte(venta)}`);
  const compra0 = simular({ ...base, stop: e * 0.99, meta: e * 1.01, sinTendencia: true });
  const venta0 = simular({ ...base, lado: 'venta', stop: e * 1.01, meta: e * 0.99, sinTendencia: true });
  assert.ok(Math.abs(parte(compra0) - 0.5) < 0.07 && Math.abs(parte(venta0) - 0.5) < 0.07, `sin tendencia: compra ${parte(compra0)} venta ${parte(venta0)}`);
  assert.ok(tendencia(pl) > 0.0003);
  assert.ok(Math.abs(tendencia(quitarTendencia(pl))) < 1e-12);
});

test('lee velas de CSV con fecha ISO o milisegundos', () => {
  const v = velasCsv('t,o,h,l,c\n2026-10-01T00:00:00Z,1,2,0.5,1.5\n1759276800000,1.5,2,1,1.8\n');
  assert.equal(v.length, 2);
  assert.equal(v[0].c, 1.5);
});
