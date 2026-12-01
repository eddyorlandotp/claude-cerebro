#!/usr/bin/env node
// Riesgo y diario de trading, sin red.
//
//   node riesgo.mjs posicion --cuenta 20000 --riesgo 1 --entrada 60500 --stop 59900 [--comision 0.1] [--apalancamiento 5]
//   node riesgo.mjs forex --cuenta 2000 --riesgo 1 --stop-pips 25 [--valor-pip 10]   (valor del pip por lote estándar en la moneda de la cuenta)
//   node riesgo.mjs diario diario.csv     (columnas: fecha,simbolo,lado,entrada,stop,salida,cantidad[,comision])
import fs from 'node:fs';

const AYUDA = `Uso:
  node riesgo.mjs posicion --cuenta N --riesgo PCT --entrada N --stop N [--comision PCT] [--apalancamiento N]
  node riesgo.mjs forex --cuenta N --riesgo PCT --stop-pips N [--valor-pip 10]
  node riesgo.mjs diario diario.csv`;

const num = (v, nombre, d) => {
  if (v === undefined || v === '') { if (d !== undefined) return d; throw new Error(`falta --${nombre}`); }
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error(`--${nombre} debe ser un número ≥ 0`);
  return n;
};

/** Tamaño de posición: cuánto comprar para que, si pega el stop, se pierda solo el % de la cuenta elegido. */
export function tamanoPosicion({ cuenta, riesgo, entrada, stop, comision = 0, apalancamiento = 1 }) {
  cuenta = num(cuenta, 'cuenta'); riesgo = num(riesgo, 'riesgo'); entrada = num(entrada, 'entrada'); stop = num(stop, 'stop');
  comision = num(comision, 'comision', 0); apalancamiento = Math.max(1, num(apalancamiento, 'apalancamiento', 1));
  if (riesgo > 5) throw new Error(`arriesgar ${riesgo}% por operación es demasiado: la práctica común es 0.5–2%`);
  const porUnidad = Math.abs(entrada - stop) + (entrada + stop) * (comision / 100); // pérdida + comisiones de ida y vuelta
  if (!(porUnidad > 0)) throw new Error('entrada y stop no pueden ser iguales');
  const maxPerdida = cuenta * (riesgo / 100);
  let unidades = maxPerdida / porUnidad;
  const valor = unidades * entrada;
  const margen = valor / apalancamiento;
  let recortada = false;
  if (margen > cuenta) { unidades = (cuenta * apalancamiento) / entrada; recortada = true; }
  return {
    maxPerdida: +maxPerdida.toFixed(2), unidades: +unidades.toPrecision(6), valorPosicion: +(unidades * entrada).toFixed(2),
    margenNecesario: +((unidades * entrada) / apalancamiento).toFixed(2), distanciaStopPct: +((Math.abs(entrada - stop) / entrada) * 100).toFixed(3), recortada,
  };
}

/** Forex: lotes para arriesgar el % elegido con un stop en pips. valorPip = valor de 1 pip por lote estándar. */
export function lotesForex({ cuenta, riesgo, stopPips, valorPip = 10 }) {
  cuenta = num(cuenta, 'cuenta'); riesgo = num(riesgo, 'riesgo'); stopPips = num(stopPips, 'stop-pips'); valorPip = num(valorPip, 'valor-pip', 10);
  if (riesgo > 5) throw new Error(`arriesgar ${riesgo}% por operación es demasiado: la práctica común es 0.5–2%`);
  if (!(stopPips > 0 && valorPip > 0)) throw new Error('stop en pips y valor del pip deben ser mayores que 0');
  const maxPerdida = cuenta * (riesgo / 100);
  const lotes = maxPerdida / (stopPips * valorPip);
  return { maxPerdida: +maxPerdida.toFixed(2), lotes: +lotes.toFixed(2), microlotes: Math.floor(lotes * 100) };
}

/** Estadísticas del diario: cada operación en R (ganancia o pérdida / riesgo planeado). */
export function estadisticas(filas) {
  const ops = filas.map((f, i) => {
    const e = Number(f.entrada), s = Number(f.stop), x = Number(f.salida), q = Number(f.cantidad || 1), com = Number(f.comision || 0);
    const largo = !/^v|^s|corto|short/i.test(String(f.lado || 'compra'));
    const riesgo = Math.abs(e - s) * q;
    if (!(riesgo > 0) || !Number.isFinite(x)) throw new Error(`renglón ${i + 2}: entrada, stop y salida deben ser números y el stop distinto de la entrada`);
    const pnl = (largo ? x - e : e - x) * q - com;
    return { ...f, pnl, R: pnl / riesgo };
  });
  const n = ops.length;
  if (!n) return { operaciones: 0 };
  const ganadas = ops.filter((o) => o.pnl > 0);
  const perdidas = ops.filter((o) => o.pnl <= 0);
  const prom = (a, k) => (a.length ? a.reduce((s, o) => s + o[k], 0) / a.length : 0);
  let racha = 0, peorRacha = 0, pico = 0, acumulado = 0, caida = 0;
  for (const o of ops) {
    racha = o.pnl <= 0 ? racha + 1 : 0; peorRacha = Math.max(peorRacha, racha);
    acumulado += o.pnl; pico = Math.max(pico, acumulado); caida = Math.min(caida, acumulado - pico);
  }
  const brutoG = ganadas.reduce((s, o) => s + o.pnl, 0), brutoP = -perdidas.reduce((s, o) => s + o.pnl, 0);
  return {
    operaciones: n, tasaAcierto: +(ganadas.length / n).toFixed(3), rPromedio: +prom(ops, 'R').toFixed(3),
    rGanadoras: +prom(ganadas, 'R').toFixed(2), rPerdedoras: +prom(perdidas, 'R').toFixed(2),
    factorGanancia: brutoP > 0 ? +(brutoG / brutoP).toFixed(2) : null, resultado: +acumulado.toFixed(2),
    peorRacha, caidaMaxima: +caida.toFixed(2),
    confiable: n >= 30, // con menos de 30 operaciones las cifras son ruido
  };
}

function leerCsv(texto) {
  const [cab, ...resto] = texto.replace(/^﻿/, '').trim().split(/\r?\n/).filter((l) => !l.startsWith('#'));
  const c = cab.toLowerCase().split(',').map((x) => x.trim());
  for (const k of ['entrada', 'stop', 'salida']) if (!c.includes(k)) throw new Error(`falta la columna "${k}"`);
  return resto.map((l) => Object.fromEntries(l.split(',').map((v, i) => [c[i], v.trim()])));
}

function args(argv) { const o = {}; for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[++i]; return o; }

const principal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (principal) {
  const [cmd, ...resto] = process.argv.slice(2);
  try {
    const a = args(resto);
    if (cmd === 'posicion') {
      const r = tamanoPosicion({ ...a });
      console.log(`Pérdida máxima si pega el stop: ${r.maxPerdida} (${a.riesgo}% de ${a.cuenta}). Stop a ${r.distanciaStopPct}% de la entrada.`);
      console.log(`Tamaño: ${r.unidades} unidades = ${r.valorPosicion} de posición; margen necesario ${r.margenNecesario}.`);
      if (r.recortada) console.log('OJO: el tamaño se recortó porque no alcanza el margen; con este stop arriesgas MENOS del % elegido.');
    } else if (cmd === 'forex') {
      const r = lotesForex({ cuenta: a.cuenta, riesgo: a.riesgo, stopPips: a['stop-pips'], valorPip: a['valor-pip'] });
      console.log(`Pérdida máxima: ${r.maxPerdida}. Tamaño: ${r.lotes} lotes estándar (${r.microlotes} microlotes).`);
      console.log('Confirma el valor del pip de tu par y tu moneda de cuenta en la plataforma del bróker.');
    } else if (cmd === 'diario') {
      const archivo = resto.find((x) => !x.startsWith('--'));
      const r = estadisticas(leerCsv(fs.readFileSync(archivo, 'utf8')));
      console.log(`${r.operaciones} operaciones · acierto ${(r.tasaAcierto * 100).toFixed(1)}% · R promedio (expectativa) ${r.rPromedio} · factor de ganancia ${r.factorGanancia ?? '—'}`);
      console.log(`Ganadoras ${r.rGanadoras}R en promedio, perdedoras ${r.rPerdedoras}R · resultado ${r.resultado} · peor racha ${r.peorRacha} pérdidas seguidas · caída máxima ${r.caidaMaxima}`);
      console.log(r.confiable ? 'Muestra suficiente para sacar conclusiones con cuidado.' : 'Menos de 30 operaciones: todavía es ruido, no conclusiones.');
    } else { console.log(AYUDA); process.exit(1); }
  } catch (e) { console.error(`riesgo.mjs: ${e.message}`); process.exit(1); }
}
