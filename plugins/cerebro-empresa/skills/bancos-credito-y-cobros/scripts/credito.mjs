#!/usr/bin/env node
// Tabla de amortización (método francés: pago fijo), intereses totales y costo anual efectivo de un crédito.
// Sin red ni dependencias. Sirve para COMPARAR ofertas con los mismos supuestos; el CAT oficial lo calcula la
// institución con la metodología de Banco de México (Circular 21/2009) y debe venir en la oferta y el contrato.
//
//   node credito.mjs --monto 200000 --tasa 24 --meses 24 [--apertura 2] [--apertura-fija 0]
//                    [--comision-mensual 0] [--iva 16] [--tabla] [--json]
//   --tasa: tasa de interés ANUAL ordinaria en % (ej. 24). Se divide entre 12 (pagos mensuales).
//   --apertura: comisión por apertura en % del monto (se descuenta o se paga al inicio).
//   --iva: % de IVA que el contrato cobra sobre intereses y comisiones (revisa la carátula; --iva 0 si no lo cobra).

const AYUDA = 'Uso: node credito.mjs --monto <MXN> --tasa <% anual> --meses <n> [--apertura <%>] [--apertura-fija <MXN>] ' +
  '[--comision-mensual <MXN>] [--iva 16] [--tabla] [--json]';

/** Pago mensual fijo (método francés). */
export function pagoFijo(monto, tasaAnualPct, meses) {
  const r = tasaAnualPct / 100 / 12;
  if (r === 0) return monto / meses;
  return (monto * r) / (1 - Math.pow(1 + r, -meses));
}

/** Tasa interna de retorno mensual por bisección: recibido hoy vs pagos futuros. */
export function tirMensual(recibido, pagos) {
  const vpn = (i) => pagos.reduce((s, p, k) => s + p / Math.pow(1 + i, k + 1), 0) - recibido;
  let lo = 0, hi = 1;
  if (vpn(lo) <= 0) return 0;
  while (vpn(hi) > 0) hi *= 2;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (vpn(mid) > 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

export function credito({ monto, tasa, meses, apertura = 0, aperturaFija = 0, comisionMensual = 0, iva = 16 }) {
  for (const [n, v] of [['--monto', monto], ['--tasa', tasa], ['--meses', meses]]) {
    if (v === undefined || !Number.isFinite(Number(v))) throw new Error(`falta ${n} o no es número`);
  }
  if (monto <= 0) throw new Error('--monto debe ser mayor que 0');
  if (tasa < 0 || tasa > 500) throw new Error('--tasa es la tasa ANUAL en % (ej. 24), entre 0 y 500');
  if (!Number.isInteger(meses) || meses < 1 || meses > 600) throw new Error('--meses debe ser un entero entre 1 y 600');
  if ([apertura, aperturaFija, comisionMensual, iva].some((x) => !Number.isFinite(x) || x < 0)) throw new Error('comisiones e IVA no pueden ser negativos');

  const fIva = 1 + iva / 100;
  const pago = pagoFijo(monto, tasa, meses);
  const r = tasa / 100 / 12;
  const filas = [];
  let saldo = monto;
  for (let k = 1; k <= meses; k++) {
    const interes = saldo * r;
    let capital = pago - interes;
    if (k === meses) capital = saldo; // cierra centavos
    const ivaInteres = interes * (iva / 100);
    const comision = comisionMensual * fIva;
    const total = capital + interes + ivaInteres + comision;
    saldo = Math.max(0, saldo - capital);
    filas.push({ mes: k, capital, interes, ivaInteres, comision, total, saldo });
  }
  const comisionApertura = (monto * apertura) / 100 + aperturaFija;
  const aperturaConIva = comisionApertura * fIva;
  const recibido = monto - aperturaConIva;
  if (recibido <= 0) throw new Error('la comisión de apertura se come todo el crédito');

  const suma = (c) => filas.reduce((s, f) => s + f[c], 0);
  const totalIntereses = suma('interes');
  const totalIvaIntereses = suma('ivaInteres');
  const totalComisiones = suma('comision') + aperturaConIva;
  const totalPagado = suma('total') + aperturaConIva;

  const anual = (i) => Math.pow(1 + i, 12) - 1;
  // Sin IVA (comparable con el CAT, que Banxico pide sin IVA) y con IVA (lo que de verdad sale de la caja).
  const pagosSinIva = filas.map((f) => f.capital + f.interes + comisionMensual);
  const costoSinIva = anual(tirMensual(monto - comisionApertura, pagosSinIva));
  const costoConIva = anual(tirMensual(recibido, filas.map((f) => f.total)));

  return {
    estimacion: true,
    aviso: 'Cálculo para comparar. El CAT oficial y la tabla definitiva vienen en la oferta vinculante y el contrato.',
    entradas: { monto, tasaAnualPct: tasa, meses, aperturaPct: apertura, aperturaFija, comisionMensual, ivaPct: iva },
    pagoMensualSinComisiones: pago,
    pagoMensualConIva: filas[0].total,
    recibidoNeto: recibido,
    totalIntereses,
    totalIvaIntereses,
    totalComisiones,
    totalPagado,
    costoTotalDelCredito: totalPagado - monto,
    costoAnualEfectivoSinIvaPct: costoSinIva * 100,
    costoAnualEfectivoConIvaPct: costoConIva * 100,
    filas,
  };
}

const principal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (principal) {
  const args = process.argv.slice(2);
  const num = (n, d) => { const k = args.indexOf(n); return k >= 0 ? Number(args[k + 1]) : d; };
  try {
    const r = credito({
      monto: num('--monto'), tasa: num('--tasa'), meses: num('--meses'), apertura: num('--apertura', 0),
      aperturaFija: num('--apertura-fija', 0), comisionMensual: num('--comision-mensual', 0), iva: num('--iva', 16),
    });
    if (args.includes('--json')) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }
    const $ = (x) => '$' + x.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const pct = (x) => x.toFixed(2) + '%';
    console.log(`Crédito de ${$(r.entradas.monto)} a ${r.entradas.meses} meses, tasa anual ${r.entradas.tasaAnualPct}% (IVA ${r.entradas.ivaPct}% sobre intereses y comisiones)\n`);
    console.log(`Pago mensual (capital + interés):     ${$(r.pagoMensualSinComisiones)}`);
    console.log(`Pago mensual con IVA y comisiones:    ${$(r.pagoMensualConIva)} (baja poco a poco porque el IVA va sobre el interés)`);
    console.log(`Te depositan neto:                    ${$(r.recibidoNeto)}`);
    console.log(`Intereses totales:                    ${$(r.totalIntereses)}  + IVA ${$(r.totalIvaIntereses)}`);
    console.log(`Comisiones totales (con IVA):         ${$(r.totalComisiones)}`);
    console.log(`Pagas en total:                       ${$(r.totalPagado)}  (el crédito te cuesta ${$(r.costoTotalDelCredito)})`);
    console.log(`Costo anual efectivo sin IVA:         ${pct(r.costoAnualEfectivoSinIvaPct)}  <- compáralo con el CAT de la oferta`);
    console.log(`Costo anual efectivo con IVA:         ${pct(r.costoAnualEfectivoConIvaPct)}  <- lo que de verdad sale de tu caja`);
    if (args.includes('--tabla')) {
      console.log('\nMes   Capital        Interés        IVA int.     Comisión     Pago total     Saldo');
      for (const f of r.filas) {
        console.log(`${String(f.mes).padStart(3)}  ${$(f.capital).padStart(13)}  ${$(f.interes).padStart(13)}  ${$(f.ivaInteres).padStart(11)}  ${$(f.comision).padStart(11)}  ${$(f.total).padStart(13)}  ${$(f.saldo).padStart(13)}`);
      }
    }
    console.log('\n' + r.aviso);
  } catch (err) {
    console.error(`credito.mjs: ${err.message}\n${AYUDA}`);
    process.exit(1);
  }
}
