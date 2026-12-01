#!/usr/bin/env node
// Calculadora de margen real para un producto en Amazon (FBA), importado.
// Sin red ni IA: hace las cuentas con los números que le des. Las tarifas NO vienen aquí: se pasan
// como argumentos o en un archivo JSON (ver ../datos/ejemplo-producto.json), porque cambian seguido.
//
//   node margen.mjs --archivo producto.json
//   node margen.mjs --precio 499 --costo 3.2 --tc 18.5 --flete 0.9 --arancel 35 --comision 15 --fba 72 ...
//   node margen.mjs --archivo producto.json --json        (salida para otros scripts)
//
// Todas las cifras en pesos (MXN) salvo costo y flete del proveedor, que pueden ir en USD con --tc.
// Base de cálculo: SIN IVA, suponiendo que el vendedor acredita el IVA (régimen con IVA). Con
// --iva-no-acreditable el IVA pagado en importación y en tarifas se suma como costo.
import fs from 'node:fs';

const AYUDA = `Uso: node margen.mjs [--archivo producto.json] [opciones] [--json]
  --precio N         precio de venta en Amazon, CON IVA (lo que paga el cliente)
  --costo N          costo por unidad con el proveedor (en USD si das --tc)
  --tc N             tipo de cambio MXN por USD (si costo/flete están en USD)
  --flete N          flete internacional por unidad hasta la aduana (misma moneda que costo)
  --arancel N        IGI en % sobre valor en aduana (costo + flete)
  --dta N            DTA en % sobre valor en aduana (default 0.8)
  --aduana N         agente aduanal + maniobras + pedimento POR ENVÍO, en MXN
  --unidades N       unidades en ese envío (para repartir --aduana y --flete-local)
  --flete-local N    flete de la aduana al almacén de Amazon POR ENVÍO, en MXN
  --comision N       comisión por venta (referral) de Amazon en % del precio con IVA
  --comision-minima N  comisión mínima por unidad (default 8, MXN; en EUA usa 0.30)
  --fba N            tarifa de logística FBA por unidad, tal como la publica Amazon
  --almacen N        almacenamiento mensual por unidad, tal como lo publica Amazon
  --tarifas-con-iva si|no   las tarifas publicadas ya traen IVA (default si: Amazon México)
  --meses N          meses promedio que una unidad pasa en almacén (default 2)
  --ppc N            gasto en anuncios como % del precio con IVA (TACOS; default 10)
  --devoluciones N   % de unidades devueltas no revendibles (default 3)
  --otros N          otros costos por unidad, MXN sin IVA (etiquetas, empaque, inspección)
  --iva N            tasa de IVA en % (default 16)
  --iva-no-acreditable   el IVA de compras y tarifas es costo (sin RFC con IVA)
  --margen-meta N    margen neto objetivo en % para calcular precio mínimo (default 20)`;

function leerArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    if (['json', 'iva-no-acreditable', 'ayuda', 'help'].includes(k)) { o[k] = true; continue; }
    o[k] = argv[++i];
  }
  return o;
}

const num = (v, defecto, nombre) => {
  if (v === undefined || v === null || v === '') {
    if (defecto === undefined) throw new Error(`falta --${nombre}`);
    return defecto;
  }
  const n = Number(String(v).replace(/,/g, ''));
  if (!Number.isFinite(n) || n < 0) throw new Error(`--${nombre} debe ser un número ≥ 0 (recibí "${v}")`);
  return n;
};

/** Hace todas las cuentas. Exportada para las pruebas. */
export function calcular(entrada) {
  const e = entrada;
  const iva = num(e.iva, 16, 'iva') / 100;
  const tc = num(e.tc, 1, 'tc');
  const precio = num(e.precio, undefined, 'precio');
  const unidades = Math.max(1, num(e.unidades, 1, 'unidades'));
  const acredita = !e['iva-no-acreditable'];

  // 1) Costo puesto en almacén (landed cost), por unidad
  const costo = num(e.costo, undefined, 'costo') * tc;
  const flete = num(e.flete, 0, 'flete') * tc;
  const valorAduana = costo + flete;
  const igi = valorAduana * num(e.arancel, 0, 'arancel') / 100;
  const dta = valorAduana * num(e.dta, 0.8, 'dta') / 100;
  const ivaImportacion = (valorAduana + igi + dta) * iva; // se paga en el pedimento; acreditable si hay RFC con IVA
  const aduana = num(e.aduana, 0, 'aduana') / unidades;
  const fleteLocal = num(e['flete-local'], 0, 'flete-local') / unidades;
  const otros = num(e.otros, 0, 'otros');
  const costoPuesto = valorAduana + igi + dta + aduana + fleteLocal + otros + (acredita ? 0 : ivaImportacion);

  // 2) Lo que cobra Amazon y lo que se va en vender
  const precioSinIva = precio / (1 + iva);
  // Amazon México publica sus tarifas CON IVA (vender.amazon.com.mx/precios): por defecto se toman así y se
  // separa el IVA. Para Amazon.com (EUA) usa --iva 0.
  const tarifasConIva = !['no', 'false', '0'].includes(String(e['tarifas-con-iva'] ?? 'si').toLowerCase());
  const neto = (x) => (tarifasConIva ? x / (1 + iva) : x);
  // Comisión: % del precio total, con mínimo por unidad (MXN 8 en México a jun 2026).
  const comisionBruta = Math.max(precio * num(e.comision, undefined, 'comision') / 100, num(e['comision-minima'], 8, 'comision-minima'));
  const comision = neto(comisionBruta);
  const fba = neto(num(e.fba, undefined, 'fba'));
  const almacen = neto(num(e.almacen, 0, 'almacen') * num(e.meses, 2, 'meses'));
  const tarifasAmazon = comision + fba + almacen;
  const ivaTarifas = tarifasAmazon * iva; // el IVA de las tarifas: acreditable o costo
  const ppc = precio * num(e.ppc, 10, 'ppc') / 100;
  const devoluciones = (costoPuesto + fba) * num(e.devoluciones, 3, 'devoluciones') / 100;
  const costoVender = tarifasAmazon + ppc + devoluciones + (acredita ? 0 : ivaTarifas + ppc * iva);

  // 3) Resultado
  const ingreso = precioSinIva; // el IVA cobrado al cliente es del SAT
  const utilidad = ingreso - costoPuesto - costoVender;
  const margen = ingreso > 0 ? utilidad / ingreso : 0;
  const roi = costoPuesto > 0 ? utilidad / costoPuesto : 0;
  // ACOS de equilibrio: cuánto % del precio podrías gastar en anuncios y quedar en cero
  const antesDeAnuncios = utilidad + ppc;
  const acosEquilibrio = precio > 0 ? antesDeAnuncios / precio : 0;

  // 4) Precio mínimo para el margen meta (búsqueda: las tarifas dependen del precio)
  const meta = num(e['margen-meta'], 20, 'margen-meta') / 100;
  let precioMinimo = null;
  if (meta < 0.95) {
    let bajo = 0, alto = Math.max(precio, 1) * 20;
    const margenCon = (p) => calcularSinMeta({ ...e, precio: p }).margen / 100; // .margen viene en %
    if (margenCon(alto) >= meta) {
      for (let i = 0; i < 60; i++) { const m = (bajo + alto) / 2; if (margenCon(m) >= meta) alto = m; else bajo = m; }
      precioMinimo = Math.ceil(alto);
    }
  }

  const r2 = (x) => Math.round(x * 100) / 100;
  return {
    costoPuesto: r2(costoPuesto),
    desglosePuesto: { producto: r2(costo), flete: r2(flete), igi: r2(igi), dta: r2(dta), aduanaPorUnidad: r2(aduana), fleteLocalPorUnidad: r2(fleteLocal), otros: r2(otros), ivaImportacion: r2(ivaImportacion), ivaImportacionEsCosto: !acredita },
    ingresoSinIva: r2(ingreso),
    desgloseVender: { comision: r2(comision), fba: r2(fba), almacen: r2(almacen), ppc: r2(ppc), devoluciones: r2(devoluciones), ivaTarifas: r2(ivaTarifas), ivaTarifasEsCosto: !acredita },
    utilidad: r2(utilidad),
    margen: r2(margen * 100),
    roi: r2(roi * 100),
    acosEquilibrio: r2(acosEquilibrio * 100),
    margenMeta: r2(meta * 100),
    precioMinimo,
  };
}

function calcularSinMeta(e) {
  return calcular({ ...e, 'margen-meta': 99 });
}

function imprimir(r, precio) {
  const $ = (x) => `$${x.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const d = r.desglosePuesto;
  const v = r.desgloseVender;
  const lineas = [
    `Precio en Amazon (con IVA): ${$(precio)}  →  ingreso sin IVA: ${$(r.ingresoSinIva)}`,
    '',
    `Costo puesto por unidad: ${$(r.costoPuesto)}`,
    `  producto ${$(d.producto)} · flete ${$(d.flete)} · IGI ${$(d.igi)} · DTA ${$(d.dta)} · aduana ${$(d.aduanaPorUnidad)} · flete local ${$(d.fleteLocalPorUnidad)} · otros ${$(d.otros)}`,
    `  IVA de importación ${$(d.ivaImportacion)} ${d.ivaImportacionEsCosto ? '(contado como costo)' : '(acreditable: no se cuenta, pero lo pagas en el pedimento — flujo de efectivo)'}`,
    '',
    `Vender en Amazon por unidad: comisión ${$(v.comision)} · FBA ${$(v.fba)} · almacén ${$(v.almacen)} · anuncios ${$(v.ppc)} · devoluciones ${$(v.devoluciones)}`,
    '',
    `Utilidad por unidad: ${$(r.utilidad)}   Margen: ${r.margen}%   ROI: ${r.roi}%`,
    `ACOS de equilibrio (anuncios para quedar en $0): ${r.acosEquilibrio}% del precio`,
    r.precioMinimo ? `Precio mínimo para ${r.margenMeta}% de margen: ${$(r.precioMinimo)}` : `Con estos costos no se llega a ${r.margenMeta}% de margen a ningún precio razonable.`,
    '',
    r.utilidad <= 0 ? 'VEREDICTO: PIERDE DINERO con estos números.'
      : r.margen < 15 ? 'VEREDICTO: margen delgado (< 15%): un error en tarifas o anuncios lo vuelve pérdida.'
      : r.margen < r.margenMeta ? `VEREDICTO: deja ganancia, pero por debajo de tu meta de ${r.margenMeta}%: sube el precio, baja costos o descarta.`
      : 'VEREDICTO: números sanos; confirma tarifas reales antes de comprar inventario.',
  ];
  console.log(lineas.join('\n'));
}

const esPrincipal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (esPrincipal) {
  const args = leerArgs(process.argv.slice(2));
  if (args.ayuda || args.help) { console.log(AYUDA); process.exit(0); }
  try {
    let e = {};
    if (args.archivo) e = JSON.parse(fs.readFileSync(args.archivo, 'utf8'));
    for (const [k, v] of Object.entries(args)) if (k !== 'archivo' && k !== 'json') e[k] = v;
    const r = calcular(e);
    if (args.json) console.log(JSON.stringify(r, null, 2));
    else imprimir(r, num(e.precio, undefined, 'precio'));
  } catch (err) {
    console.error(`margen.mjs: ${err.message}\n\n${AYUDA}`);
    process.exit(1);
  }
}
