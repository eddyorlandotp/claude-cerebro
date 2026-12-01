#!/usr/bin/env node
// ¿Qué tan probable es que el precio llegue a la meta antes que al stop? Simulación Monte Carlo con
// velas reales recientes (bootstrap por hora del día) + repaso histórico de la misma idea.
// Método adaptado de trader-timemachine (Jakeschincariol/day-trader-skill, MIT), generalizado a
// acciones, forex y cripto, en Node sin dependencias. NO predice: mide qué tan razonable es el plan
// con cómo se ha movido el precio en las últimas semanas.
//
//   node probabilidad.mjs --simbolo BTCUSDT --stop 59000 --meta 62000            (Binance)
//   node probabilidad.mjs --simbolo EURUSD=X --stop 1.0790 --meta 1.0870 --barras 36   (Yahoo)
//   node probabilidad.mjs --simbolo AAPL --stop 228 --meta 236 --lado compra
//   node probabilidad.mjs --archivo velas.csv --stop ... --meta ...                 (sin red)
//
// Solo lee datos públicos (sin llaves). No opera ni se conecta a ningún bróker o exchange.
import fs from 'node:fs';

export const UMBRAL_MONEDA = 0.05; // ±5 puntos del equilibrio = "casi volado"
export const UMBRAL_FUERTE = 0.15;
export const MIN_MUESTRAS = 20; // velas por franja horaria, mínimo, para confiar en el pool

const AYUDA = `Uso: node probabilidad.mjs --simbolo X (o --archivo velas.csv) --stop N --meta N [opciones]
  --entrada N        precio de entrada (default: último cierre)
  --lado compra|venta  (default compra; venta = corto)
  --barras N         cuántas velas hacia adelante (default 48 = 4 h en velas de 5 min)
  --intervalo 5m|15m|1h   (default 5m)
  --fuente auto|yahoo|binance|local  (default auto: termina en USDT/USDC/BUSD → binance)
                     local = base de datos-de-mercado (baja solo lo que falta); --db archivo.db para otra base
  --simulaciones N   (default 10000)   --semilla N (default 19)   --ventana N (default 2)
  --sin-tendencia    muestra solo la simulación sin la tendencia reciente (default: muestra ambas)
  --json`;

const MS = { '1m': 60e3, '5m': 300e3, '15m': 900e3, '30m': 1800e3, '1h': 3600e3 };

/** Generador con semilla (mulberry32): mismo resultado con la misma semilla. */
export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ datos

async function bajar(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (cerebro-trading; datos publicos)' } });
  if (!r.ok) throw new Error(`${url.split('?')[0]} respondió ${r.status}`);
  return r.json();
}

export async function velasYahoo(simbolo, intervalo) {
  const rango = intervalo === '1h' ? '730d' : intervalo === '1m' ? '7d' : '60d';
  const j = await bajar(`https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?range=${rango}&interval=${intervalo}`);
  const res = j?.chart?.result?.[0];
  if (!res) throw new Error(`Yahoo no tiene datos de ${simbolo}: ${j?.chart?.error?.description ?? 'sin resultado'}`);
  const q = res.indicators?.quote?.[0] ?? {};
  return (res.timestamp ?? []).map((t, i) => ({ t: t * 1000, o: q.open?.[i], h: q.high?.[i], l: q.low?.[i], c: q.close?.[i] }))
    .filter((v) => [v.o, v.h, v.l, v.c].every((x) => Number.isFinite(x) && x > 0));
}

export async function velasBinance(simbolo, intervalo) {
  // Hasta ~60 días: páginas de 1000 velas hacia atrás.
  const todas = [];
  let fin = Date.now();
  const limite = Date.now() - 60 * 86400e3;
  for (let p = 0; p < 20 && fin > limite; p++) {
    const j = await bajar(`https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(simbolo)}&interval=${intervalo}&limit=1000&endTime=${fin}`);
    if (!Array.isArray(j) || !j.length) break;
    todas.unshift(...j.map((k) => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4] })));
    fin = j[0][0] - 1;
  }
  const vistos = new Set();
  return todas.filter((v) => !vistos.has(v.t) && vistos.add(v.t)).sort((a, b) => a.t - b.t);
}

/**
 * --fuente local: velas de la base de datos-de-mercado (mercado.db). Antes de leer baja solo lo que falte de
 * los últimos `dias` días con mercado.mjs (incremental), así repetir el cálculo no vuelve a bajar todo.
 */
export async function velasLocal(simbolo, intervalo, { db, ruta, fuente = 'auto', dias = 60, fetch, esperar, ahora = Date.now() } = {}) {
  const m = await import('../../datos-de-mercado/scripts/mercado.mjs');
  const base = db ?? (await m.abrirDb(ruta ?? m.rutaPorDefecto()));
  try {
    const desde = ahora - dias * 86400e3;
    const r = await m.bajar(base, { simbolo, intervalo, fuente, desde, fetch, esperar, ahora });
    return m.leerVelas(base, { simbolo, intervalo, fuente: r.fuente, desde }).map(({ t, o, h, l, c }) => ({ t, o, h, l, c }));
  } finally {
    if (!db) base.close();
  }
}

/** CSV: t (ms o ISO),o,h,l,c */
export function velasCsv(texto) {
  const filas = texto.trim().split(/\r?\n/);
  return filas.slice(/[a-z]/i.test(filas[0]) ? 1 : 0).map((l) => {
    const [t, o, h, l2, c] = l.split(',');
    return { t: /^\d+$/.test(t) ? +t : Date.parse(t), o: +o, h: +h, l: +l2, c: +c };
  }).filter((v) => Number.isFinite(v.t) && [v.o, v.h, v.l, v.c].every((x) => x > 0));
}

// ------------------------------------------------------------------ cálculo

const franja = (t, ms) => Math.floor((t % 86400e3) / ms); // posición de la vela en el día (UTC)

/** pool[franja] = movimientos (o,h,l,c) relativos al cierre anterior, solo entre velas seguidas. */
export function armarPool(velas, ms) {
  const pool = new Map();
  for (let i = 1; i < velas.length; i++) {
    if (velas[i].t - velas[i - 1].t !== ms) continue; // hueco (fin de semana, cierre): no se usa
    const pc = velas[i - 1].c;
    const f = franja(velas[i].t, ms);
    if (!pool.has(f)) pool.set(f, []);
    pool.get(f).push([velas[i].o / pc, velas[i].h / pc, velas[i].l / pc, velas[i].c / pc]);
  }
  return pool;
}

/**
 * Quita la tendencia promedio de cada franja: divide cada movimiento entre la media geométrica del cierre
 * relativo de su franja (o, h y l por el mismo factor). Queda solo la volatilidad, sin el sesgo de las
 * últimas semanas.
 */
export function quitarTendencia(pool) {
  const out = new Map();
  for (const [f, lista] of pool) {
    const g = Math.exp(lista.reduce((s, x) => s + Math.log(x[3]), 0) / lista.length);
    out.set(f, lista.map(([o, h, l, c]) => [o / g, h / g, l / g, c / g]));
  }
  return out;
}

/** Tendencia promedio por vela del pool (media geométrica de los cierres relativos − 1). */
export function tendencia(pool) {
  let s = 0, n = 0;
  for (const lista of pool.values()) for (const x of lista) { s += Math.log(x[3]); n++; }
  return n ? Math.exp(s / n) - 1 : 0;
}

export function simular({ pool: poolBase, ms, desde, entrada, stop, meta, barras, lado = 'compra', simulaciones = 10000, semilla = 19, ventana = 2, sinTendencia = false }) {
  const pool = sinTendencia ? quitarTendencia(poolBase) : poolBase;
  const largo = lado !== 'venta';
  const riesgo = largo ? entrada - stop : stop - entrada;
  const recompensa = largo ? meta - entrada : entrada - meta;
  if (!(riesgo > 0)) throw new Error(largo ? 'en una compra el stop va abajo de la entrada' : 'en una venta el stop va arriba de la entrada');
  if (!(recompensa > 0)) throw new Error(largo ? 'en una compra la meta va arriba de la entrada' : 'en una venta la meta va abajo de la entrada');
  const R = recompensa / riesgo;
  const nFranjas = Math.round(86400e3 / ms);
  const rnd = azar(semilla);
  const elegir = (f) => {
    const g = ((f + Math.floor(rnd() * (2 * ventana + 1)) - ventana) % nFranjas + nFranjas) % nFranjas;
    const lista = pool.get(g) ?? pool.get(f);
    return lista && lista.length ? lista[Math.floor(rnd() * lista.length)] : null;
  };
  let meta1 = 0, stop1 = 0, ninguno = 0, verde = 0;
  const cierres = [];
  const Rs = [];
  for (let s = 0; s < simulaciones; s++) {
    let p = entrada;
    let fin = null;
    for (let i = 1; i <= barras; i++) {
      const v = elegir(franja(desde + i * ms, ms));
      if (!v) break; // mercado cerrado en esa franja (acciones): la simulación termina ahí
      const [, h, l, c] = v;
      if (!fin) {
        if (largo ? p * l <= stop : p * h >= stop) fin = 'stop'; // si la vela toca ambos, cuenta como stop
        else if (largo ? p * h >= meta : p * l <= meta) fin = 'meta';
      }
      p *= c;
    }
    cierres.push(p);
    if (fin === 'meta') { meta1++; Rs.push(R); verde++; }
    else if (fin === 'stop') { stop1++; Rs.push(-1); }
    else { ninguno++; const r = (largo ? p - entrada : entrada - p) / riesgo; Rs.push(r); if (r > 0) verde++; }
  }
  cierres.sort((a, b) => a - b);
  const q = (x) => cierres[Math.min(cierres.length - 1, Math.floor(x * cierres.length))];
  return {
    simulaciones, semilla, R: +R.toFixed(3),
    pMeta: meta1 / simulaciones, pStop: stop1 / simulaciones, pNinguno: ninguno / simulaciones, pVerde: verde / simulaciones,
    rPromedio: Rs.reduce((a, b) => a + b, 0) / Rs.length,
    precio: { p5: q(0.05), mediana: q(0.5), p95: q(0.95) },
  };
}

/** Misma idea en el pasado: desde cada vela a la misma hora del día, con las mismas distancias %. */
export function repasoHistorico({ velas, ms, desde, entrada, stop, meta, barras, lado = 'compra' }) {
  const largo = lado !== 'venta';
  const dStop = stop / entrada, dMeta = meta / entrada;
  const f0 = franja(desde, ms);
  const res = { intentos: 0, meta: 0, stop: 0, ninguno: 0, rPromedio: null };
  const riesgoRel = largo ? 1 - dStop : dStop - 1;
  const Rs = [];
  for (let i = 0; i < velas.length - 1; i++) {
    if (franja(velas[i].t, ms) !== f0 || velas[i].t >= desde) continue;
    const e = velas[i].c, s = e * dStop, m = e * dMeta;
    let fin = null, ult = e, ok = true;
    for (let j = 1; j <= barras && i + j < velas.length; j++) {
      const v = velas[i + j];
      if (v.t - velas[i + j - 1].t !== ms) { ok = j > 1; break; }
      if (largo ? v.l <= s : v.h >= s) { fin = 'stop'; break; }
      if (largo ? v.h >= m : v.l <= m) { fin = 'meta'; break; }
      ult = v.c;
    }
    if (!ok) continue;
    res.intentos++;
    if (fin === 'meta') { res.meta++; Rs.push((largo ? dMeta - 1 : 1 - dMeta) / riesgoRel); }
    else if (fin === 'stop') { res.stop++; Rs.push(-1); }
    else { res.ninguno++; Rs.push((largo ? ult / e - 1 : 1 - ult / e) / riesgoRel); }
  }
  if (Rs.length) res.rPromedio = Rs.reduce((a, b) => a + b, 0) / Rs.length;
  return res;
}

/** Veredicto: la meta, de las veces que se tocó un lado, ¿llegó primero más que el equilibrio 1/(1+R)? */
export function veredicto({ pMeta, pStop, R }) {
  if (pMeta + pStop <= 0) return { texto: 'Ninguna simulación tocó meta ni stop en ese plazo: decide el precio al final.', diferencia: null };
  const parte = pMeta / (pMeta + pStop), equilibrio = 1 / (1 + R), d = parte - equilibrio;
  const base = Math.abs(d) < UMBRAL_MONEDA ? (Math.abs(R - 1) < 0.01 ? 'Casi un volado' : 'Cerca del punto de equilibrio')
    : Math.abs(d) < UMBRAL_FUERTE ? (d > 0 ? 'Se inclina a la meta' : 'Se inclina al stop')
    : d > 0 ? 'Claramente hacia la meta' : 'Claramente hacia el stop';
  return { texto: `${base}: con R ${R.toFixed(2)} la meta debe llegar primero en ${(equilibrio * 100).toFixed(0)}% de los casos que tocan un lado; llegó en ${(parte * 100).toFixed(0)}%.`, diferencia: d, parte, equilibrio };
}

// ------------------------------------------------------------------ línea de comandos

function leerArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { const k = argv[i].slice(2); o[k] = k === 'json' || k === 'ayuda' || k === 'sin-tendencia' ? true : argv[++i]; }
  return o;
}

const principal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (principal) {
  const a = leerArgs(process.argv.slice(2));
  if (a.ayuda || (!a.simbolo && !a.archivo)) { console.log(AYUDA); process.exit(a.ayuda ? 0 : 1); }
  try {
    const intervalo = a.intervalo ?? '5m';
    const ms = MS[intervalo];
    if (!ms) throw new Error(`intervalo no soportado: ${intervalo}`);
    const fuente = a.archivo ? 'archivo' : a.fuente && a.fuente !== 'auto' ? a.fuente : /USD[TC]$|BUSD$|FDUSD$/.test(a.simbolo) ? 'binance' : 'yahoo';
    const velas = fuente === 'archivo' ? velasCsv(fs.readFileSync(a.archivo, 'utf8'))
      : fuente === 'local' ? await velasLocal(a.simbolo, intervalo, { ruta: a.db })
      : fuente === 'binance' ? await velasBinance(a.simbolo, intervalo) : await velasYahoo(a.simbolo, intervalo);
    if (velas.length < 200) throw new Error(`solo ${velas.length} velas: muy pocas para simular`);
    const pool = armarPool(velas, ms);
    const promedio = [...pool.values()].reduce((s, l) => s + l.length, 0) / Math.max(1, pool.size);
    if (promedio < MIN_MUESTRAS) throw new Error(`pocas velas por franja horaria (${promedio.toFixed(0)}; mínimo ${MIN_MUESTRAS}): usa un intervalo mayor o más historia`);
    const ultima = velas[velas.length - 1];
    const entrada = a.entrada ? Number(a.entrada) : ultima.c;
    const plan = { pool, ms, velas, desde: ultima.t, entrada, stop: Number(a.stop), meta: Number(a.meta), barras: Number(a.barras ?? 48), lado: a.lado ?? 'compra' };
    if (![plan.stop, plan.meta].every(Number.isFinite)) throw new Error('faltan --stop y --meta');
    const opc = { ...plan, simulaciones: Number(a.simulaciones ?? 10000), semilla: Number(a.semilla ?? 19), ventana: Number(a.ventana ?? 2) };
    const soloNeutral = !!a['sin-tendencia'];
    const neutral = simular({ ...opc, sinTendencia: true });
    const mc = soloNeutral ? neutral : simular(opc);
    const hist = repasoHistorico(plan);
    const v = veredicto(mc);
    const pc = (x) => `${(x * 100).toFixed(1)}%`;
    const deriva = tendencia(pool);
    const difiere = !soloNeutral && (Math.abs(mc.pMeta - neutral.pMeta) > 0.05 || Math.abs(mc.pStop - neutral.pStop) > 0.05);
    const parteNeutral = neutral.pMeta + neutral.pStop > 0 ? neutral.pMeta / (neutral.pMeta + neutral.pStop) : null;
    const notaTendencia = difiere ? `La diferencia viene de que el precio ha venido ${deriva < 0 ? 'bajando' : 'subiendo'} estas semanas; si la tendencia cambia, estos números cambian.` : null;
    const textoVeredicto = soloNeutral ? `${v.texto} (sin tendencia: solo volatilidad)`
      : `${v.texto}${parteNeutral !== null ? ` Sin tendencia, la meta llegaría primero en ${(parteNeutral * 100).toFixed(0)}%.` : ''}`;
    const salida = { simbolo: a.simbolo ?? a.archivo, fuente, intervalo, velas: velas.length, ultimaVela: new Date(ultima.t).toISOString(), entrada, stop: plan.stop, meta: plan.meta, barras: plan.barras, lado: plan.lado, tendenciaPorVela: deriva, montecarlo: soloNeutral ? undefined : mc, montecarloSinTendencia: neutral, historico: hist, veredicto: textoVeredicto, notaTendencia };
    if (a.json) { console.log(JSON.stringify(salida, null, 2)); process.exit(0); }
    const horas = (plan.barras * ms) / 3600e3;
    console.log(`${salida.simbolo} (${fuente}, velas de ${intervalo}, ${velas.length} velas, última ${salida.ultimaVela.slice(0, 16)} UTC)`);
    console.log(`${plan.lado === 'venta' ? 'Venta (corto)' : 'Compra'} en ${entrada}, stop ${plan.stop}, meta ${plan.meta} → R ${mc.R.toFixed(2)} · plazo ${plan.barras} velas (~${horas.toFixed(1)} h)\n`);
    console.log(`Monte Carlo (${mc.simulaciones} simulaciones, semilla ${mc.semilla}):`);
    if (!soloNeutral) console.log(`  Con la tendencia reciente: meta ${pc(mc.pMeta)} · stop ${pc(mc.pStop)} · ninguno ${pc(mc.pNinguno)}`);
    console.log(`  Sin tendencia (solo volatilidad): meta ${pc(neutral.pMeta)} · stop ${pc(neutral.pStop)} · ninguno ${pc(neutral.pNinguno)}`);
    if (notaTendencia) console.log(`  ${notaTendencia}`);
    console.log(`  R promedio ${mc.rPromedio.toFixed(2)} · precio al final: 5% ${mc.precio.p5.toPrecision(6)} · mediana ${mc.precio.mediana.toPrecision(6)} · 95% ${mc.precio.p95.toPrecision(6)}`);
    console.log(`Repaso histórico (misma hora del día, mismas distancias): ${hist.intentos} intentos → meta ${hist.meta}, stop ${hist.stop}, ninguno ${hist.ninguno}${hist.rPromedio !== null ? ` · R promedio ${hist.rPromedio.toFixed(2)}` : ''}`);
    console.log(`\nVEREDICTO: ${textoVeredicto}`);
    console.log('Esto describe cómo se movió el precio en las últimas semanas; no predice noticias ni cambios de régimen. No es recomendación.');
  } catch (e) {
    console.error(`probabilidad.mjs: ${e.message}`);
    process.exit(1);
  }
}
