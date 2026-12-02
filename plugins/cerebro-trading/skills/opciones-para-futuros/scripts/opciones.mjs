#!/usr/bin/env node
// Leer el mercado de opciones de Deribit para decidir trades de futuros. Solo lectura, API pública, sin llaves.
//
//   node opciones.mjs resumen --moneda BTC [--vencimiento 27DEC26] [--json]
//   node opciones.mjs movimiento --precio 60000 --iv 55 --dias 1 [--json]          (sin red)
//   node opciones.mjs stop --precio 60000 --stop 61050 --iv 55 --dias 1 [--json]   (sin red)
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const AYUDA = `Uso:
  node opciones.mjs resumen --moneda BTC|ETH [--vencimiento 27DEC26] [--json]
  node opciones.mjs movimiento --precio N --iv PCT --dias N [--json]
  node opciones.mjs stop --precio N --stop N --iv PCT --dias N [--json]`;

const BASE = 'https://www.deribit.com/api/v2';
const FUENTE = 'Deribit, API pública';
const TIEMPO_MAX_MS = 15000;

const num = (v, nombre, d) => {
  if (v === undefined || v === '') { if (d !== undefined) return d; throw new Error(`falta --${nombre}`); }
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`--${nombre} debe ser un número mayor que 0`);
  return n;
};

// ---------- Funciones puras (se prueban sin red) ----------

/** Movimiento esperado (1 desviación estándar) = precio × IV × raíz(días/365). iv en %, p. ej. 55. */
export function movimientoEsperado({ precio, iv, dias }) {
  precio = num(precio, 'precio'); iv = num(iv, 'iv'); dias = num(dias, 'dias');
  const sigma = (iv / 100) * Math.sqrt(dias / 365);
  return { usd: +(precio * sigma).toFixed(2), pct: +(sigma * 100).toFixed(3), arriba: +(precio * (1 + sigma)).toFixed(2), abajo: +(precio * (1 - sigma)).toFixed(2) };
}

/** Distribución normal acumulada (aproximación de Abramowitz y Stegun 7.1.26, error < 1e-7). */
export function normalAcumulada(z) {
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/**
 * Probabilidad de que el precio TOQUE un nivel en el plazo, suponiendo movimiento log-normal sin tendencia
 * (principio de reflexión: P = 2 × (1 − N(d/σ))). Es una aproximación: las colas reales son más gordas.
 */
export function probabilidadTocar({ precio, stop, iv, dias }) {
  precio = num(precio, 'precio'); stop = num(stop, 'stop'); iv = num(iv, 'iv'); dias = num(dias, 'dias');
  if (precio === stop) throw new Error('el stop no puede ser igual al precio');
  const sigma = (iv / 100) * Math.sqrt(dias / 365);
  const mov = precio * sigma;
  const distancia = Math.abs(stop - precio);
  const z = Math.abs(Math.log(stop / precio)) / sigma;
  const p = Math.min(1, 2 * (1 - normalAcumulada(z)));
  return { distanciaUsd: +distancia.toFixed(2), distanciaPct: +((distancia / precio) * 100).toFixed(3), movimientoUsd: +mov.toFixed(2), enMovimientos: +(distancia / mov).toFixed(2), probabilidad: +p.toFixed(3) };
}

/** BTC-27DEC26-60000-C → { vencimiento: '27DEC26', strike: 60000, tipo: 'call' }. Strikes con decimales usan "d" (0d5). */
export function parsearInstrumento(nombre) {
  const m = /^([A-Z0-9_]+)-(\d{1,2}[A-Z]{3}\d{2})-([0-9d.]+)-([CP])$/.exec(String(nombre));
  if (!m) return null;
  return { moneda: m[1], vencimiento: m[2], strike: Number(m[3].replace('d', '.')), tipo: m[4] === 'C' ? 'call' : 'put' };
}

/** Proporción put/call por interés abierto y por volumen. opciones: [{ tipo, oi, volumen }]. null si no hay calls. */
export function putCall(opciones) {
  let oiC = 0, oiP = 0, vC = 0, vP = 0;
  for (const o of opciones) {
    if (o.tipo === 'call') { oiC += o.oi || 0; vC += o.volumen || 0; } else if (o.tipo === 'put') { oiP += o.oi || 0; vP += o.volumen || 0; }
  }
  return {
    oiCalls: +oiC.toFixed(2), oiPuts: +oiP.toFixed(2), volCalls: +vC.toFixed(2), volPuts: +vP.toFixed(2),
    porInteresAbierto: oiC > 0 ? +(oiP / oiC).toFixed(3) : null, porVolumen: vC > 0 ? +(vP / vC).toFixed(3) : null,
  };
}

/**
 * Max pain: el precio de liquidación (entre los strikes listados) donde las opciones de un vencimiento pagarían
 * menos en total a sus compradores. pago(S) = Σ oi_call·max(0, S−K) + Σ oi_put·max(0, K−S).
 */
export function maxPain(opciones) {
  const strikes = [...new Set(opciones.map((o) => o.strike))].sort((a, b) => a - b);
  if (!strikes.length) return null;
  let mejor = null;
  for (const S of strikes) {
    let pago = 0;
    for (const o of opciones) pago += (o.oi || 0) * (o.tipo === 'call' ? Math.max(0, S - o.strike) : Math.max(0, o.strike - S));
    if (!mejor || pago < mejor.pago) mejor = { strike: S, pago };
  }
  return { strike: mejor.strike, pagoTotal: +mejor.pago.toFixed(2), strikeMin: strikes[0], strikeMax: strikes[strikes.length - 1] };
}

/** Los n strikes con más interés abierto de un tipo (call o put). */
export function topStrikes(opciones, tipo, n = 5) {
  const porStrike = new Map();
  for (const o of opciones) if (o.tipo === tipo) porStrike.set(o.strike, (porStrike.get(o.strike) || 0) + (o.oi || 0));
  return [...porStrike].map(([strike, oi]) => ({ strike, oi: +oi.toFixed(2) })).sort((a, b) => b.oi - a.oi || a.strike - b.strike).slice(0, n);
}

/**
 * Skew simple: IV promedio de puts con strike ~distancia abajo del precio contra calls ~distancia arriba
 * (ventana ± tolerancia). diferencia > 0 = la protección a la baja (puts) cuesta más que las calls al alza.
 */
export function skewSimple(opciones, precio, distancia = 0.10, tolerancia = 0.03) {
  const prom = (a) => (a.length ? a.reduce((s, o) => s + o.iv, 0) / a.length : null);
  const dentro = (k, centro) => Math.abs(k / precio - centro) <= tolerancia;
  const puts = opciones.filter((o) => o.tipo === 'put' && o.iv > 0 && dentro(o.strike, 1 - distancia));
  const calls = opciones.filter((o) => o.tipo === 'call' && o.iv > 0 && dentro(o.strike, 1 + distancia));
  const ivPuts = prom(puts), ivCalls = prom(calls);
  return {
    metodo: `IV promedio de puts ~${distancia * 100}% abajo contra calls ~${distancia * 100}% arriba del precio (ventana ±${tolerancia * 100}%)`,
    ivPuts: ivPuts === null ? null : +ivPuts.toFixed(2), ivCalls: ivCalls === null ? null : +ivCalls.toFixed(2),
    diferencia: ivPuts === null || ivCalls === null ? null : +(ivPuts - ivCalls).toFixed(2), nPuts: puts.length, nCalls: calls.length,
  };
}

/** IV "at the money": promedio de call y put del strike más cercano al precio. */
export function ivAtm(opciones, precio) {
  if (!opciones.length) return null;
  const k = opciones.reduce((m, o) => (Math.abs(o.strike - precio) < Math.abs(m - precio) ? o.strike : m), opciones[0].strike);
  const a = opciones.filter((o) => o.strike === k && o.iv > 0);
  return a.length ? { strike: k, iv: +(a.reduce((s, o) => s + o.iv, 0) / a.length).toFixed(2) } : null;
}

/** Agrupa por vencimiento: [{ vencimiento, expiracion (ms), oiCalls, oiPuts, oiTotal }], del más cercano al más lejano. */
export function vencimientos(opciones) {
  const g = new Map();
  for (const o of opciones) {
    const v = g.get(o.vencimiento) || { vencimiento: o.vencimiento, expiracion: o.expiracion ?? null, oiCalls: 0, oiPuts: 0 };
    if (o.tipo === 'call') v.oiCalls += o.oi || 0; else v.oiPuts += o.oi || 0;
    if (o.expiracion) v.expiracion = o.expiracion;
    g.set(o.vencimiento, v);
  }
  return [...g.values()].map((v) => ({ ...v, oiCalls: +v.oiCalls.toFixed(2), oiPuts: +v.oiPuts.toFixed(2), oiTotal: +(v.oiCalls + v.oiPuts).toFixed(2) }))
    .sort((a, b) => (a.expiracion ?? 0) - (b.expiracion ?? 0));
}

/**
 * Vencimiento por omisión: el de más interés abierto entre los que vencen en los próximos `ventanaDias` días.
 * Si no hay ninguno en la ventana, el de más interés abierto en total.
 */
export function elegirVencimiento(lista, ahora, ventanaDias = 40) {
  const futuros = lista.filter((v) => v.expiracion > ahora);
  const cerca = futuros.filter((v) => v.expiracion - ahora <= ventanaDias * 86400000);
  const base = cerca.length ? cerca : futuros;
  return base.reduce((m, v) => (!m || v.oiTotal > m.oiTotal ? v : m), null);
}

/** Vencimiento más cercano con interés abierto relevante (≥ minFraccion del total). */
export function vencimientoCercanoRelevante(lista, ahora, minFraccion = 0.05) {
  const total = lista.reduce((s, v) => s + v.oiTotal, 0);
  return lista.find((v) => v.expiracion > ahora && v.oiTotal >= total * minFraccion) || null;
}

// ---------- Red ----------

async function pedir(metodo, params) {
  const url = `${BASE}/${metodo}?${new URLSearchParams(params)}`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIEMPO_MAX_MS);
  let res;
  try {
    res = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? `Deribit no respondió en ${TIEMPO_MAX_MS / 1000} s (${metodo}). Revisa tu internet e intenta de nuevo.` : `no se pudo conectar con Deribit (${metodo}): ${e.cause?.code || e.message}. Revisa tu internet.`);
  } finally { clearTimeout(t); }
  let cuerpo;
  try { cuerpo = await res.json(); } catch { throw new Error(`Deribit respondió algo que no es JSON (${metodo}, HTTP ${res.status}).`); }
  if (cuerpo.error) throw new Error(`Deribit devolvió error en ${metodo}: ${cuerpo.error.message} (código ${cuerpo.error.code}).`);
  if (!res.ok) throw new Error(`Deribit respondió HTTP ${res.status} en ${metodo}.`);
  return cuerpo.result;
}

const utc = (ms) => (ms ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '—');

async function resumen({ moneda = 'BTC', vencimiento }) {
  moneda = String(moneda).toUpperCase();
  if (!['BTC', 'ETH'].includes(moneda)) throw new Error('--moneda debe ser BTC o ETH');
  const ahora = Date.now();
  const [indice, libro, instrumentos, dvol] = await Promise.all([
    pedir('public/get_index_price', { index_name: `${moneda.toLowerCase()}_usd` }),
    pedir('public/get_book_summary_by_currency', { currency: moneda, kind: 'option' }),
    pedir('public/get_instruments', { currency: moneda, kind: 'option' }),
    pedir('public/get_volatility_index_data', { currency: moneda, start_timestamp: ahora - 3 * 3600000, end_timestamp: ahora, resolution: '3600' }).catch(() => null),
  ]);
  const horaIndice = Date.now();
  const expiraciones = new Map(instrumentos.map((i) => [i.instrument_name, i.expiration_timestamp]));
  let horaLibro = 0;
  const opciones = [];
  for (const b of libro) {
    const p = parsearInstrumento(b.instrument_name);
    if (!p) continue;
    horaLibro = Math.max(horaLibro, b.creation_timestamp || 0);
    opciones.push({ ...p, oi: b.open_interest || 0, volumen: b.volume || 0, iv: b.mark_iv || 0, expiracion: expiraciones.get(b.instrument_name) ?? null });
  }
  if (!opciones.length) throw new Error('Deribit no devolvió opciones para esa moneda.');
  const precio = indice.index_price;
  const lista = vencimientos(opciones);
  let elegido;
  if (vencimiento) {
    elegido = lista.find((v) => v.vencimiento === String(vencimiento).toUpperCase());
    if (!elegido) throw new Error(`no hay opciones vigentes con vencimiento ${vencimiento}. Vencimientos: ${lista.map((v) => v.vencimiento).join(', ')}`);
  } else elegido = elegirVencimiento(lista, ahora);
  const delVenc = opciones.filter((o) => o.vencimiento === elegido.vencimiento);
  const cercano = vencimientoCercanoRelevante(lista, ahora);
  const ultimaVela = dvol?.data?.length ? dvol.data[dvol.data.length - 1] : null;
  const atm = ivAtm(delVenc, precio);
  const ivMov = ultimaVela ? ultimaVela[4] : atm?.iv;
  return {
    fuente: FUENTE, moneda, consultado: utc(ahora),
    precio: { indice: precio, nombre: `${moneda.toLowerCase()}_usd`, hora: utc(horaIndice) },
    dvol: ultimaVela ? { valor: ultimaVela[4], hora: utc(ultimaVela[0]), nota: 'vela de 1 h; DVOL = volatilidad implícita anualizada a 30 días' } : null,
    movimiento: ivMov ? {
      ivUsada: ivMov, origen: ultimaVela ? 'DVOL' : `IV at the money de ${elegido.vencimiento}`,
      unDia: movimientoEsperado({ precio, iv: ivMov, dias: 1 }), sieteDias: movimientoEsperado({ precio, iv: ivMov, dias: 7 }),
    } : null,
    horaLibro: utc(horaLibro),
    notaInteresAbierto: 'Deribit publica el interés abierto con 8 h de retraso; el volumen es de 24 h en BTC/ETH (incluye bloques reportados con retraso).',
    putCallTotal: putCall(opciones),
    putCallCercano: cercano ? { vencimiento: cercano.vencimiento, expira: utc(cercano.expiracion), ...putCall(opciones.filter((o) => o.vencimiento === cercano.vencimiento)) } : null,
    vencimientoElegido: { vencimiento: elegido.vencimiento, expira: utc(elegido.expiracion), oiTotal: elegido.oiTotal, porOmision: !vencimiento },
    maxPain: maxPain(delVenc),
    ivAtm: atm,
    topCalls: topStrikes(delVenc, 'call'), topPuts: topStrikes(delVenc, 'put'),
    skew: skewSimple(delVenc, precio),
    vencimientos: lista.filter((v) => v.expiracion > ahora).map((v) => ({ ...v, expira: utc(v.expiracion) })),
  };
}

const f = (n, d = 0) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }));

function imprimirResumen(r) {
  const m = r.moneda;
  console.log(`Opciones de ${m} en Deribit · fuente: ${r.fuente} · consultado ${r.consultado}`);
  console.log(`Precio del índice ${r.precio.nombre}: $${f(r.precio.indice, 2)} (${r.precio.hora})`);
  console.log(r.dvol ? `DVOL (volatilidad implícita a 30 días, anualizada): ${r.dvol.valor} (${r.dvol.hora})` : 'DVOL: no disponible en esta consulta.');
  if (r.movimiento) {
    const { unDia: a, sieteDias: b } = r.movimiento;
    console.log(`Movimiento esperado (1 desviación, ~68% de las veces queda dentro; usando ${r.movimiento.origen} ${r.movimiento.ivUsada}):`);
    console.log(`  1 día:  ±$${f(a.usd)} (±${a.pct}%) → $${f(a.abajo)} a $${f(a.arriba)}`);
    console.log(`  7 días: ±$${f(b.usd)} (±${b.pct}%) → $${f(b.abajo)} a $${f(b.arriba)}`);
  }
  console.log(`\nDatos del libro de opciones: ${r.horaLibro}. ${r.notaInteresAbierto}`);
  const pc = r.putCallTotal;
  console.log(`Put/call total: por interés abierto ${pc.porInteresAbierto ?? '—'} (puts ${f(pc.oiPuts)} ${m} / calls ${f(pc.oiCalls)} ${m}); por volumen 24 h ${pc.porVolumen ?? '—'}`);
  if (r.putCallCercano) {
    const c = r.putCallCercano;
    console.log(`Put/call del vencimiento cercano relevante ${c.vencimiento} (${c.expira}): por interés abierto ${c.porInteresAbierto ?? '—'}; por volumen 24 h ${c.porVolumen ?? '—'}`);
  }
  const v = r.vencimientoElegido;
  console.log(`\nVencimiento analizado: ${v.vencimiento} (${v.expira}), interés abierto ${f(v.oiTotal)} ${m}${v.porOmision ? ' — por omisión: el de más interés abierto en los próximos 40 días' : ''}`);
  if (r.maxPain) console.log(`Max pain: $${f(r.maxPain.strike)} (strikes listados de $${f(r.maxPain.strikeMin)} a $${f(r.maxPain.strikeMax)}). Hipótesis débil, no señal.`);
  if (r.ivAtm) console.log(`IV at the money (strike $${f(r.ivAtm.strike)}): ${r.ivAtm.iv}`);
  console.log(`Calls con más interés abierto: ${r.topCalls.map((x) => `$${f(x.strike)} (${f(x.oi)})`).join(', ')}`);
  console.log(`Puts con más interés abierto:  ${r.topPuts.map((x) => `$${f(x.strike)} (${f(x.oi)})`).join(', ')}`);
  const s = r.skew;
  if (s.diferencia === null) console.log(`Skew: sin datos suficientes (${s.nPuts} puts, ${s.nCalls} calls en la ventana). Método: ${s.metodo}.`);
  else console.log(`Skew: puts ${s.ivPuts} contra calls ${s.ivCalls} → diferencia ${s.diferencia > 0 ? '+' : ''}${s.diferencia} puntos (${s.diferencia > 0 ? 'se paga más protección a la baja' : s.diferencia < 0 ? 'se paga más por subidas' : 'parejo'}). Método: ${s.metodo}; ${s.nPuts} puts y ${s.nCalls} calls.`);
  console.log(`\nPróximos vencimientos (interés abierto en ${m}):`);
  for (const x of r.vencimientos) console.log(`  ${x.vencimiento.padEnd(8)} ${x.expira}  total ${f(x.oiTotal).padStart(8)}  (calls ${f(x.oiCalls)}, puts ${f(x.oiPuts)})`);
  console.log('\nEsto ajusta tamaño, stop y meta; no es por sí solo razón para entrar.');
}

function args(argv) { const o = {}; for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { const k = argv[i].slice(2); o[k] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; } return o; }

function esPrincipal() {
  if (!process.argv[1]) return false;
  const a = pathToFileURL(path.resolve(process.argv[1])).href, b = import.meta.url;
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

if (esPrincipal()) {
  const [cmd, ...resto] = process.argv.slice(2);
  const a = args(resto);
  try {
    if (cmd === 'resumen') {
      const r = await resumen({ moneda: a.moneda, vencimiento: a.vencimiento === true ? undefined : a.vencimiento });
      if (a.json) console.log(JSON.stringify(r, null, 2)); else imprimirResumen(r);
    } else if (cmd === 'movimiento') {
      const r = movimientoEsperado({ precio: a.precio, iv: a.iv, dias: a.dias });
      if (a.json) console.log(JSON.stringify({ ...r, metodo: 'precio × IV × raíz(días/365)' }, null, 2));
      else {
        console.log(`Movimiento esperado en ${a.dias} día(s) con IV ${a.iv}%: ±$${f(r.usd, 2)} (±${r.pct}%) → $${f(r.abajo, 2)} a $${f(r.arriba, 2)}.`);
        console.log('Es 1 desviación estándar: el mercado de opciones "espera" que ~68% de las veces el precio termine dentro. Las colas reales son más gordas.');
      }
    } else if (cmd === 'stop') {
      const r = probabilidadTocar({ precio: a.precio, stop: a.stop, iv: a.iv, dias: a.dias });
      if (a.json) console.log(JSON.stringify({ ...r, metodo: 'normal log sin tendencia, principio de reflexión (aproximación)' }, null, 2));
      else {
        console.log(`Stop a $${f(r.distanciaUsd, 2)} (${r.distanciaPct}%) del precio = ${r.enMovimientos} movimientos esperados de ${a.dias} día(s) (±$${f(r.movimientoUsd, 2)}).`);
        console.log(`Probabilidad aproximada de tocarlo en ${a.dias} día(s): ${(r.probabilidad * 100).toFixed(1)}%.`);
        console.log('Aproximación con distribución normal y sin tendencia: las colas reales son más gordas (los movimientos grandes pasan más seguido que en la normal), así que en stops lejanos la probabilidad real suele ser mayor. Tómalo como orden de magnitud, no como cifra exacta.');
        if (r.enMovimientos < 1) console.log('OJO: el stop está dentro del movimiento normal del plazo; es probable que el ruido lo toque.');
      }
    } else { console.log(AYUDA); process.exit(1); }
  } catch (e) { console.error(`opciones.mjs: ${e.message}`); process.exit(1); }
}
