#!/usr/bin/env node
// Clasificación ABC de productos por participación acumulada de ventas.
// Sin red ni IA. Lee un CSV con una de estas dos formas (ver ../plantillas/productos.csv):
//
//   producto,ventas                      ← ventas en dinero del periodo
//   producto,unidades,precio             ← se calcula ventas = unidades × precio
//
//   node abc.mjs productos.csv [--a 80] [--b 95] [--json]
//
// Regla: se ordena de mayor a menor venta. Un producto es A si su participación acumulada
// (incluyéndolo) es <= 80%, B si es <= 95%, y C el resto. El primer producto siempre es A
// (si no, un producto que vale 90% de las ventas caería en B o C, lo cual no tiene sentido).
import fs from 'node:fs';

const AYUDA = 'Uso: node abc.mjs productos.csv [--a 80] [--b 95] [--json]';

// Divide un renglón CSV respetando comillas dobles.
export function partirLinea(linea) {
  const out = [];
  let actual = '';
  let enComillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (ch === '"') {
      if (enComillas && linea[i + 1] === '"') { actual += '"'; i++; } else enComillas = !enComillas;
    } else if (ch === ',' && !enComillas) { out.push(actual.trim()); actual = ''; } else actual += ch;
  }
  out.push(actual.trim());
  return out;
}

function numero(txt, donde) {
  const n = Number(String(txt ?? '').replace(/[$\s]/g, ''));
  if (txt === '' || txt === undefined || !Number.isFinite(n) || n < 0) throw new Error(`${donde}: número inválido "${txt}"`);
  return n;
}

export function leerProductos(texto) {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (!lineas.length) throw new Error('el archivo está vacío');
  const cab = partirLinea(lineas[0]).map((x) => x.toLowerCase());
  const i = (n) => cab.indexOf(n);
  if (i('producto') < 0) throw new Error('falta la columna "producto"');
  const conVentas = i('ventas') >= 0;
  const conUP = i('unidades') >= 0 && i('precio') >= 0;
  if (!conVentas && !conUP) throw new Error('faltan columnas: usa "producto,ventas" o "producto,unidades,precio"');
  return lineas.slice(1).map((l, k) => {
    const c = partirLinea(l);
    const donde = `renglón ${k + 2}`;
    const producto = c[i('producto')];
    if (!producto) throw new Error(`${donde}: falta el nombre del producto`);
    const ventas = conVentas ? numero(c[i('ventas')], donde) : numero(c[i('unidades')], donde) * numero(c[i('precio')], donde);
    return { producto, ventas };
  });
}

export function clasificar(productos, { a = 80, b = 95 } = {}) {
  if (!(a > 0 && a < b && b <= 100)) throw new Error('los cortes deben cumplir 0 < a < b <= 100');
  const total = productos.reduce((s, p) => s + p.ventas, 0);
  const orden = [...productos].sort((x, y) => y.ventas - x.ventas);
  let acum = 0;
  const filas = orden.map((p, k) => {
    acum += p.ventas;
    const pct = total > 0 ? (p.ventas / total) * 100 : 0;
    const acumPct = total > 0 ? (acum / total) * 100 : 0;
    const eps = 1e-9; // evita errores de decimales al comparar con 80 o 95
    const clase = k === 0 || acumPct <= a + eps ? 'A' : acumPct <= b + eps ? 'B' : 'C';
    return { producto: p.producto, ventas: p.ventas, pct, acumPct, clase };
  });
  const resumen = {};
  for (const clase of ['A', 'B', 'C']) {
    const f = filas.filter((x) => x.clase === clase);
    resumen[clase] = { productos: f.length, ventas: f.reduce((s, x) => s + x.ventas, 0) };
  }
  return { total, filas, resumen };
}

const principal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (principal) {
  const args = process.argv.slice(2);
  const archivo = args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a));
  const op = (n, d) => { const k = args.indexOf(n); return k >= 0 ? Number(args[k + 1]) : d; };
  if (!archivo) { console.log(AYUDA); process.exit(1); }
  try {
    const r = clasificar(leerProductos(fs.readFileSync(archivo, 'utf8')), { a: op('--a', 80), b: op('--b', 95) });
    if (args.includes('--json')) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }
    console.log('Clase  Producto                         Ventas      %     % acum.');
    for (const f of r.filas) {
      console.log(`${f.clase.padStart(3)}    ${f.producto.slice(0, 30).padEnd(30)} ${f.ventas.toFixed(2).padStart(10)} ${f.pct.toFixed(1).padStart(6)} ${f.acumPct.toFixed(1).padStart(8)}`);
    }
    console.log(`\nTotal: ${r.total.toFixed(2)}`);
    for (const c of ['A', 'B', 'C']) console.log(`Clase ${c}: ${r.resumen[c].productos} producto(s), ${r.resumen[c].ventas.toFixed(2)}`);
  } catch (err) {
    console.error(`abc.mjs: ${err.message}\n${AYUDA}`);
    process.exit(1);
  }
}
