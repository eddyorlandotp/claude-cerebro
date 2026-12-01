#!/usr/bin/env node
// Flujo de efectivo a 13 semanas: cuánto dinero habrá en caja cada semana y cuándo se pasa del mínimo.
// Sin red ni IA. Lee un CSV con movimientos (ver ../plantillas/flujo.csv):
//
//   tipo,concepto,monto,semana,cada
//   saldo,Banco hoy,85000,,
//   ingreso,Ventas Amazon (depósito),18000,1,2      ← cada 2 semanas desde la semana 1
//   egreso,Renta,6000,1,4                            ← cada 4 semanas
//   egreso,Pago 70% proveedor China,92000,6,         ← una sola vez, semana 6
//
//   node flujo.mjs flujo.csv [--minimo 20000] [--semanas 13] [--json]
import fs from 'node:fs';

const AYUDA = 'Uso: node flujo.mjs movimientos.csv [--minimo 20000] [--semanas 13] [--json]';

export function leerMovimientos(texto) {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (!lineas.length) throw new Error('el archivo está vacío');
  const cab = lineas[0].toLowerCase().split(',').map((x) => x.trim());
  const i = (n) => cab.indexOf(n);
  for (const n of ['tipo', 'concepto', 'monto']) if (i(n) < 0) throw new Error(`falta la columna "${n}" (cabecera: tipo,concepto,monto,semana,cada)`);
  return lineas.slice(1).map((l, k) => {
    const c = l.split(',').map((x) => x.trim());
    const tipo = (c[i('tipo')] || '').toLowerCase();
    if (!['saldo', 'ingreso', 'egreso'].includes(tipo)) throw new Error(`renglón ${k + 2}: tipo debe ser saldo, ingreso o egreso (dice "${c[i('tipo')]}")`);
    const monto = Number(String(c[i('monto')] || '').replace(/[$\s]/g, ''));
    if (!Number.isFinite(monto) || monto < 0) throw new Error(`renglón ${k + 2}: monto inválido "${c[i('monto')]}" (sin comas de miles ni signos)`);
    const semana = i('semana') >= 0 && c[i('semana')] ? Number(c[i('semana')]) : 1;
    const cada = i('cada') >= 0 && c[i('cada')] ? Number(c[i('cada')]) : 0;
    return { tipo, concepto: c[i('concepto')] || '', monto, semana, cada };
  });
}

export function proyectar(movimientos, { semanas = 13, minimo = 0 } = {}) {
  const saldoInicial = movimientos.filter((m) => m.tipo === 'saldo').reduce((s, m) => s + m.monto, 0);
  const filas = [];
  let saldo = saldoInicial;
  let primeraBajo = null;
  for (let s = 1; s <= semanas; s++) {
    let entra = 0, sale = 0;
    const detalle = [];
    for (const m of movimientos) {
      if (m.tipo === 'saldo') continue;
      const toca = m.cada > 0 ? s >= m.semana && (s - m.semana) % m.cada === 0 : s === m.semana;
      if (!toca) continue;
      if (m.tipo === 'ingreso') entra += m.monto; else sale += m.monto;
      detalle.push(`${m.tipo === 'ingreso' ? '+' : '-'}${m.concepto}`);
    }
    saldo += entra - sale;
    if (primeraBajo === null && saldo < minimo) primeraBajo = s;
    filas.push({ semana: s, entra, sale, saldo, detalle });
  }
  const menor = filas.reduce((a, f) => (f.saldo < a.saldo ? f : a), filas[0]);
  return { saldoInicial, filas, menor: { semana: menor.semana, saldo: menor.saldo }, primeraBajo, minimo };
}

const principal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (principal) {
  const args = process.argv.slice(2);
  const archivo = args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a));
  const op = (n, d) => { const k = args.indexOf(n); return k >= 0 ? Number(args[k + 1]) : d; };
  if (!archivo) { console.log(AYUDA); process.exit(1); }
  try {
    const r = proyectar(leerMovimientos(fs.readFileSync(archivo, 'utf8')), { semanas: op('--semanas', 13), minimo: op('--minimo', 0) });
    if (args.includes('--json')) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }
    const $ = (x) => (x < 0 ? '-$' : '$') + Math.abs(Math.round(x)).toLocaleString('es-MX');
    console.log(`Saldo inicial: ${$(r.saldoInicial)}   Mínimo que quieres tener: ${$(r.minimo)}\n`);
    console.log('Sem   Entra        Sale         Saldo        Movimientos');
    for (const f of r.filas) {
      const marca = f.saldo < 0 ? '  ← NEGATIVO' : f.saldo < r.minimo ? '  ← bajo el mínimo' : '';
      console.log(`${String(f.semana).padStart(3)}  ${$(f.entra).padStart(11)}  ${$(f.sale).padStart(11)}  ${$(f.saldo).padStart(11)}  ${f.detalle.join(', ').slice(0, 60)}${marca}`);
    }
    console.log(`\nSemana más apretada: ${r.menor.semana} con ${$(r.menor.saldo)}.`);
    console.log(r.primeraBajo ? `ALERTA: en la semana ${r.primeraBajo} la caja baja del mínimo. Mueve un pago, adelanta un cobro o compra menos inventario.` : 'La caja no baja del mínimo en este periodo (si los cobros llegan a tiempo).');
  } catch (err) {
    console.error(`flujo.mjs: ${err.message}\n${AYUDA}`);
    process.exit(1);
  }
}
