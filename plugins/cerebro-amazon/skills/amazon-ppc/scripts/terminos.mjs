#!/usr/bin/env node
// Lee el reporte de términos de búsqueda de Sponsored Products (CSV exportado de Amazon Ads) y
// separa: términos que gastan sin vender (candidatos a negativo), términos que venden barato
// (candidatos a palabra exacta en campaña manual) y el resto. Sin red: todo en tu compu.
//
//   node terminos.mjs reporte.csv --acos-meta 25 [--clics-min 12] [--json]
//
// Detecta las columnas por nombre (inglés o español): término de búsqueda / Customer Search Term,
// clics / Clicks, gasto / Spend, ventas / 7 Day Total Sales, pedidos / 7 Day Total Orders.
import fs from 'node:fs';

const AYUDA = 'Uso: node terminos.mjs reporte.csv [--acos-meta 25] [--clics-min 12] [--json]';

/** CSV con comillas, comas o punto y coma, y BOM. */
export function leerCsv(texto) {
  texto = texto.replace(/^﻿/, '');
  // Separador: el que más aparece en la primera línea FUERA de comillas (un "b, c" no cuenta).
  const primera = (texto.split(/\r?\n/, 1)[0] ?? '').replace(/"[^"]*"/g, '');
  const sep = (primera.match(/;/g) || []).length > (primera.match(/,/g) || []).length ? ';' : ',';
  const filas = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); campo = '';
      if (fila.some((x) => x.trim() !== '')) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); if (fila.some((x) => x.trim() !== '')) filas.push(fila); }
  return filas;
}

const sinAcentos = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const COLUMNAS = {
  termino: [/customer search term/, /termino de busqueda/, /^search term/, /^termino/],
  clics: [/^clicks?$/, /^clics?$/],
  gasto: [/^spend$/, /^gasto/, /^cost$/, /^costo$/],
  ventas: [/total sales/, /^sales/, /^ventas/],
  pedidos: [/total orders/, /^orders/, /^pedidos/],
};

/** Número en formato "1,234.50", "$1.234,50", "12%"… */
export function numero(v) {
  let s = String(v ?? '').replace(/[^\d.,-]/g, '');
  if (!s) return 0;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export function analizar(filas, { acosMeta = 25, clicsMin = 12 } = {}) {
  if (filas.length < 2) throw new Error('el CSV no trae filas de datos');
  const cab = filas[0].map(sinAcentos);
  const idx = {};
  for (const [k, pats] of Object.entries(COLUMNAS)) {
    idx[k] = cab.findIndex((h) => pats.some((p) => p.test(h)));
  }
  const faltan = Object.entries(idx).filter(([, i]) => i < 0).map(([k]) => k);
  if (faltan.length) throw new Error(`no encontré las columnas: ${faltan.join(', ')} (cabeceras: ${filas[0].join(' | ')})`);
  // Un término puede aparecer en varias campañas: se suma.
  const mapa = new Map();
  for (const f of filas.slice(1)) {
    const t = String(f[idx.termino] ?? '').trim();
    if (!t) continue;
    const a = mapa.get(t) ?? { termino: t, clics: 0, gasto: 0, ventas: 0, pedidos: 0 };
    a.clics += numero(f[idx.clics]); a.gasto += numero(f[idx.gasto]); a.ventas += numero(f[idx.ventas]); a.pedidos += numero(f[idx.pedidos]);
    mapa.set(t, a);
  }
  const todos = [...mapa.values()].map((a) => ({ ...a, acos: a.ventas > 0 ? Math.round((a.gasto / a.ventas) * 1000) / 10 : null }));
  const negativos = todos.filter((a) => a.pedidos === 0 && a.clics >= clicsMin).sort((x, y) => y.gasto - x.gasto);
  const caros = todos.filter((a) => a.pedidos > 0 && a.acos > acosMeta * 1.5).sort((x, y) => y.gasto - x.gasto);
  const ganadores = todos.filter((a) => a.pedidos >= 2 && a.acos !== null && a.acos <= acosMeta).sort((x, y) => y.pedidos - x.pedidos);
  const tot = todos.reduce((s, a) => ({ gasto: s.gasto + a.gasto, ventas: s.ventas + a.ventas }), { gasto: 0, ventas: 0 });
  return {
    terminos: todos.length,
    gasto: Math.round(tot.gasto * 100) / 100,
    ventas: Math.round(tot.ventas * 100) / 100,
    acos: tot.ventas > 0 ? Math.round((tot.gasto / tot.ventas) * 1000) / 10 : null,
    gastoSinVentas: Math.round(negativos.reduce((s, a) => s + a.gasto, 0) * 100) / 100,
    negativos, caros, ganadores,
  };
}

const principal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (principal) {
  const args = process.argv.slice(2);
  const archivo = args.find((a) => !a.startsWith('--') && !/^\d/.test(a));
  const op = (n, d) => { const i = args.indexOf(n); return i >= 0 ? Number(args[i + 1]) : d; };
  if (!archivo || args.includes('--ayuda')) { console.log(AYUDA); process.exit(archivo ? 0 : 1); }
  try {
    const r = analizar(leerCsv(fs.readFileSync(archivo, 'utf8')), { acosMeta: op('--acos-meta', 25), clicsMin: op('--clics-min', 12) });
    if (args.includes('--json')) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }
    const fila = (a) => `  ${a.termino.slice(0, 50).padEnd(50)} clics ${String(a.clics).padStart(4)}  gasto ${a.gasto.toFixed(2).padStart(9)}  pedidos ${String(a.pedidos).padStart(3)}  ACOS ${a.acos === null ? '  —' : a.acos + '%'}`;
    console.log(`${r.terminos} términos · gasto ${r.gasto} · ventas ${r.ventas} · ACOS ${r.acos ?? '—'}%`);
    console.log(`\nGastan sin vender (≥ ${op('--clics-min', 12)} clics, 0 pedidos) → candidatos a NEGATIVO (${r.gastoSinVentas} de gasto):`);
    for (const a of r.negativos.slice(0, 25)) console.log(fila(a));
    console.log('\nVenden pero muy caro (ACOS > 1.5× meta) → baja la puja, no los niegues todavía:');
    for (const a of r.caros.slice(0, 15)) console.log(fila(a));
    console.log('\nVenden barato (≥ 2 pedidos, ACOS ≤ meta) → agrégalos como EXACTA en campaña manual:');
    for (const a of r.ganadores.slice(0, 25)) console.log(fila(a));
    console.log('\nNada se cambió en Amazon: esto es una lista para que el usuario decida.');
  } catch (err) {
    console.error(`terminos.mjs: ${err.message}`);
    process.exit(1);
  }
}
