#!/usr/bin/env node
// Punto de reorden para FBA: cuándo pedir más inventario y cuánto, para no quedarte sin stock
// (perder ranking) ni sobrar (pagar almacén de más). Solo cuentas, sin red.
//
//   node reorden.mjs --ventas-dia 8 --stock 420 --en-camino 0 --produccion 20 --transito 35 --recepcion 10 --seguridad 14 --cobertura 60
//   node reorden.mjs ... --json
//
// Días: produccion (fábrica), transito (China→México, incluye aduana), recepcion (hasta que Amazon
// lo pone a la venta), seguridad (colchón). cobertura = días de venta que quieres comprar en cada pedido.
const AYUDA = `Uso: node reorden.mjs --ventas-dia N --stock N [--en-camino N] --produccion D --transito D [--recepcion D] [--seguridad D] [--cobertura D] [--json]`;

function leer(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const k = argv[i].slice(2);
    if (k === 'json' || k === 'ayuda') { o[k] = true; continue; }
    o[k] = argv[++i];
  }
  return o;
}

const n = (v, d, nombre) => {
  if (v === undefined || v === '') { if (d === undefined) throw new Error(`falta --${nombre}`); return d; }
  const x = Number(v);
  if (!Number.isFinite(x) || x < 0) throw new Error(`--${nombre} debe ser un número ≥ 0`);
  return x;
};

export function calcularReorden(e) {
  const ventas = n(e['ventas-dia'], undefined, 'ventas-dia');
  const stock = n(e.stock, undefined, 'stock');
  const enCamino = n(e['en-camino'], 0, 'en-camino');
  const espera = n(e.produccion, undefined, 'produccion') + n(e.transito, undefined, 'transito') + n(e.recepcion, 10, 'recepcion');
  const seguridad = n(e.seguridad, 14, 'seguridad');
  const cobertura = n(e.cobertura, 60, 'cobertura');
  const puntoReorden = Math.ceil(ventas * (espera + seguridad));
  const disponible = stock + enCamino;
  const diasDeStock = ventas > 0 ? Math.floor(disponible / ventas) : Infinity;
  const diasParaPedir = ventas > 0 ? Math.floor((disponible - puntoReorden) / ventas) : Infinity;
  const pedir = Math.max(0, Math.ceil(ventas * (espera + seguridad + cobertura) - disponible));
  return { espera, puntoReorden, disponible, diasDeStock, diasParaPedir, pedirAhora: diasParaPedir <= 0, cantidadSugerida: pedir };
}

const principal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (principal) {
  const a = leer(process.argv.slice(2));
  if (a.ayuda) { console.log(AYUDA); process.exit(0); }
  try {
    const r = calcularReorden(a);
    if (a.json) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }
    console.log(`Tiempo total de reposición: ${r.espera} días (fábrica + tránsito + recepción en Amazon)`);
    console.log(`Punto de reorden: ${r.puntoReorden} unidades (incluye colchón de seguridad)`);
    console.log(`Tienes ${r.disponible} unidades (en Amazon + en camino): alcanzan ~${r.diasDeStock} días`);
    console.log(r.pedirAhora
      ? `PIDE YA: ${r.cantidadSugerida} unidades. Si esperas, te quedas sin stock antes de que llegue el siguiente envío.`
      : `Pide en ~${r.diasParaPedir} días. Cantidad sugerida entonces: ~${r.cantidadSugerida} unidades (recalcula con ventas reales).`);
  } catch (err) {
    console.error(`reorden.mjs: ${err.message}\n${AYUDA}`);
    process.exit(1);
  }
}
