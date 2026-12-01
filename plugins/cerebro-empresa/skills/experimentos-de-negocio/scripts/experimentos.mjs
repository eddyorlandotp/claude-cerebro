#!/usr/bin/env node
// Ranking de experimentos de negocio con ROI, días restantes y veredicto.
// Sin red ni IA. Lee experimentos.csv (ver ../plantillas/experimentos.csv):
//
//   id,hipotesis,presupuesto,gastado,ingresos,inicio,fin,metrica,meta,valor,estado
//
// - presupuesto = tope máximo de gasto acordado; gastado e ingresos = lo real a la fecha.
// - inicio y fin en AAAA-MM-DD. metrica = qué se mide; meta = valor que significa éxito; valor = lo medido hoy.
// - estado: activo | cerrado | cortado (los dos últimos no se vuelven a evaluar).
//
//   node experimentos.mjs experimentos.csv [--hoy 2026-12-01] [--roi-escalar 0.5] [--roi-cortar 0]
//                         [--min-dias 14] [--json]
//
// Veredictos (los umbrales son decisión del dueño; estos son solo valores iniciales):
//   cortar   : gastó más que su tope, o ya venció sin llegar a la meta, o pasó la mitad del tiempo con ROI bajo --roi-cortar
//   escalar  : llegó a la meta Y su ROI es >= --roi-escalar
//   seguir   : hay datos y ninguna de las reglas anteriores aplica
//   sin datos suficientes : lleva menos de --min-dias días, o no hay valor medido
// El script solo recomienda. Gastar más, abrir una cuenta o publicar lo aprueba una persona.
import fs from 'node:fs';

const AYUDA = 'Uso: node experimentos.mjs experimentos.csv [--hoy AAAA-MM-DD] [--roi-escalar 0.5] [--roi-cortar 0] [--min-dias 14] [--json]';
const DIA = 86400000;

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

function fecha(txt, donde) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(txt || '')) throw new Error(`${donde}: fecha inválida "${txt}" (usa AAAA-MM-DD)`);
  const t = Date.parse(`${txt}T00:00:00Z`);
  if (Number.isNaN(t)) throw new Error(`${donde}: fecha inválida "${txt}"`);
  return t;
}

function numero(txt, donde, { vacioOk = false } = {}) {
  if (txt === '' || txt === undefined) {
    if (vacioOk) return null;
    throw new Error(`${donde}: falta un número`);
  }
  const n = Number(String(txt).replace(/[$\s]/g, ''));
  if (!Number.isFinite(n)) throw new Error(`${donde}: número inválido "${txt}"`);
  return n;
}

export function leerExperimentos(texto) {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (!lineas.length) throw new Error('el archivo está vacío');
  const cab = partirLinea(lineas[0]).map((x) => x.toLowerCase());
  const i = (n) => cab.indexOf(n);
  for (const n of ['id', 'presupuesto', 'gastado', 'ingresos', 'inicio', 'fin']) {
    if (i(n) < 0) throw new Error(`falta la columna "${n}"`);
  }
  return lineas.slice(1).map((l, k) => {
    const c = partirLinea(l);
    const donde = `renglón ${k + 2}`;
    const g = (n) => (i(n) >= 0 ? c[i(n)] ?? '' : '');
    if (!g('id')) throw new Error(`${donde}: falta el id`);
    const estado = (g('estado') || 'activo').toLowerCase();
    if (!['activo', 'cerrado', 'cortado'].includes(estado)) throw new Error(`${donde}: estado debe ser activo, cerrado o cortado (dice "${g('estado')}")`);
    return {
      id: g('id'),
      hipotesis: g('hipotesis'),
      presupuesto: numero(g('presupuesto'), donde),
      gastado: numero(g('gastado'), donde),
      ingresos: numero(g('ingresos'), donde),
      inicio: fecha(g('inicio'), donde),
      fin: fecha(g('fin'), donde),
      metrica: g('metrica'),
      meta: numero(g('meta'), donde, { vacioOk: true }),
      valor: numero(g('valor'), donde, { vacioOk: true }),
      estado,
    };
  });
}

export function evaluar(e, hoy, { roiEscalar = 0.5, roiCortar = 0, minDias = 14 } = {}) {
  const diasCorridos = Math.floor((hoy - e.inicio) / DIA);
  const diasTotal = Math.max(1, Math.round((e.fin - e.inicio) / DIA));
  const diasRestantes = Math.round((e.fin - hoy) / DIA);
  const roi = e.gastado > 0 ? (e.ingresos - e.gastado) / e.gastado : null;
  const base = { id: e.id, hipotesis: e.hipotesis, gastado: e.gastado, ingresos: e.ingresos, presupuesto: e.presupuesto, roi, diasRestantes, diasCorridos, estado: e.estado };
  if (e.estado !== 'activo') return { ...base, veredicto: e.estado, razon: 'ya cerrado, no se evalúa' };

  // El tope de gasto manda sobre todo lo demás.
  if (e.gastado > e.presupuesto) return { ...base, veredicto: 'cortar', razon: `gastó más que su tope (${e.gastado} > ${e.presupuesto})` };

  const hayMeta = e.meta !== null && e.valor !== null;
  const llegoMeta = hayMeta && e.valor >= e.meta;
  if (diasCorridos < minDias || e.valor === null) {
    // Aun sin datos, un experimento vencido sin resultado no se queda abierto para siempre.
    if (diasRestantes < 0 && !llegoMeta) return { ...base, veredicto: 'cortar', razon: 'venció su fecha sin valor medido ni meta cumplida' };
    return { ...base, veredicto: 'sin datos suficientes', razon: e.valor === null ? 'no hay valor medido' : `lleva ${Math.max(0, diasCorridos)} días (mínimo ${minDias})` };
  }
  if (llegoMeta && roi !== null && roi >= roiEscalar) return { ...base, veredicto: 'escalar', razon: `meta cumplida y ROI ${(roi * 100).toFixed(0)}% >= ${(roiEscalar * 100).toFixed(0)}%` };
  if (diasRestantes < 0 && !llegoMeta) return { ...base, veredicto: 'cortar', razon: 'venció su fecha sin llegar a la meta' };
  if (roi !== null && diasCorridos / diasTotal >= 0.5 && roi < roiCortar) return { ...base, veredicto: 'cortar', razon: `pasó la mitad del tiempo con ROI ${(roi * 100).toFixed(0)}% < ${(roiCortar * 100).toFixed(0)}%` };
  return { ...base, veredicto: 'seguir', razon: llegoMeta ? 'meta cumplida pero el ROI aún no alcanza para escalar' : 'dentro del plazo, aún sin llegar a la meta' };
}

export function ranking(experimentos, hoy, umbrales = {}) {
  const filas = experimentos.map((e) => evaluar(e, hoy, umbrales));
  // Activos primero, luego por ROI de mayor a menor; los que no tienen ROI van al final de su grupo.
  return filas.sort((a, b) => {
    const ga = a.estado === 'activo' ? 0 : 1;
    const gb = b.estado === 'activo' ? 0 : 1;
    if (ga !== gb) return ga - gb;
    if (a.roi === null && b.roi === null) return 0;
    if (a.roi === null) return 1;
    if (b.roi === null) return -1;
    return b.roi - a.roi;
  });
}

const principal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (principal) {
  const args = process.argv.slice(2);
  const archivo = args.find((a, k) => !a.startsWith('--') && !(k > 0 && args[k - 1].startsWith('--') && args[k - 1] !== '--json'));
  const op = (n, d) => { const k = args.indexOf(n); return k >= 0 ? Number(args[k + 1]) : d; };
  if (!archivo) { console.log(AYUDA); process.exit(1); }
  try {
    const k = args.indexOf('--hoy');
    const hoy = k >= 0 ? fecha(args[k + 1], '--hoy') : Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
    const umbrales = { roiEscalar: op('--roi-escalar', 0.5), roiCortar: op('--roi-cortar', 0), minDias: op('--min-dias', 14) };
    const r = ranking(leerExperimentos(fs.readFileSync(archivo, 'utf8')), hoy, umbrales);
    if (args.includes('--json')) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }
    const $ = (x) => '$' + Math.round(x).toLocaleString('es-MX');
    console.log('Id        Gastado/Tope            Ingresos     ROI     Días rest.  Veredicto');
    for (const f of r) {
      const roi = f.roi === null ? 'n/d' : `${(f.roi * 100).toFixed(0)}%`;
      console.log(`${f.id.slice(0, 8).padEnd(9)} ${(`${$(f.gastado)}/${$(f.presupuesto)}`).padEnd(22)} ${$(f.ingresos).padStart(10)} ${roi.padStart(7)} ${String(f.diasRestantes).padStart(10)}  ${f.veredicto}  (${f.razon})`);
    }
    console.log('\nEsto es una recomendación: cada gasto, cuenta nueva o publicación la aprueba una persona.');
  } catch (err) {
    console.error(`experimentos.mjs: ${err.message}\n${AYUDA}`);
    process.exit(1);
  }
}
