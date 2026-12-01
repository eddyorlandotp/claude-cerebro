// Pruebas sin red: fetch inyectado que imita a Binance/Yahoo/GeckoTerminal y velas sintéticas con respuesta conocida.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  abrirDb, bajar, actualizar, leerVelas, leerFunding, estado, planDescarga, rangosFaltantes, unirRangos, detectarHuecos,
  pedirJson, resumir, textoResumen, backtest, veredictoBacktest, correlacion, caidaMaxima, percentil, MS,
} from './mercado.mjs';

const H = 3600e3, DIA = 86400e3;
const T0 = Date.UTC(2026, 0, 1);
const sinEspera = async () => {};

const respuesta = (cuerpo, status = 200, headers = {}) => ({
  ok: status >= 200 && status < 300, status,
  headers: { get: (k) => headers[k.toLowerCase()] ?? null },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
});

/** Binance falso: velas de 1h desde T0 con precio 100 + i; respeta startTime, endTime y limit. */
function binanceFalso({ hasta = T0 + 5000 * H, huecos = new Set() } = {}) {
  const llamadas = [];
  const f = async (url) => {
    llamadas.push(url);
    const u = new URL(url);
    if (u.pathname.endsWith('/fundingRate')) {
      const s = +u.searchParams.get('startTime'), e = +u.searchParams.get('endTime'), lim = +u.searchParams.get('limit');
      const out = [];
      for (let t = Math.ceil(s / (8 * H)) * 8 * H; t <= e && out.length < lim; t += 8 * H) out.push({ symbol: 'BTCUSDT', fundingTime: t, fundingRate: '0.0001' });
      return respuesta(out);
    }
    const s = +u.searchParams.get('startTime'), e = +u.searchParams.get('endTime'), lim = +u.searchParams.get('limit');
    const out = [];
    for (let t = Math.max(T0, Math.ceil((s - T0) / H) * H + T0); t <= e && t < hasta && out.length < lim; t += H) {
      if (huecos.has(t)) continue;
      const p = 100 + (t - T0) / H;
      out.push([t, String(p), String(p + 1), String(p - 1), String(p + 0.5), '10', t + H - 1, '0', 1, '0', '0', '0']);
    }
    return respuesta(out);
  };
  return { f, llamadas };
}

test('rangos: solo lo que falta, uniendo lo cubierto', () => {
  assert.deepEqual(unirRangos([[5, 8], [0, 3], [3, 4], [7, 10]]), [[0, 4], [5, 10]]);
  assert.deepEqual(rangosFaltantes([0, 20], []), [[0, 20]]);
  assert.deepEqual(rangosFaltantes([0, 20], [[0, 20]]), []);
  assert.deepEqual(rangosFaltantes([0, 20], [[5, 10]]), [[0, 5], [10, 20]]);
  assert.deepEqual(rangosFaltantes([0, 20], [[-5, 3], [8, 9], [15, 30]]), [[3, 8], [9, 15]]);
});

test('bajar pagina de 1000 en 1000 y la segunda vez no pide nada (incremental)', async () => {
  const db = await abrirDb(':memory:');
  const { f, llamadas } = binanceFalso();
  const ahora = T0 + 2500 * H + 10;
  const r = await bajar(db, { simbolo: 'BTCUSDT', intervalo: '1h', desde: T0, fetch: f, esperar: sinEspera, ahora });
  assert.equal(r.fuente, 'binance');
  assert.equal(r.nuevas, 2500); // la vela que abrió en ahora todavía no cierra: no se guarda
  assert.equal(llamadas.length, 3); // 1000 + 1000 + 500
  const v = leerVelas(db, { simbolo: 'BTCUSDT', intervalo: '1h' });
  assert.equal(v.length, 2500);
  assert.equal(v[0].t, T0);
  assert.equal(v[2499].c, 100 + 2499 + 0.5);
  const r2 = await bajar(db, { simbolo: 'BTCUSDT', intervalo: '1h', desde: T0, fetch: f, esperar: sinEspera, ahora });
  assert.equal(r2.nuevas, 0);
  assert.equal(llamadas.length, 3);
  // 10 horas después: solo pide el pedazo nuevo
  const plan = planDescarga(db, { simbolo: 'BTCUSDT', intervalo: '1h', ahora: ahora + 10 * H });
  assert.deepEqual(plan.faltan, [[T0 + 2500 * H, T0 + 2510 * H]]);
  const r3 = await actualizar(db, { fetch: f, esperar: sinEspera, ahora: ahora + 10 * H });
  assert.equal(r3[0].nuevas, 10);
  assert.equal(llamadas.length, 4);
  db.close();
});

test('pedir antes del rango cubierto baja solo el pedazo anterior', async () => {
  const db = await abrirDb(':memory:');
  const { f, llamadas } = binanceFalso();
  const ahora = T0 + 300 * H;
  await bajar(db, { simbolo: 'ETHUSDT', intervalo: '1h', desde: T0 + 100 * H, fetch: f, esperar: sinEspera, ahora });
  const plan = planDescarga(db, { simbolo: 'ETHUSDT', intervalo: '1h', desde: T0, ahora });
  assert.deepEqual(plan.faltan, [[T0, T0 + 100 * H]]);
  await bajar(db, { simbolo: 'ETHUSDT', intervalo: '1h', desde: T0, fetch: f, esperar: sinEspera, ahora });
  assert.equal(leerVelas(db, { simbolo: 'ETHUSDT', intervalo: '1h' }).length, 300);
  assert.equal(llamadas.length, 2);
  db.close();
});

test('429 con Retry-After: espera lo pedido y reintenta; 418 se detiene', async () => {
  const esperas = [];
  let n = 0;
  const f = async () => (++n <= 2 ? respuesta({}, 429, { 'retry-after': '3' }) : respuesta([1, 2]));
  const j = await pedirJson('https://api.binance.com/x', { fetch: f, esperar: async (ms) => esperas.push(ms) });
  assert.deepEqual(j, [1, 2]);
  assert.deepEqual(esperas, [3000, 3000]);
  // sin Retry-After: backoff exponencial
  const esperas2 = [];
  let m = 0;
  const g = async () => (++m <= 3 ? respuesta({}, 429) : respuesta({ ok: 1 }));
  await pedirJson('https://api.binance.com/x', { fetch: g, esperar: async (ms) => esperas2.push(ms) });
  assert.deepEqual(esperas2, [2000, 4000, 8000]);
  // siempre 429: se rinde con mensaje claro
  await assert.rejects(pedirJson('https://api.binance.com/x', { fetch: async () => respuesta({}, 429), esperar: sinEspera, intentos: 3 }), /Detente/);
  // 418: sin reintentos
  let k = 0;
  await assert.rejects(pedirJson('https://api.binance.com/x', { fetch: async () => { k++; return respuesta({}, 418, { 'retry-after': '120' }); }, esperar: sinEspera }), (e) => e.detener && /418/.test(e.message));
  assert.equal(k, 1);
});

test('error a media descarga: guarda lo bajado y la siguiente vez sigue donde se quedó', async () => {
  const db = await abrirDb(':memory:');
  const { f } = binanceFalso();
  let n = 0;
  const falla = async (url) => (++n >= 2 ? respuesta({}, 500) : f(url)); // la segunda página nunca responde
  const ahora = T0 + 2000 * H;
  await assert.rejects(bajar(db, { simbolo: 'BTCUSDT', intervalo: '1h', desde: T0, fetch: falla, esperar: sinEspera, ahora }), /se guardaron 1000/);
  assert.equal(leerVelas(db, { simbolo: 'BTCUSDT', intervalo: '1h' }).length, 1000);
  const plan = planDescarga(db, { simbolo: 'BTCUSDT', intervalo: '1h', desde: T0, ahora });
  assert.deepEqual(plan.faltan, [[T0 + 1000 * H, T0 + 2000 * H]]);
  db.close();
});

test('funding de futuros se guarda aparte e incremental', async () => {
  const db = await abrirDb(':memory:');
  const { f } = binanceFalso();
  const ahora = T0 + 30 * DIA;
  const r = await bajar(db, { simbolo: 'BTCUSDT', intervalo: '1h', fuente: 'binance-futuros', funding: true, desde: T0, fetch: f, esperar: sinEspera, ahora });
  assert.equal(r.funding.nuevas, 90); // 3 por día × 30 días
  assert.ok(r.paginas >= 1);
  assert.equal(leerFunding(db, 'BTCUSDT').length, 90);
  const e = estado(db, ':memory:');
  assert.ok(e.series.some((s) => s.intervalo === 'funding' && s.filas === 90));
  db.close();
});

test('Yahoo: recorta al límite de historia y avisa; GeckoTerminal pagina hacia atrás', async () => {
  const db = await abrirDb(':memory:');
  const avisos = [];
  const ahora = T0 + 1000 * DIA;
  const yahoo = async (url) => {
    const u = new URL(url);
    const p1 = +u.searchParams.get('period1') * 1000, p2 = +u.searchParams.get('period2') * 1000;
    const ts = [];
    for (let t = Math.ceil(p1 / H) * H; t < p2; t += H) ts.push(t / 1000);
    return respuesta({ chart: { result: [{ timestamp: ts, indicators: { quote: [{ open: ts.map(() => 1), high: ts.map(() => 1.1), low: ts.map(() => 0.9), close: ts.map(() => 1), volume: ts.map(() => null) }] } }] } });
  };
  const r = await bajar(db, { simbolo: 'EURUSD=X', intervalo: '1h', desde: T0, fetch: yahoo, esperar: sinEspera, ahora, aviso: (m) => avisos.push(m) });
  assert.equal(r.fuente, 'yahoo');
  assert.match(avisos[0], /729 días/);
  const v = leerVelas(db, { simbolo: 'EURUSD=X', intervalo: '1h' });
  assert.ok(v[0].t >= ahora - 729 * DIA);
  assert.equal(v[0].v, 0);

  const llamadas = [];
  const gecko = async (url) => {
    llamadas.push(url);
    const antes = +new URL(url).searchParams.get('before_timestamp') * 1000;
    const lista = [];
    for (let t = Math.floor(antes / H) * H; lista.length < 1000 && t >= T0; t -= H) lista.push([t / 1000, 1, 2, 0.5, 1.5, 7]);
    return respuesta({ data: { attributes: { ohlcv_list: lista } } });
  };
  const g = await bajar(db, { simbolo: 'solana:POOL1', intervalo: '1h', desde: T0, fetch: gecko, esperar: sinEspera, ahora: T0 + 1500 * H });
  assert.equal(g.fuente, 'geckoterminal');
  assert.equal(g.nuevas, 1500);
  assert.equal(llamadas.length, 2);
  assert.match(llamadas[0], /networks\/solana\/pools\/POOL1\/ohlcv\/hour\?aggregate=1/);
  db.close();
});

test('vela diaria de Yahoo que aún no cierra no se marca como revisada', async () => {
  const db = await abrirDb(':memory:');
  const lunes = Date.UTC(2026, 10, 30, 14, 30);
  const yahoo = async () => respuesta({ chart: { result: [{ timestamp: [(lunes - 3 * DIA) / 1000, lunes / 1000], indicators: { quote: [{ open: [1, 2], high: [1, 2], low: [1, 2], close: [1, 2], volume: [5, 5] }] } }] } });
  const ahora = Date.UTC(2026, 11, 1, 10); // la vela del lunes "cierra" a las 14:30 del martes según t + 1d
  await bajar(db, { simbolo: 'AAPL', intervalo: '1d', desde: Date.UTC(2026, 10, 20), fetch: yahoo, esperar: sinEspera, ahora });
  assert.equal(leerVelas(db, { simbolo: 'AAPL', intervalo: '1d' }).length, 1);
  const plan = planDescarga(db, { simbolo: 'AAPL', intervalo: '1d', ahora: ahora + DIA });
  assert.deepEqual(plan.faltan, [[lunes, Date.UTC(2026, 11, 2)]]);
  db.close();
});

test('huecos: detecta velas faltantes y en Yahoo ignora fines de semana', async () => {
  assert.deepEqual(detectarHuecos([0, 1, 2, 5, 6], 1), [{ desde: 3, hasta: 5, faltan: 2 }]);
  assert.equal(detectarHuecos([0, 3 * DIA], DIA, 4 * DIA).length, 0); // fin de semana
  const db = await abrirDb(':memory:');
  const { f } = binanceFalso({ huecos: new Set([T0 + 10 * H, T0 + 11 * H, T0 + 50 * H]) });
  await bajar(db, { simbolo: 'BTCUSDT', intervalo: '1h', desde: T0, fetch: f, esperar: sinEspera, ahora: T0 + 100 * H });
  const s = estado(db, ':memory:').series[0];
  assert.equal(s.filas, 97);
  assert.equal(s.huecos, 2);
  assert.equal(s.velasFaltantes, 3);
  db.close();
});

/** Velas de 1h: plano todo el día salvo la hora 14 UTC, que sube exactamente 1%. */
function subeALas14(dias = 60) {
  const v = [];
  let p = 100;
  for (let i = 0; i < dias * 24; i++) {
    const t = T0 + i * H, o = p;
    const c = new Date(t).getUTCHours() === 14 ? o * 1.01 : o;
    v.push({ t, o, h: c, l: o, c, v: new Date(t).getUTCHours() === 14 ? 30 : 10 });
    p = c;
  }
  return v;
}

test('resumen: estadísticas conocidas en velas sintéticas', () => {
  const v = subeALas14(60);
  const r = resumir(v, { ms: H, dias: 60, zona: 'America/Mexico_City', fuente: 'binance' });
  assert.equal(r.velas, 1440);
  assert.ok(Math.abs(r.cambio.d1 - 0.01) < 1e-9);
  assert.ok(Math.abs(r.cambio.d7 - (1.01 ** 7 - 1)) < 1e-9);
  assert.equal(r.diasAlza, 1);
  assert.equal(r.caida.caida, 0);
  for (const k of ['p50', 'p80', 'p95']) assert.ok(Math.abs(r.rangoDiario[k] - 0.01) < 1e-9);
  const h14 = r.porHora.find((h) => h.hora === 14), h3 = r.porHora.find((h) => h.hora === 3);
  assert.ok(Math.abs(h14.ret - 0.01) < 1e-12 && h14.alza === 1);
  assert.equal(h3.ret, 0);
  assert.equal(h14.horaLocal, 8); // CDMX = UTC-6 (sin horario de verano desde 2022)
  assert.ok(Math.abs(h14.volRel - 30 / (10 * 23 / 24 + 30 / 24)) < 1e-9);
  assert.equal(r.huecos.cantidad, 0);
  const texto = textoResumen(r, { simbolo: 'X', fuente: 'binance', intervalo: '1h', dias: 60 });
  assert.ok(texto.split('\n').length <= 60, `${texto.split('\n').length} líneas`);
  assert.match(texto, /Último precio/);
  assert.equal(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.8), 8);
  assert.deepEqual(caidaMaxima([{ t: 1, c: 100 }, { t: 2, c: 120 }, { t: 3, c: 90 }, { t: 4, c: 110 }]), { caida: -0.25, desde: 2, hasta: 3 });
});

test('backtest: resultado conocido, costos y stop antes que meta', () => {
  // Cada día a las 10 UTC la vela sube 2% sin tocar abajo: compra a las 10 con TP 1.5% gana siempre.
  const v = [];
  for (let i = 0; i < 100 * 24; i++) {
    const t = T0 + i * H, alza = new Date(t).getUTCHours() === 10;
    v.push({ t, o: 100, h: alza ? 102 : 100.1, l: alza ? 100 : 99.9, c: 100 });
  }
  const sinCosto = backtest(v, { ms: H, regla: 'hora-fija', hora: 10, lado: 'compra', sl: 1, tp: 1.5, plazo: 5, comision: 0 });
  assert.equal(sinCosto.total.operaciones, 100);
  assert.equal(sinCosto.total.tasaAcierto, 1);
  assert.equal(sinCosto.total.rPromedio, 1.5);
  assert.equal(sinCosto.dentro.operaciones, 70);
  assert.equal(sinCosto.fuera.operaciones, 30);
  const conCosto = backtest(v, { ms: H, regla: 'hora-fija', hora: 10, lado: 'compra', sl: 1, tp: 1.5, plazo: 5, comision: 0.1 });
  assert.equal(conCosto.total.rPromedio, 1.3); // 1.5 − 2 × 0.1% / 1%
  assert.equal(conCosto.costoPorOperacionR, 0.2);
  // vela que toca stop y meta: cuenta como stop
  const ambos = v.map((x) => (new Date(x.t).getUTCHours() === 10 ? { ...x, l: 98.5 } : x));
  const b = backtest(ambos, { ms: H, regla: 'hora-fija', hora: 10, lado: 'compra', sl: 1, tp: 1.5, plazo: 5, comision: 0 });
  assert.equal(b.total.tasaAcierto, 0);
  assert.equal(b.total.rPromedio, -1);
  assert.match(veredictoBacktest(b)[0], /Sin ventaja/);
  // funding: el largo paga
  const fund = [];
  for (let t = T0; t < T0 + 100 * DIA; t += 8 * H) fund.push({ t: t + 11 * H, tasa: 0.001 }); // 11:00 cae dentro de cada operación
  const f = backtest(v, { ms: H, regla: 'hora-fija', hora: 10, lado: 'compra', sl: 1, tp: 1.5, plazo: 5, comision: 0, funding: fund });
  assert.equal(f.operaciones[0].funding, 0);
  const largo = backtest(v.map((x) => ({ ...x, h: Math.min(x.h, 101) })), { ms: H, regla: 'hora-fija', hora: 10, lado: 'compra', sl: 1, tp: 1.5, plazo: 3, comision: 0, funding: fund });
  assert.ok(largo.operaciones[0].funding > 0 && largo.operaciones[0].R < 0);
});

test('backtest: fuera de muestra que contradice dispara el aviso; pocas operaciones también', () => {
  // primeras 70 jornadas la vela de las 10 sube; las últimas 30 baja
  const v = [];
  for (let i = 0; i < 100 * 24; i++) {
    const t = T0 + i * H, d = Math.floor(i / 24), diez = new Date(t).getUTCHours() === 10;
    v.push({ t, o: 100, h: diez && d < 70 ? 102 : 100.1, l: diez && d >= 70 ? 98 : 99.9, c: 100 });
  }
  const b = backtest(v, { ms: H, regla: 'hora-fija', hora: 10, lado: 'compra', sl: 1, tp: 1.5, plazo: 5, comision: 0.1 });
  assert.ok(b.dentro.rPromedio > 0 && b.fuera.rPromedio < 0);
  const ver = veredictoBacktest(b).join('\n');
  assert.match(ver, /fuera de muestra no confirma/);
  const poco = backtest(v.slice(0, 20 * 24), { ms: H, regla: 'hora-fija', hora: 10, lado: 'compra', sl: 1, tp: 1.5, plazo: 5 });
  assert.match(veredictoBacktest(poco).join('\n'), /menos de 30|< 30/);
});

test('backtest: ruptura de rango y cruce de medias disparan en una tendencia', () => {
  const v = [];
  for (let i = 0; i < 600; i++) { const p = i < 300 ? 100 + Math.sin(i / 5) : 100 + (i - 300) * 0.5; v.push({ t: T0 + i * H, o: p, h: p + 0.2, l: p - 0.2, c: p + 0.1 }); }
  const r = backtest(v, { ms: H, regla: 'ruptura-rango', rango: 24, lado: 'compra', sl: 2, tp: 2, plazo: 48 });
  assert.ok(r.total.operaciones > 0);
  const c = backtest(v, { ms: H, regla: 'cruce-medias', rapida: 5, lenta: 20, lado: 'ambos', sl: 2, tp: 2, plazo: 48 });
  assert.ok(c.total.operaciones > 0);
  assert.throws(() => backtest(v, { ms: H, regla: 'hora-fija', lado: 'ambos', hora: 1, sl: 1, tp: 1 }), /compra o --lado venta/);
});

test('correlación: serie idéntica = 1, opuesta = −1', () => {
  const a = [], b = [], c = [];
  let p = 100;
  for (let i = 0; i < 200; i++) { p *= 1 + Math.sin(i * 1.7) * 0.02; a.push({ t: T0 + i * DIA, c: p }); b.push({ t: T0 + i * DIA + 13.5 * H, c: p * 3 }); c.push({ t: T0 + i * DIA, c: 1 / p }); }
  const r = correlacion({ A: a, B: b, C: c }, MS['1d']);
  assert.ok(Math.abs(r.matriz[0][1].r - 1) < 1e-9);
  assert.ok(Math.abs(r.matriz[0][2].r + 1) < 1e-9);
  assert.equal(r.matriz[0][1].n, 199);
});
