#!/usr/bin/env node
// Base de datos local de velas (SQLite): se baja una vez, se consulta en local y se resume en pocas líneas
// para que Claude lea un resumen y no miles de velas. Fuentes públicas sin llaves: Binance (spot y futuros
// USDⓈ-M + funding), Yahoo Finance (no oficial) y GeckoTerminal (pools de DEX).
//
//   node mercado.mjs bajar --simbolo BTCUSDT --intervalo 1h --desde 2025-01-01
//   node mercado.mjs actualizar                 (pone al día todo lo que ya sigues)
//   node mercado.mjs estado
//   node mercado.mjs resumen --simbolo BTCUSDT --intervalo 1h --dias 60
//   node mercado.mjs backtest --simbolo BTCUSDT --intervalo 1h --regla ruptura-rango --sl 1 --tp 2
//   node mercado.mjs correlacion --simbolos BTCUSDT,ETHUSDT,SOLUSDT --intervalo 1d
//
// Todo corre bajo demanda y termina: nada se queda en segundo plano. No opera ni usa llaves de exchange.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { estadisticas } from '../../riesgo-y-diario-de-trading/scripts/riesgo.mjs';

export const MS = { '1m': 60e3, '5m': 300e3, '15m': 900e3, '1h': 3600e3, '4h': 14400e3, '1d': 86400e3 };
const DIA = 86400e3;
const UA = 'Mozilla/5.0 (cerebro-trading; datos publicos)';

export const FUENTES = {
  binance: { base: 'https://api.binance.com/api/v3/klines', limite: 1000, pausa: 250 },
  'binance-futuros': { base: 'https://fapi.binance.com/fapi/v1/klines', limite: 1000, pausa: 300 },
  yahoo: { base: 'https://query2.finance.yahoo.com/v8/finance/chart/', pausa: 1000 },
  geckoterminal: { base: 'https://api.geckoterminal.com/api/v2', limite: 1000, pausa: 12000 }, // doc: ~5 llamadas/min sin llave
};
export const FUNDING_URL = 'https://fapi.binance.com/fapi/v1/fundingRate';
/** Máximo de días hacia atrás que Yahoo entrega por intervalo (probado contra la API el 1 dic 2026). */
export const YAHOO_DIAS = { '1m': 29, '5m': 59, '15m': 59, '1h': 729, '1d': 36500 };
/** GeckoTerminal sin llave responde 401 para datos de más de 180 días (probado el 1 dic 2026). */
export const GECKO_DIAS = 179;
const YAHOO_VENTANA ={ '1m': 7, '5m': 30, '15m': 30, '1h': 120, '1d': 36500 }; // días por petición
const GECKO_TF = { '1m': ['minute', 1], '5m': ['minute', 5], '15m': ['minute', 15], '1h': ['hour', 1], '4h': ['hour', 4], '1d': ['day', 1] };
const DIAS_DEFAULT = { '1m': 7, '5m': 60, '15m': 60, '1h': 365, '4h': 730, '1d': 1825 };

const AYUDA = `Uso: node mercado.mjs <comando> [opciones]   (todas aceptan --json y --db archivo.db)

  bajar --simbolo X --intervalo 1m|5m|15m|1h|4h|1d [--desde AAAA-MM-DD] [--hasta AAAA-MM-DD]
        [--fuente auto|binance|binance-futuros|yahoo|geckoterminal] [--funding]
        Baja solo lo que falta. auto: termina en USDT/USDC/FDUSD/BUSD → binance; red:pool → geckoterminal;
        lo demás → yahoo. --funding (solo binance-futuros) baja también la tasa de funding.
  actualizar [--simbolo X]      pone al día cada serie que ya sigues
  estado                        series, primera/última vela, filas, huecos y tamaño de la base
  exportar --simbolo X --intervalo I [--desde] [--hasta] [--csv archivo]
  resumen --simbolo X --intervalo I [--dias 60] [--zona America/Mexico_City]
  backtest --simbolo X --intervalo I --regla hora-fija|ruptura-rango|cruce-medias --sl PCT --tp PCT
        [--plazo 24 velas] [--lado compra|venta|ambos] [--comision 0.1 por lado] [--deslizamiento 0 por lado]
        [--funding] [--dias N]   hora-fija: --hora HH [--zona UTC]; ruptura-rango: --rango 24;
        cruce-medias: --rapida 20 --lenta 50
  correlacion --simbolos A,B,C [--intervalo 1d] [--dias 180]

Base de datos: \${XDG_STATE_HOME:-~/.local/state}/cerebro-trading/mercado.db`;

// ------------------------------------------------------------------ utilidades

export const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const host = (url) => { try { return new URL(url).host; } catch { return url; } };
const enc = encodeURIComponent;
export const fecha = (t, largo = true) => (Number.isFinite(t) ? new Date(t).toISOString().slice(0, largo ? 16 : 10).replace('T', ' ') : '—');
export function aMs(texto, nombre = 'fecha') {
  if (texto === undefined || texto === null || texto === '') return undefined;
  if (typeof texto === 'number') return texto;
  const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(texto) ? `${texto}T00:00:00Z` : texto);
  if (!Number.isFinite(t)) throw new Error(`--${nombre} debe ser AAAA-MM-DD (recibí "${texto}")`);
  return t;
}
const pct = (x, d = 2) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(d)}%`);
const pctSin = (x, d = 2) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : `${(x * 100).toFixed(d)}%`);

export function detectarFuente(simbolo) {
  if (simbolo.includes(':')) return 'geckoterminal';
  if (/(USDT|USDC|FDUSD|BUSD)$/.test(simbolo)) return 'binance';
  return 'yahoo';
}

export class ErrorFuente extends Error {
  constructor(msg, detener = false) { super(msg); this.detener = detener; }
}

/** GET JSON con reintentos educados: 429/5xx → espera Retry-After o backoff exponencial; 418 → se detiene. */
export async function pedirJson(url, { fetch: f = globalThis.fetch, esperar = dormir, intentos = 5, headers = {} } = {}) {
  for (let n = 0; ; n++) {
    let r;
    try {
      r = await f(url, { headers: { 'User-Agent': UA, Accept: 'application/json', ...headers } });
    } catch (e) {
      if (n >= intentos - 1) throw new ErrorFuente(`sin conexión con ${host(url)}: ${e.message}`);
      await esperar(2000 * 2 ** n);
      continue;
    }
    if (r.ok) return r.json();
    const ra = Number(r.headers?.get?.('retry-after'));
    if (r.status === 418) {
      throw new ErrorFuente(`${host(url)} bloqueó esta IP por exceso de peticiones (418)${ra > 0 ? `; espera ${ra} s` : ''}. Detente: no reintentes antes de que pase el bloqueo.`, true);
    }
    if (r.status === 429 || r.status >= 500) {
      if (n >= intentos - 1) throw new ErrorFuente(`${host(url)} sigue respondiendo ${r.status} después de ${intentos} intentos. Detente y vuelve a correr más tarde: lo ya bajado quedó guardado.`, r.status === 429);
      await esperar(ra > 0 ? ra * 1000 : 1000 * 2 ** (n + 1));
      continue;
    }
    let detalle = '';
    try { detalle = (await r.text()).slice(0, 240); } catch { /* sin cuerpo */ }
    throw new ErrorFuente(`${host(url)} respondió ${r.status}${detalle ? `: ${detalle}` : ''}`);
  }
}

// ------------------------------------------------------------------ rangos (qué falta bajar)

/** Une rangos [desde, hasta) que se enciman o se tocan. */
export function unirRangos(rangos) {
  const s = rangos.filter(([a, b]) => b > a).map(([a, b]) => [a, b]).sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const r of s) {
    const u = out[out.length - 1];
    if (u && r[0] <= u[1]) u[1] = Math.max(u[1], r[1]);
    else out.push(r);
  }
  return out;
}

/** Partes de [desde, hasta) que no están en los rangos ya cubiertos. */
export function rangosFaltantes([desde, hasta], cubiertos) {
  const out = [];
  let cur = desde;
  for (const [a, b] of unirRangos(cubiertos)) {
    if (b <= cur) continue;
    if (a >= hasta) break;
    if (a > cur) out.push([cur, Math.min(a, hasta)]);
    cur = Math.max(cur, b);
    if (cur >= hasta) break;
  }
  if (cur < hasta) out.push([cur, hasta]);
  return out;
}

/** Huecos entre velas: [{desde, hasta, faltan}] donde la distancia supera el intervalo por al menos `umbral`. */
export function detectarHuecos(ts, ms, umbral = ms) {
  const out = [];
  for (let i = 1; i < ts.length; i++) {
    const hueco = ts[i] - ts[i - 1] - ms;
    if (hueco > 0 && hueco >= umbral) out.push({ desde: ts[i - 1] + ms, hasta: ts[i], faltan: Math.round(hueco / ms) });
  }
  return out;
}

/** Umbral para llamar "hueco" a una falta: en mercados con cierre (Yahoo) se ignoran noches y fines de semana. */
export const umbralHueco = (fuente, ms) => (fuente === 'yahoo' ? 4 * DIA : ms);

// ------------------------------------------------------------------ páginas por fuente

/** Binance spot o futuros: hacia adelante desde startTime, 1000 velas por página. */
export async function* paginasBinance({ fuente = 'binance', simbolo, intervalo, desde, hasta, http }) {
  const { base, limite, pausa } = FUENTES[fuente];
  const ms = MS[intervalo];
  let t = desde;
  while (t < hasta) {
    const j = await http.pedir(`${base}?symbol=${enc(simbolo)}&interval=${intervalo}&startTime=${t}&endTime=${hasta - 1}&limit=${limite}`);
    if (!Array.isArray(j) || !j.length) { yield { velas: [], cubre: [t, hasta] }; return; }
    const velas = j.map((k) => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }));
    const sig = velas[velas.length - 1].t + ms;
    if (j.length < limite || sig >= hasta) { yield { velas, cubre: [t, hasta] }; return; }
    yield { velas, cubre: [t, sig] };
    t = sig;
    await http.esperar(pausa);
  }
}

/** Yahoo: por ventanas de period1/period2 (no oficial; límites de historia por intervalo en YAHOO_DIAS). */
export async function* paginasYahoo({ simbolo, intervalo, desde, hasta, http }) {
  const vent = YAHOO_VENTANA[intervalo] * DIA;
  for (let a = desde; a < hasta; a += vent) {
    const b = Math.min(hasta, a + vent);
    const j = await http.pedir(`${FUENTES.yahoo.base}${enc(simbolo)}?period1=${Math.floor(a / 1000)}&period2=${Math.ceil(b / 1000)}&interval=${intervalo}&includePrePost=false`);
    const res = j?.chart?.result?.[0];
    if (!res) throw new ErrorFuente(`Yahoo no tiene datos de ${simbolo}: ${j?.chart?.error?.description ?? 'sin resultado'}`);
    const q = res.indicators?.quote?.[0] ?? {};
    const velas = (res.timestamp ?? []).map((t, i) => ({ t: t * 1000, o: q.open?.[i], h: q.high?.[i], l: q.low?.[i], c: q.close?.[i], v: Number(q.volume?.[i]) || 0 }))
      .filter((v) => [v.o, v.h, v.l, v.c].every((x) => Number.isFinite(x) && x > 0) && v.t >= a && v.t < b);
    yield { velas, cubre: [a, b] };
    if (b < hasta) await http.esperar(FUENTES.yahoo.pausa);
  }
}

/** GeckoTerminal: símbolo "red:pool" (sin red = solana). Páginas hacia atrás con before_timestamp. */
export async function* paginasGecko({ simbolo, intervalo, desde, hasta, http }) {
  const [red, pool] = simbolo.includes(':') ? simbolo.split(':') : ['solana', simbolo];
  const [tf, ag] = GECKO_TF[intervalo];
  const { base, limite, pausa } = FUENTES.geckoterminal;
  let antes = Math.floor((hasta - 1) / 1000);
  for (;;) {
    const j = await http.pedir(`${base}/networks/${enc(red)}/pools/${enc(pool)}/ohlcv/${tf}?aggregate=${ag}&before_timestamp=${antes}&limit=${limite}&currency=usd`);
    const lista = j?.data?.attributes?.ohlcv_list ?? [];
    const velas = lista.map(([t, o, h, l, c, v]) => ({ t: t * 1000, o: +o, h: +h, l: +l, c: +c, v: +v })).filter((v) => v.t >= desde && v.t < hasta).sort((x, y) => x.t - y.t);
    const masVieja = lista.length ? Math.min(...lista.map((x) => x[0])) * 1000 : desde;
    if (lista.length < limite || masVieja <= desde) { yield { velas, cubre: [desde, hasta] }; return; }
    yield { velas, cubre: [masVieja, hasta] };
    antes = masVieja / 1000 - 1;
    await http.esperar(pausa);
  }
}

/** Funding de Binance USDⓈ-M: hacia adelante, 1000 por página, orden ascendente. */
export async function* paginasFunding({ simbolo, desde, hasta, http }) {
  let t = desde;
  while (t < hasta) {
    const j = await http.pedir(`${FUNDING_URL}?symbol=${enc(simbolo)}&startTime=${t}&endTime=${hasta - 1}&limit=1000`);
    if (!Array.isArray(j) || !j.length) { yield { filas: [], cubre: [t, hasta] }; return; }
    const filas = j.map((x) => ({ t: +x.fundingTime, tasa: +x.fundingRate }));
    const ult = filas[filas.length - 1].t;
    if (j.length < 1000) { yield { filas, cubre: [t, hasta] }; return; }
    yield { filas, cubre: [t, ult + 1] };
    t = ult + 1;
    await http.esperar(1000);
  }
}

const PAGINAS = { binance: paginasBinance, 'binance-futuros': paginasBinance, yahoo: paginasYahoo, geckoterminal: paginasGecko };

// ------------------------------------------------------------------ base de datos

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS velas (fuente TEXT NOT NULL, simbolo TEXT NOT NULL, intervalo TEXT NOT NULL, t INTEGER NOT NULL,
  o REAL NOT NULL, h REAL NOT NULL, l REAL NOT NULL, c REAL NOT NULL, v REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (fuente, simbolo, intervalo, t)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS funding (simbolo TEXT NOT NULL, t INTEGER NOT NULL, tasa REAL NOT NULL, PRIMARY KEY (simbolo, t)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS series (fuente TEXT NOT NULL, simbolo TEXT NOT NULL, intervalo TEXT NOT NULL,
  desde INTEGER NOT NULL, actualizado INTEGER NOT NULL, PRIMARY KEY (fuente, simbolo, intervalo));
CREATE TABLE IF NOT EXISTS cubierto (fuente TEXT NOT NULL, simbolo TEXT NOT NULL, intervalo TEXT NOT NULL, desde INTEGER NOT NULL, hasta INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS cubierto_serie ON cubierto (fuente, simbolo, intervalo);`;

export function rutaPorDefecto(env = process.env) {
  const base = env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state');
  return path.join(base, 'cerebro-trading', 'mercado.db');
}

/** Abre (o crea) la base. node:sqlite se importa aquí para fallar con un mensaje claro en Node viejo. */
export async function abrirDb(ruta = rutaPorDefecto()) {
  let sqlite;
  try { sqlite = await import('node:sqlite'); } catch {
    throw new Error(`este Node (${process.version}) no trae node:sqlite; actualiza Node (22.13 o más nuevo) para usar la base local`);
  }
  if (ruta !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(ruta)), { recursive: true });
  const db = new sqlite.DatabaseSync(ruta);
  db.exec(ESQUEMA);
  return db;
}

function transaccion(db, fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

export function rangosCubiertos(db, fuente, simbolo, intervalo) {
  return db.prepare('SELECT desde, hasta FROM cubierto WHERE fuente = ? AND simbolo = ? AND intervalo = ?').all(fuente, simbolo, intervalo).map((r) => [r.desde, r.hasta]);
}

function marcarCubierto(db, fuente, simbolo, intervalo, rango) {
  const todos = unirRangos([...rangosCubiertos(db, fuente, simbolo, intervalo), rango]);
  db.prepare('DELETE FROM cubierto WHERE fuente = ? AND simbolo = ? AND intervalo = ?').run(fuente, simbolo, intervalo);
  const ins = db.prepare('INSERT INTO cubierto (fuente, simbolo, intervalo, desde, hasta) VALUES (?, ?, ?, ?, ?)');
  for (const [a, b] of todos) ins.run(fuente, simbolo, intervalo, a, b);
}

/** Guarda velas y marca el rango como ya revisado, todo en una transacción. */
export function guardarVelas(db, { fuente, simbolo, intervalo }, velas, cubre) {
  return transaccion(db, () => {
    const ins = db.prepare('INSERT OR REPLACE INTO velas (fuente, simbolo, intervalo, t, o, h, l, c, v) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const v of velas) ins.run(fuente, simbolo, intervalo, v.t, v.o, v.h, v.l, v.c, Number.isFinite(v.v) ? v.v : 0);
    if (cubre) marcarCubierto(db, fuente, simbolo, intervalo, cubre);
    return velas.length;
  });
}

function guardarFunding(db, simbolo, filas, cubre) {
  return transaccion(db, () => {
    const ins = db.prepare('INSERT OR REPLACE INTO funding (simbolo, t, tasa) VALUES (?, ?, ?)');
    for (const f of filas) ins.run(simbolo, f.t, f.tasa);
    marcarCubierto(db, 'binance-futuros', simbolo, 'funding', cubre);
    return filas.length;
  });
}

function registrarSerie(db, fuente, simbolo, intervalo, desde, ahora) {
  const s = db.prepare('SELECT desde FROM series WHERE fuente = ? AND simbolo = ? AND intervalo = ?').get(fuente, simbolo, intervalo);
  db.prepare('INSERT OR REPLACE INTO series (fuente, simbolo, intervalo, desde, actualizado) VALUES (?, ?, ?, ?, ?)')
    .run(fuente, simbolo, intervalo, s ? Math.min(s.desde, desde) : desde, ahora);
}

/** Fuente con más velas guardadas para ese símbolo e intervalo (si no se pide una). */
export function fuenteGuardada(db, simbolo, intervalo) {
  const r = db.prepare('SELECT fuente, COUNT(*) AS n FROM velas WHERE simbolo = ? AND intervalo = ? GROUP BY fuente ORDER BY n DESC LIMIT 1').get(simbolo, intervalo);
  return r?.fuente;
}

export function leerVelas(db, { simbolo, intervalo, fuente, desde = 0, hasta = 8.64e15 }) {
  const f = fuente && fuente !== 'auto' ? fuente : fuenteGuardada(db, simbolo, intervalo);
  if (!f) return [];
  return db.prepare('SELECT t, o, h, l, c, v FROM velas WHERE fuente = ? AND simbolo = ? AND intervalo = ? AND t >= ? AND t < ? ORDER BY t')
    .all(f, simbolo, intervalo, desde, hasta).map((r) => ({ t: r.t, o: r.o, h: r.h, l: r.l, c: r.c, v: r.v }));
}

export function leerFunding(db, simbolo, desde = 0, hasta = 8.64e15) {
  return db.prepare('SELECT t, tasa FROM funding WHERE simbolo = ? AND t >= ? AND t < ? ORDER BY t').all(simbolo, desde, hasta).map((r) => ({ t: r.t, tasa: r.tasa }));
}

// ------------------------------------------------------------------ bajar / actualizar

/** Calcula qué falta (sin red). Útil para mostrar el plan antes de bajar. */
export function planDescarga(db, { simbolo, intervalo, desde, hasta, fuente = 'auto', ahora = Date.now() }) {
  if (!simbolo) throw new Error('falta --simbolo');
  const ms = MS[intervalo];
  if (!ms) throw new Error(`intervalo no soportado: ${intervalo} (usa ${Object.keys(MS).join(', ')})`);
  const f = !fuente || fuente === 'auto' ? detectarFuente(simbolo) : fuente;
  if (!PAGINAS[f]) throw new Error(`fuente desconocida: ${f}`);
  if (f === 'yahoo' && !YAHOO_DIAS[intervalo]) throw new Error(`Yahoo no da velas de ${intervalo}: usa 1h o 1d`);
  const serie = db.prepare('SELECT desde FROM series WHERE fuente = ? AND simbolo = ? AND intervalo = ?').get(f, simbolo, intervalo);
  let a = desde ?? serie?.desde ?? ahora - DIAS_DEFAULT[intervalo] * DIA;
  const b = Math.floor(Math.min(hasta ?? ahora, ahora) / ms) * ms; // solo velas ya cerradas
  const avisos = [];
  const limite = f === 'yahoo' ? YAHOO_DIAS[intervalo] : f === 'geckoterminal' ? GECKO_DIAS : null;
  if (limite) {
    const min = ahora - limite * DIA;
    if (a < min) { a = min; if (!serie || desde !== undefined) avisos.push(`${f === 'yahoo' ? 'Yahoo' : 'GeckoTerminal (API pública)'} solo entrega ~${limite} días de velas de ${intervalo}: empiezo en ${fecha(min, false)}`); }
  }
  a = Math.floor(a / ms) * ms;
  return { fuente: f, ms, desde: a, hasta: b, faltan: a < b ? rangosFaltantes([a, b], rangosCubiertos(db, f, simbolo, intervalo)) : [], avisos };
}

export async function bajar(db, { simbolo, intervalo, desde, hasta, fuente = 'auto', funding = false, fetch, esperar = dormir, ahora = Date.now(), aviso = () => {} }) {
  const inicio = Date.now();
  const plan = planDescarga(db, { simbolo, intervalo, desde, hasta, fuente, ahora });
  plan.avisos.forEach(aviso);
  const http = { pedir: (url) => pedirJson(url, { fetch, esperar }), esperar };
  const serie = { fuente: plan.fuente, simbolo, intervalo };
  let nuevas = 0, paginas = 0;
  try {
    for (const [x, y] of plan.faltan) {
      for await (const { velas, cubre } of PAGINAS[plan.fuente]({ fuente: plan.fuente, simbolo, intervalo, desde: x, hasta: y, http })) {
        paginas++;
        const dentro = velas.filter((v) => v.t >= x && v.t < y);
        const abiertas = dentro.filter((v) => v.t + plan.ms > ahora); // aún no cierran: ni se guardan ni se marcan como revisadas
        const hasta = abiertas.length ? Math.min(cubre[1], ...abiertas.map((v) => v.t)) : cubre[1];
        nuevas += guardarVelas(db, serie, dentro.filter((v) => v.t + plan.ms <= ahora), hasta > cubre[0] ? [cubre[0], hasta] : null);
      }
    }
  } catch (e) {
    if (nuevas > 0) registrarSerie(db, plan.fuente, simbolo, intervalo, plan.desde, ahora);
    e.message = `${e.message} (se guardaron ${nuevas} velas nuevas; vuelve a correr y seguirá donde se quedó)`;
    throw e;
  }
  registrarSerie(db, plan.fuente, simbolo, intervalo, plan.desde, ahora);
  const res = { fuente: plan.fuente, simbolo, intervalo, rangos: plan.faltan.length, paginas, nuevas, avisos: plan.avisos };
  if (funding) {
    if (plan.fuente !== 'binance-futuros') throw new Error('--funding solo aplica con --fuente binance-futuros');
    res.funding = await bajarFunding(db, { simbolo, desde: plan.desde, hasta: plan.hasta, fetch, esperar, ahora });
  }
  res.segundos = +((Date.now() - inicio) / 1000).toFixed(1);
  return res;
}

export async function bajarFunding(db, { simbolo, desde, hasta, fetch, esperar = dormir, ahora = Date.now() }) {
  const s = db.prepare("SELECT desde FROM series WHERE fuente = 'binance-futuros' AND simbolo = ? AND intervalo = 'funding'").get(simbolo);
  const a = desde ?? s?.desde ?? ahora - 365 * DIA;
  const b = Math.min(hasta ?? ahora, ahora);
  registrarSerie(db, 'binance-futuros', simbolo, 'funding', a, ahora);
  const http = { pedir: (url) => pedirJson(url, { fetch, esperar }), esperar };
  let nuevas = 0;
  for (const [x, y] of rangosFaltantes([a, b], rangosCubiertos(db, 'binance-futuros', simbolo, 'funding'))) {
    for await (const { filas, cubre } of paginasFunding({ simbolo, desde: x, hasta: y, http })) nuevas += guardarFunding(db, simbolo, filas, cubre);
  }
  return { nuevas };
}

export async function actualizar(db, { simbolo, fetch, esperar = dormir, ahora = Date.now(), aviso = () => {} } = {}) {
  const series = db.prepare('SELECT fuente, simbolo, intervalo FROM series ORDER BY simbolo, intervalo').all().filter((s) => !simbolo || s.simbolo === simbolo);
  const out = [];
  for (const s of series) {
    try {
      if (s.intervalo === 'funding') out.push({ ...s, ...(await bajarFunding(db, { simbolo: s.simbolo, fetch, esperar, ahora })) });
      else out.push(await bajar(db, { simbolo: s.simbolo, intervalo: s.intervalo, fuente: s.fuente, fetch, esperar, ahora, aviso }));
    } catch (e) {
      out.push({ ...s, error: e.message });
      if (e.detener) { aviso('Me detengo: la fuente pidió parar.'); break; }
    }
  }
  return out;
}

// ------------------------------------------------------------------ estado / exportar

export function estado(db, ruta) {
  const series = db.prepare('SELECT fuente, simbolo, intervalo, desde, actualizado FROM series ORDER BY simbolo, intervalo, fuente').all();
  const out = series.map((s) => {
    if (s.intervalo === 'funding') {
      const r = db.prepare('SELECT COUNT(*) AS n, MIN(t) AS a, MAX(t) AS b FROM funding WHERE simbolo = ?').get(s.simbolo);
      return { ...s, filas: r.n, primera: r.a, ultima: r.b, huecos: null };
    }
    const ts = db.prepare('SELECT t FROM velas WHERE fuente = ? AND simbolo = ? AND intervalo = ? ORDER BY t').all(s.fuente, s.simbolo, s.intervalo).map((r) => r.t);
    const ms = MS[s.intervalo];
    const h = detectarHuecos(ts, ms, umbralHueco(s.fuente, ms));
    return { ...s, filas: ts.length, primera: ts[0] ?? null, ultima: ts[ts.length - 1] ?? null, huecos: h.length, velasFaltantes: h.reduce((x, y) => x + y.faltan, 0), mayorHueco: h.sort((x, y) => y.faltan - x.faltan)[0] ?? null };
  });
  let bytes = 0;
  if (ruta && ruta !== ':memory:') for (const ext of ['', '-wal']) { try { bytes += fs.statSync(ruta + ext).size; } catch { /* no existe */ } }
  return { ruta, bytes, series: out };
}

export function aCsv(velas) {
  return ['t,o,h,l,c,v', ...velas.map((v) => `${new Date(v.t).toISOString()},${v.o},${v.h},${v.l},${v.c},${v.v}`)].join('\n') + '\n';
}

// ------------------------------------------------------------------ resumen

export function percentil(lista, p) {
  const s = [...lista].sort((a, b) => a - b);
  if (!s.length) return null;
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))];
}
const media = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

/** Agrupa en días UTC. */
export function agruparDias(velas) {
  const m = new Map();
  for (const v of velas) {
    const k = Math.floor(v.t / DIA) * DIA;
    const d = m.get(k);
    if (!d) m.set(k, { t: k, o: v.o, h: v.h, l: v.l, c: v.c, v: v.v || 0, n: 1 });
    else { d.h = Math.max(d.h, v.h); d.l = Math.min(d.l, v.l); d.c = v.c; d.v += v.v || 0; d.n++; }
  }
  return [...m.values()].sort((a, b) => a.t - b.t);
}

/** ATR simple de N velas como fracción del último cierre. */
export function atrPct(velas, n = 14) {
  if (velas.length < n + 1) return null;
  const tr = [];
  for (let i = velas.length - n; i < velas.length; i++) {
    const v = velas[i], pc = velas[i - 1].c;
    tr.push(Math.max(v.h - v.l, Math.abs(v.h - pc), Math.abs(v.l - pc)));
  }
  return media(tr) / velas[velas.length - 1].c;
}

export function caidaMaxima(velas) {
  let pico = velas[0], peor = { caida: 0, desde: null, hasta: null };
  for (const v of velas) {
    if (v.c > pico.c) pico = v;
    const d = v.c / pico.c - 1;
    if (d < peor.caida) peor = { caida: d, desde: pico.t, hasta: v.t };
  }
  return peor;
}

function horaEn(t, zona, cache) {
  if (zona === 'UTC') return new Date(t).getUTCHours();
  const fmt = cache.fmt ?? (cache.fmt = new Intl.DateTimeFormat('en-US', { timeZone: zona, hour: 'numeric', hourCycle: 'h23' }));
  return Number(fmt.formatToParts(new Date(t)).find((p) => p.type === 'hour').value) % 24;
}

export function resumir(velasTodas, { ms, dias = 60, zona = 'America/Mexico_City', fuente = '' } = {}) {
  if (!velasTodas.length) throw new Error('no hay velas guardadas para ese símbolo e intervalo: corre primero "bajar"');
  const ultima = velasTodas[velasTodas.length - 1];
  const velas = velasTodas.filter((v) => v.t > ultima.t - dias * DIA);
  const cambio = (k) => {
    const lim = ultima.t - k * DIA;
    let ref = null;
    for (const v of velasTodas) { if (v.t <= lim) ref = v; else break; }
    return ref ? ultima.c / ref.c - 1 : null;
  };
  const diasTodos = agruparDias(velas);
  const nMed = percentil(diasTodos.map((d) => d.n), 0.5);
  const diasOk = diasTodos.filter((d) => d.n >= 0.8 * nMed); // días incompletos (el de hoy) no cuentan para rangos
  const rangos = diasOk.map((d) => (d.h - d.l) / d.o);
  const retDias = [];
  for (let i = 1; i < diasOk.length; i++) retDias.push({ t: diasOk[i].t, r: diasOk[i].c / diasOk[i - 1].c - 1, rango: (diasOk[i].h - diasOk[i].l) / diasOk[i].o });
  const semana = Array.from({ length: 7 }, (_, w) => {
    const g = retDias.filter((d) => new Date(d.t).getUTCDay() === w);
    return { dia: w, n: g.length, ret: media(g.map((d) => d.r)), alza: g.length ? g.filter((d) => d.r > 0).length / g.length : null, rango: media(g.map((d) => d.rango)) };
  });
  const porHora = [];
  if (ms < DIA) {
    const cache = {};
    const volMedio = media(velas.map((v) => v.v || 0)) || 0;
    const g = new Map();
    for (const v of velas) {
      const h = new Date(v.t).getUTCHours();
      if (!g.has(h)) g.set(h, { hora: h, n: 0, rango: 0, ret: 0, alza: 0, vol: 0, locales: new Map() });
      const x = g.get(h);
      x.n++; x.rango += (v.h - v.l) / v.o; x.ret += v.c / v.o - 1; x.alza += v.c > v.o ? 1 : 0; x.vol += v.v || 0;
      const hl = horaEn(v.t, zona, cache);
      x.locales.set(hl, (x.locales.get(hl) ?? 0) + 1);
    }
    for (const x of [...g.values()].sort((a, b) => a.hora - b.hora)) {
      const local = [...x.locales.entries()].sort((a, b) => b[1] - a[1])[0][0];
      porHora.push({ hora: x.hora, horaLocal: local, n: x.n, rango: x.rango / x.n, ret: x.ret / x.n, alza: x.alza / x.n, volRel: volMedio > 0 ? x.vol / x.n / volMedio : null });
    }
  }
  const ts = velas.map((v) => v.t);
  const huecos = detectarHuecos(ts, ms, umbralHueco(fuente, ms));
  return {
    velas: velas.length, primera: velas[0].t, ultima: ultima.t, precio: ultima.c,
    cambio: { d1: cambio(1), d7: cambio(7), d30: cambio(30) },
    atrVela: atrPct(velas), atrDiario: atrPct(diasOk),
    rangoDiario: { p50: percentil(rangos, 0.5), p80: percentil(rangos, 0.8), p95: percentil(rangos, 0.95) },
    diasAlza: retDias.length ? retDias.filter((d) => d.r > 0).length / retDias.length : null, diasContados: retDias.length,
    caida: caidaMaxima(velas), semana, porHora,
    mayores: [...retDias].sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 5),
    huecos: { cantidad: huecos.length, velas: huecos.reduce((a, b) => a + b.faltan, 0), mayor: huecos.sort((a, b) => b.faltan - a.faltan)[0] ?? null },
  };
}

const DIAS_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function textoResumen(r, { simbolo, fuente, intervalo, dias, zona = 'America/Mexico_City' }) {
  const L = [];
  const zl = zona === 'America/Mexico_City' ? 'CDMX' : zona;
  L.push(`${simbolo} · ${fuente} · velas de ${intervalo} · ${r.velas} velas (${dias} días) · ${fecha(r.primera)} → ${fecha(r.ultima)} UTC`);
  L.push(`Último precio: ${+r.precio.toPrecision(7)} = cierre de la vela que abrió ${fecha(r.ultima)} UTC. Cita esa fecha: no es precio en vivo.`);
  L.push(`Cambio: 1 d ${pct(r.cambio.d1)} · 7 d ${pct(r.cambio.d7)} · 30 d ${pct(r.cambio.d30)}`);
  L.push(`Volatilidad: ATR14 por vela ${pctSin(r.atrVela)} · ATR14 diario ${pctSin(r.atrDiario)} · rango diario p50 ${pctSin(r.rangoDiario.p50)} · p80 ${pctSin(r.rangoDiario.p80)} · p95 ${pctSin(r.rangoDiario.p95)}`);
  L.push(`Días que cerraron arriba del anterior: ${pctSin(r.diasAlza, 0)} de ${r.diasContados} · caída máxima ${pct(r.caida.caida)}${r.caida.desde ? ` (${fecha(r.caida.desde, false)} → ${fecha(r.caida.hasta, false)})` : ''}`);
  L.push('Por día de la semana (días UTC): retorno medio · % al alza · rango medio');
  for (const w of [1, 2, 3, 4, 5, 6, 0]) {
    const s = r.semana[w];
    if (s.n) L.push(`  ${DIAS_SEMANA[w]}  ${pct(s.ret).padStart(7)}  ${pctSin(s.alza, 0).padStart(4)}  ${pctSin(s.rango).padStart(6)}  (${s.n} días)`);
  }
  if (r.porHora.length) {
    L.push(`Por hora (UTC / ${zl}): rango medio · retorno medio · % velas al alza · volumen relativo`);
    for (const h of r.porHora) L.push(`  ${String(h.hora).padStart(2, '0')} / ${String(h.horaLocal).padStart(2, '0')}  ${pctSin(h.rango, 3).padStart(7)}  ${pct(h.ret, 3).padStart(8)}  ${pctSin(h.alza, 0).padStart(4)}  ${h.volRel === null ? '—' : h.volRel.toFixed(2)}`);
  }
  L.push(`Movimientos diarios más grandes: ${r.mayores.map((m) => `${fecha(m.t, false)} ${pct(m.r, 1)}`).join(' · ') || '—'}`);
  L.push(r.huecos.cantidad ? `Huecos en los datos: ${r.huecos.cantidad} (${r.huecos.velas} velas); el mayor desde ${fecha(r.huecos.mayor.desde)} (${r.huecos.mayor.faltan} velas)` : 'Huecos en los datos: ninguno');
  L.push('Describe el pasado de estos datos; no predice. No es recomendación.');
  return L.join('\n');
}

// ------------------------------------------------------------------ backtest

export function sma(valores, n) {
  const out = new Array(valores.length).fill(null);
  let s = 0;
  for (let i = 0; i < valores.length; i++) {
    s += valores[i];
    if (i >= n) s -= valores[i - n];
    if (i >= n - 1) out[i] = s / n;
  }
  return out;
}

/** Señal de entrada para abrir en la vela i (decide solo con velas anteriores). */
function armarSenal(velas, o) {
  const lados = (x) => (o.lado === 'ambos' || o.lado === x ? x : null);
  if (o.regla === 'hora-fija') {
    if (o.lado === 'ambos') throw new Error('hora-fija necesita --lado compra o --lado venta');
    if (!Number.isFinite(o.hora)) throw new Error('hora-fija necesita --hora HH (0–23)');
    const cache = {}, zona = o.zona || 'UTC';
    return (i) => (horaEn(velas[i].t, zona, cache) === o.hora && new Date(velas[i].t).getUTCMinutes() === 0 ? o.lado : null);
  }
  if (o.regla === 'ruptura-rango') {
    const n = o.rango ?? 24;
    return (i) => {
      if (i - 1 - n < 0) return null;
      let max = -Infinity, min = Infinity;
      for (let k = i - 1 - n; k < i - 1; k++) { max = Math.max(max, velas[k].h); min = Math.min(min, velas[k].l); }
      const c = velas[i - 1].c;
      return c > max ? lados('compra') : c < min ? lados('venta') : null;
    };
  }
  if (o.regla === 'cruce-medias') {
    const cierres = velas.map((v) => v.c);
    const r = sma(cierres, o.rapida ?? 20), l = sma(cierres, o.lenta ?? 50);
    return (i) => {
      if (i < 2 || r[i - 2] === null || l[i - 2] === null) return null;
      if (r[i - 1] > l[i - 1] && r[i - 2] <= l[i - 2]) return lados('compra');
      if (r[i - 1] < l[i - 1] && r[i - 2] >= l[i - 2]) return lados('venta');
      return null;
    };
  }
  throw new Error(`regla desconocida: ${o.regla} (usa hora-fija, ruptura-rango o cruce-medias)`);
}

/**
 * Backtest vela por vela. Entra en la apertura de la vela de la señal; en cada vela revisa primero el stop y
 * luego la meta (si la vela toca ambos, cuenta como stop). Si abre más allá del stop, sale en la apertura.
 * Costos: comisión + deslizamiento por lado (en %), y funding de futuros si se da la lista.
 */
export function backtest(velas, o) {
  const sl = Number(o.sl) / 100, tp = Number(o.tp) / 100;
  if (!(sl > 0 && tp > 0)) throw new Error('--sl y --tp deben ser porcentajes mayores que 0');
  const ms = o.ms, plazo = o.plazo ?? 24, lado = o.lado ?? 'compra';
  const costo = (2 * ((o.comision ?? 0.1) + (o.deslizamiento ?? 0))) / 100;
  const senal = armarSenal(velas, { ...o, lado });
  const funding = o.funding ?? null;
  const corte = Math.floor(velas.length * 0.7);
  const ops = [];
  for (let i = 1; i < velas.length; i++) {
    const dir = senal(i);
    if (!dir) continue;
    const largo = dir === 'compra';
    const e = velas[i].o;
    const pS = largo ? e * (1 - sl) : e * (1 + sl), pM = largo ? e * (1 + tp) : e * (1 - tp);
    let salida = null, j = i, motivo = 'plazo';
    for (; j < velas.length && j < i + plazo; j++) {
      const v = velas[j];
      if (largo ? v.l <= pS : v.h >= pS) { salida = largo ? Math.min(v.o, pS) : Math.max(v.o, pS); motivo = 'stop'; break; }
      if (largo ? v.h >= pM : v.l <= pM) { salida = pM; motivo = 'meta'; break; }
    }
    if (salida === null) { j = Math.min(j, velas.length) - 1; salida = velas[j].c; if (j === velas.length - 1 && j < i + plazo - 1) motivo = 'fin de datos'; }
    let fund = 0;
    if (funding) { const t0 = velas[i].t, t1 = velas[j].t + ms; for (const f of funding) if (f.t > t0 && f.t < t1) fund += f.tasa; } // cobros mientras la posición estuvo abierta
    const bruto = largo ? salida / e - 1 : 1 - salida / e;
    const neto = bruto - costo - (largo ? fund : -fund);
    ops.push({ t: velas[i].t, lado: dir, entrada: e, salida, motivo, bruto, neto, funding: fund, R: neto / sl, dentro: i < corte });
    i = j; // una posición a la vez; la siguiente señal se busca después de la salida
  }
  const stats = (lista) => {
    if (!lista.length) return { operaciones: 0 };
    // riesgo = 1 por operación → pnl, racha y caída quedan en R (reusa estadisticas de riesgo.mjs)
    const r = estadisticas(lista.map((x) => ({ lado: 'compra', entrada: 1, stop: 1 - sl, salida: 1 + x.neto, cantidad: 1 / sl })));
    return { ...r, metas: lista.filter((x) => x.motivo === 'meta').length, stops: lista.filter((x) => x.motivo === 'stop').length };
  };
  const R = tp / sl;
  return {
    R: +R.toFixed(3), equilibrio: 1 / (1 + R), costoPorOperacionR: +(costo / sl).toFixed(3), corte: velas[corte]?.t ?? null,
    total: stats(ops), dentro: stats(ops.filter((x) => x.dentro)), fuera: stats(ops.filter((x) => !x.dentro)), operaciones: ops,
  };
}

export function veredictoBacktest(b) {
  const { total, dentro, fuera, equilibrio } = b;
  const L = [];
  if (!total.operaciones) return ['Ninguna operación: la regla no disparó con estos datos.'];
  const acierto = total.tasaAcierto;
  const base = total.rPromedio <= 0 ? 'Sin ventaja después de costos' : acierto > equilibrio ? 'Ventaja histórica positiva' : 'Expectativa positiva, pero con acierto bajo el equilibrio (depende de pocas ganancias grandes)';
  const c = b.costoPorOperacionR, eqCostos = (1 + c) / (1 + b.R); // gana R − c, pierde 1 + c
  L.push(`${base}: acierto ${pctSin(acierto, 1)} contra equilibrio ${pctSin(equilibrio, 1)} (1/(1+R), R ${b.R}) o ${pctSin(eqCostos, 1)} con costos; expectativa ${total.rPromedio} R por operación ya con costos.`);
  if (total.rPromedio <= 0 && acierto > equilibrio) L.push('El acierto supera el equilibrio sin costos, pero costos y salidas por plazo (ganancias menores que R) se comen la ventaja: manda la expectativa, no el acierto.');
  if (total.operaciones < 30) L.push(`OJO: solo ${total.operaciones} operaciones (< 30): es ruido, no evidencia.`);
  else if ((dentro.operaciones ?? 0) < 30 || (fuera.operaciones ?? 0) < 30) L.push('OJO: algún tramo tiene menos de 30 operaciones; ese tramo no prueba nada por sí solo.');
  if (dentro.operaciones && fuera.operaciones) {
    const signo = Math.sign(dentro.rPromedio) !== Math.sign(fuera.rPromedio);
    const brecha = Math.abs(dentro.tasaAcierto - fuera.tasaAcierto) > 0.1;
    if (signo || brecha) L.push(`OJO: fuera de muestra no confirma (expectativa ${dentro.rPromedio} R dentro vs ${fuera.rPromedio} R fuera; acierto ${pctSin(dentro.tasaAcierto, 0)} vs ${pctSin(fuera.tasaAcierto, 0)}): probable sobreajuste o cambio de régimen.`);
    else L.push('Fuera de muestra va en la misma dirección que dentro de muestra.');
  } else if (!fuera.operaciones) L.push('OJO: no hubo operaciones en el 30% final: no hay prueba fuera de muestra.');
  L.push('Es historia, no promesa: el mercado cambia y los costos reales pueden ser mayores.');
  return L;
}

// ------------------------------------------------------------------ correlación

export function pearson(x, y) {
  const n = x.length;
  if (n < 3) return null;
  const mx = media(x), my = media(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const a = x[i] - mx, b = y[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}

/** Correlación de retornos logarítmicos alineando por vela (días UTC en 1d). series: {nombre: velas[]} */
export function correlacion(series, ms) {
  const nombres = Object.keys(series);
  const mapas = Object.fromEntries(nombres.map((n) => [n, new Map(series[n].map((v) => [Math.floor(v.t / ms), v.c]))]));
  const matriz = nombres.map((a) => nombres.map((b) => {
    const comunes = [...mapas[a].keys()].filter((k) => mapas[b].has(k)).sort((p, q) => p - q);
    const ra = [], rb = [];
    for (let i = 1; i < comunes.length; i++) {
      ra.push(Math.log(mapas[a].get(comunes[i]) / mapas[a].get(comunes[i - 1])));
      rb.push(Math.log(mapas[b].get(comunes[i]) / mapas[b].get(comunes[i - 1])));
    }
    return { r: pearson(ra, rb), n: ra.length };
  }));
  return { nombres, matriz };
}

// ------------------------------------------------------------------ línea de comandos

const BANDERAS = new Set(['json', 'ayuda', 'funding']);
export function leerArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) { o._.push(argv[i]); continue; }
    const k = argv[i].slice(2);
    o[k] = BANDERAS.has(k) ? true : argv[++i];
  }
  return o;
}

const num = (v, d) => (v === undefined ? d : Number(v));

async function principal(argv) {
  const a = leerArgs(argv);
  const cmd = a._[0];
  if (a.ayuda || !cmd) { console.log(AYUDA); return a.ayuda ? 0 : 1; }
  const ruta = a.db ?? rutaPorDefecto();
  const db = await abrirDb(ruta);
  const salida = (obj, texto) => console.log(a.json ? JSON.stringify(obj, null, 2) : texto());
  const aviso = (m) => console.error(`aviso: ${m}`);
  try {
    if (cmd === 'bajar') {
      const r = await bajar(db, { simbolo: a.simbolo, intervalo: a.intervalo, desde: aMs(a.desde, 'desde'), hasta: aMs(a.hasta, 'hasta'), fuente: a.fuente, funding: a.funding, aviso });
      salida(r, () => `${r.simbolo} ${r.intervalo} (${r.fuente}): ${r.nuevas} velas guardadas en ${r.paginas} páginas, ${r.segundos} s${r.funding ? ` · funding: ${r.funding.nuevas} tasas nuevas` : ''}${r.rangos ? '' : ' (ya estaba al día)'}`);
    } else if (cmd === 'actualizar') {
      const r = await actualizar(db, { simbolo: a.simbolo, aviso });
      salida(r, () => (r.length ? r.map((s) => `${s.simbolo} ${s.intervalo} (${s.fuente}): ${s.error ? `ERROR ${s.error}` : `${s.nuevas} nuevas`}`).join('\n') : 'No hay series guardadas: usa "bajar" primero.'));
    } else if (cmd === 'estado') {
      const r = estado(db, ruta);
      salida(r, () => [
        `Base: ${r.ruta} · ${(r.bytes / 1048576).toFixed(1)} MB · ${r.series.length} series`,
        ...r.series.map((s) => `  ${s.simbolo} ${s.intervalo} (${s.fuente}): ${s.filas} filas · ${fecha(s.primera)} → ${fecha(s.ultima)} UTC${s.huecos === null ? '' : s.huecos ? ` · ${s.huecos} huecos (${s.velasFaltantes} velas)` : ' · sin huecos'} · actualizado ${fecha(s.actualizado)}`),
      ].join('\n'));
    } else if (cmd === 'exportar') {
      const v = leerVelas(db, { simbolo: a.simbolo, intervalo: a.intervalo, fuente: a.fuente, desde: aMs(a.desde, 'desde'), hasta: aMs(a.hasta, 'hasta') });
      if (!v.length) throw new Error('no hay velas guardadas para eso: corre primero "bajar"');
      if (a.csv) { fs.writeFileSync(a.csv, aCsv(v)); console.log(`${v.length} velas → ${a.csv} (${fecha(v[0].t)} → ${fecha(v[v.length - 1].t)} UTC)`); }
      else if (a.json) console.log(JSON.stringify(v));
      else process.stdout.write(aCsv(v));
    } else if (cmd === 'resumen') {
      const f = a.fuente && a.fuente !== 'auto' ? a.fuente : fuenteGuardada(db, a.simbolo, a.intervalo);
      const dias = num(a.dias, 60), zona = a.zona ?? 'America/Mexico_City';
      const v = leerVelas(db, { simbolo: a.simbolo, intervalo: a.intervalo, fuente: f });
      const r = resumir(v, { ms: MS[a.intervalo], dias, zona, fuente: f });
      salida({ simbolo: a.simbolo, fuente: f, intervalo: a.intervalo, ...r }, () => textoResumen(r, { simbolo: a.simbolo, fuente: f, intervalo: a.intervalo, dias, zona }));
    } else if (cmd === 'backtest') {
      const f = a.fuente && a.fuente !== 'auto' ? a.fuente : fuenteGuardada(db, a.simbolo, a.intervalo);
      let v = leerVelas(db, { simbolo: a.simbolo, intervalo: a.intervalo, fuente: f });
      if (a.dias) v = v.filter((x) => x.t > v[v.length - 1].t - Number(a.dias) * DIA);
      if (v.length < 100) throw new Error(`solo ${v.length} velas guardadas: baja más historia primero`);
      let funding = null;
      if (a.funding) {
        if (f !== 'binance-futuros') throw new Error('--funding solo aplica a series de binance-futuros');
        funding = leerFunding(db, a.simbolo);
        if (!funding.length) throw new Error('no hay funding guardado: corre bajar con --fuente binance-futuros --funding');
      }
      const o = { ms: MS[a.intervalo], regla: a.regla, sl: a.sl, tp: a.tp, plazo: num(a.plazo, 24), lado: a.lado ?? 'compra', comision: num(a.comision, 0.1), deslizamiento: num(a.deslizamiento, 0), hora: num(a.hora), zona: a.zona, rango: num(a.rango, 24), rapida: num(a.rapida, 20), lenta: num(a.lenta, 50), funding };
      const b = backtest(v, o);
      const ver = veredictoBacktest(b);
      const linea = (nombre, s) => (s.operaciones ? `${nombre}: ${s.operaciones} ops · acierto ${pctSin(s.tasaAcierto, 1)} · expectativa ${s.rPromedio} R · factor de ganancia ${s.factorGanancia ?? '—'} · caída máx ${s.caidaMaxima} R · peor racha ${s.peorRacha} · metas ${s.metas} / stops ${s.stops}` : `${nombre}: 0 operaciones`);
      salida({ simbolo: a.simbolo, fuente: f, intervalo: a.intervalo, velas: v.length, desde: v[0].t, hasta: v[v.length - 1].t, ...b, operaciones: b.operaciones.length, ultimas: b.operaciones.slice(-10), veredicto: ver }, () => [
        `${a.simbolo} ${a.intervalo} (${f}) · ${v.length} velas ${fecha(v[0].t, false)} → ${fecha(v[v.length - 1].t)} UTC · regla ${o.regla} · lado ${o.lado} · SL ${o.sl}% TP ${o.tp}% · plazo ${o.plazo} velas`,
        `Costos: comisión ${o.comision}% + deslizamiento ${o.deslizamiento}% por lado = ${b.costoPorOperacionR} R por operación${funding ? ' · funding incluido' : ''}`,
        linea('Total', b.total),
        linea(`Dentro de muestra (70%, hasta ${fecha(b.corte, false)})`, b.dentro),
        linea('Fuera de muestra (30% final)', b.fuera),
        '', ...ver.map((x) => `VEREDICTO: ${x}`),
      ].join('\n'));
    } else if (cmd === 'correlacion') {
      const intervalo = a.intervalo ?? '1d', dias = num(a.dias, 180);
      const nombres = String(a.simbolos ?? '').split(',').map((s) => s.trim()).filter(Boolean);
      if (nombres.length < 2) throw new Error('usa --simbolos A,B (al menos dos)');
      const series = {};
      for (const n of nombres) {
        const v = leerVelas(db, { simbolo: n, intervalo });
        if (!v.length) throw new Error(`no hay velas de ${n} ${intervalo}: corre "bajar --simbolo ${n} --intervalo ${intervalo}"`);
        series[n] = v.filter((x) => x.t > v[v.length - 1].t - dias * DIA);
      }
      const r = correlacion(series, MS[intervalo]);
      salida(r, () => [
        `Correlación de retornos (${intervalo}, últimos ${dias} días; n = pares de retornos alineados)`,
        `${''.padEnd(12)}${r.nombres.map((x) => x.slice(0, 10).padStart(11)).join('')}`,
        ...r.nombres.map((x, i) => `${x.slice(0, 11).padEnd(12)}${r.matriz[i].map((c) => (c.r === null ? '—' : c.r.toFixed(2)).padStart(11)).join('')}`),
        `n mínimo: ${Math.min(...r.matriz.flat().map((c) => c.n))}. Correlación pasada; cambia en crisis.`,
      ].join('\n'));
    } else { console.log(AYUDA); return 1; }
    return 0;
  } finally { db.close(); }
}

const esPrincipal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (esPrincipal) {
  try { process.exitCode = await principal(process.argv.slice(2)); } catch (e) { console.error(`mercado.mjs: ${e.message}`); process.exitCode = 1; }
}
