#!/usr/bin/env node
// Costo ESTIMADO para el patrón de un empleado en México (relación laboral, nómina formal).
// Sin red ni dependencias. Lee los parámetros de ../datos/laboral-mx.json (salario mínimo, UMA, cuotas IMSS,
// Infonavit, aguinaldo, vacaciones, prima vacacional). NO sustituye al contador ni al sistema de nómina:
// no calcula ISR retenido, subsidio, faltas, incapacidades, horas extra ni prestaciones superiores a la ley.
//
//   node costo-empleado.mjs --sueldo 15000 [--antiguedad 1] [--isn 3] [--clase-riesgo I | --prima-rt 0.54355]
//                           [--zona general|frontera] [--aguinaldo 15] [--prima-vac 25] [--ptu 0] [--json]
import fs from 'node:fs';

const AYUDA = 'Uso: node costo-empleado.mjs --sueldo <bruto mensual MXN> [--antiguedad <año de servicio, 1 = primero>] ' +
  '[--isn <% de tu estado>] [--clase-riesgo I..V | --prima-rt <%>] [--zona general|frontera] [--aguinaldo 15] ' +
  '[--prima-vac 25] [--ptu <PTU anual estimada>] [--json]';

export function cargarParametros(ruta = new URL('../datos/laboral-mx.json', import.meta.url)) {
  return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

/** Días de vacaciones que corresponden al año de servicio n (art. 76 LFT, reforma 2023). */
export function diasVacaciones(n) {
  if (!Number.isInteger(n) || n < 1) throw new Error('la antigüedad debe ser un año de servicio entero desde 1');
  if (n <= 5) return 10 + 2 * n; // 12, 14, 16, 18, 20
  return 22 + 2 * Math.floor((n - 6) / 5); // 6-10: 22, 11-15: 24, ...
}

/** Porcentaje patronal de cesantía y vejez según el SBC diario (tabla del año en el JSON). */
export function pctCesantia(sbc, salarioMinimo, uma, rangos) {
  if (sbc <= salarioMinimo + 1e-9) return rangos[0].pct;
  const veces = sbc / uma;
  for (const r of rangos.slice(1)) if (r.hasta_uma === null || veces <= r.hasta_uma + 1e-9) return r.pct;
  return rangos[rangos.length - 1].pct;
}

export function costoEmpleado(op, p = cargarParametros()) {
  const sueldo = Number(op.sueldo);
  if (!Number.isFinite(sueldo) || sueldo <= 0) throw new Error('falta --sueldo (bruto mensual en pesos, sin comas)');
  const antiguedad = op.antiguedad ?? 1;
  const zona = op.zona ?? 'general';
  if (!['general', 'frontera'].includes(zona)) throw new Error('--zona debe ser general o frontera');
  const sm = zona === 'frontera' ? p.salario_minimo_2026.zona_libre_frontera_norte_diario : p.salario_minimo_2026.general_diario;
  const uma = p.uma_2026.diaria;
  const im = p.imss_cuotas_patronales;
  const lft = p.lft;
  const aguinaldoDias = op.aguinaldo ?? lft.aguinaldo_dias_minimo;
  const primaVacPct = op.primaVac ?? lft.prima_vacacional_pct_minimo;
  if (aguinaldoDias < lft.aguinaldo_dias_minimo) throw new Error(`el aguinaldo no puede ser menor a ${lft.aguinaldo_dias_minimo} días (art. 87 LFT)`);
  if (primaVacPct < lft.prima_vacacional_pct_minimo) throw new Error(`la prima vacacional no puede ser menor a ${lft.prima_vacacional_pct_minimo}% (art. 80 LFT)`);
  let primaRT = op.primaRT;
  if (primaRT === undefined) {
    const clase = op.claseRiesgo ?? 'I';
    primaRT = im.riesgos_de_trabajo_prima_media_por_clase_pct[clase];
    if (primaRT === undefined) throw new Error('--clase-riesgo debe ser I, II, III, IV o V');
  }
  const isn = op.isn ?? 0;
  const ptu = op.ptu ?? 0;

  const diario = (sueldo * 12) / 365;
  if (diario + 1e-6 < sm) throw new Error(`el sueldo diario (${diario.toFixed(2)}) queda abajo del salario mínimo ${zona} 2026 (${sm}): ilegal`);
  const vacDias = diasVacaciones(antiguedad);
  const factor = 1 + (aguinaldoDias + vacDias * (primaVacPct / 100)) / 365;
  const tope = 25 * uma;
  const sbc = Math.min(Math.max(diario * factor, sm), tope);

  const ceav = pctCesantia(sbc, sm, uma, im.cesantia_y_vejez_2026.rangos);
  const pct = (x) => x / 100;
  const imssDiario = {
    'Enfermedad y maternidad - cuota fija': pct(im.enfermedad_maternidad_cuota_fija_pct_uma) * uma,
    'Enfermedad y maternidad - excedente de 3 UMA': pct(im.enfermedad_maternidad_excedente_3uma_pct) * Math.max(0, sbc - 3 * uma),
    'Enfermedad y maternidad - prestaciones en dinero': pct(im.enfermedad_maternidad_prestaciones_dinero_pct) * sbc,
    'Gastos médicos de pensionados': pct(im.gastos_medicos_pensionados_pct) * sbc,
    'Invalidez y vida': pct(im.invalidez_y_vida_pct) * sbc,
    'Riesgos de trabajo': pct(primaRT) * sbc,
    'Guarderías y prestaciones sociales': pct(im.guarderias_y_prestaciones_sociales_pct) * sbc,
    'Retiro (SAR)': pct(im.retiro_pct) * sbc,
    [`Cesantía y vejez (${ceav}% en 2026)`]: pct(ceav) * sbc,
  };
  const imssAnual = Object.fromEntries(Object.entries(imssDiario).map(([k, v]) => [k, v * 365]));
  const totalImss = Object.values(imssAnual).reduce((a, b) => a + b, 0);
  const infonavit = pct(p.infonavit.aportacion_patronal_pct) * sbc * 365;

  const sueldoAnual = sueldo * 12;
  const aguinaldo = aguinaldoDias * diario;
  const primaVacacional = vacDias * diario * pct(primaVacPct);
  const isnMonto = pct(isn) * (sueldoAnual + aguinaldo + primaVacacional);
  const anual = sueldoAnual + aguinaldo + primaVacacional + totalImss + infonavit + isnMonto + ptu;

  const r2 = (x) => Math.round(x * 100) / 100;
  return {
    estimacion: true,
    aviso: 'ESTIMADO. El costo exacto lo da el contador o el sistema de nómina (IDSE/SUA, ISN de tu estado, prima de riesgo real).',
    supuestos: { sueldoMensual: sueldo, zona, salarioMinimoDiario: sm, umaDiaria: uma, antiguedad, vacacionesDias: vacDias, aguinaldoDias, primaVacacionalPct: primaVacPct, primaRiesgoPct: primaRT, isnPct: isn, ptuAnual: ptu },
    salarioDiario: r2(diario),
    factorIntegracion: Math.round(factor * 10000) / 10000,
    sbcDiario: r2(sbc),
    topeSbc: sbc >= tope - 1e-9,
    anual: {
      sueldo: r2(sueldoAnual),
      aguinaldo: r2(aguinaldo),
      primaVacacional: r2(primaVacacional),
      imss: r2(totalImss),
      imssDetalle: Object.fromEntries(Object.entries(imssAnual).map(([k, v]) => [k, r2(v)])),
      infonavit: r2(infonavit),
      isn: r2(isnMonto),
      ptu: r2(ptu),
      total: r2(anual),
    },
    mensualPromedio: r2(anual / 12),
    sobreSueldoPct: Math.round(((anual / sueldoAnual) - 1) * 1000) / 10,
    noIncluye: [
      isn ? null : 'ISN: no se pasó --isn (cada estado tiene su tasa)',
      ptu ? null : 'PTU: depende de la utilidad del año; pásala con --ptu si ya la conoces',
      'Vacaciones: ya van dentro del sueldo (son días pagados sin trabajar); planea quién cubre',
      'Horas extra, bonos, vales, seguro de gastos médicos, uniformes, capacitación, equipo',
      'Finiquito o liquidación al terminar la relación',
    ].filter(Boolean),
  };
}

function leerArgs(args) {
  const val = (n) => { const k = args.indexOf(n); return k >= 0 ? args[k + 1] : undefined; };
  const num = (n) => (val(n) === undefined ? undefined : Number(val(n)));
  return {
    sueldo: num('--sueldo'),
    antiguedad: num('--antiguedad'),
    isn: num('--isn'),
    ptu: num('--ptu'),
    aguinaldo: num('--aguinaldo'),
    primaVac: num('--prima-vac'),
    primaRT: num('--prima-rt'),
    claseRiesgo: val('--clase-riesgo'),
    zona: val('--zona'),
  };
}

const principal = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (principal) {
  const args = process.argv.slice(2);
  try {
    const r = costoEmpleado(leerArgs(args));
    if (args.includes('--json')) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }
    const $ = (x) => '$' + Math.round(x).toLocaleString('es-MX');
    console.log('COSTO ESTIMADO DEL EMPLEADO PARA EL PATRÓN (México, parámetros 2026)\n');
    console.log(`Sueldo bruto mensual ${$(r.supuestos.sueldoMensual)} | diario ${r.salarioDiario} | SBC diario ${r.sbcDiario} (factor ${r.factorIntegracion})${r.topeSbc ? ' [tope 25 UMA]' : ''}`);
    console.log(`Año de servicio ${r.supuestos.antiguedad}: ${r.supuestos.vacacionesDias} días de vacaciones, aguinaldo ${r.supuestos.aguinaldoDias} días, prima vacacional ${r.supuestos.primaVacacionalPct}%\n`);
    const a = r.anual;
    for (const [k, v] of [['Sueldo', a.sueldo], ['Aguinaldo', a.aguinaldo], ['Prima vacacional', a.primaVacacional], ['IMSS patronal', a.imss], ['Infonavit 5%', a.infonavit], ['ISN', a.isn], ['PTU', a.ptu]]) {
      console.log(`${k.padEnd(18)} ${$(v).padStart(12)} al año`);
    }
    console.log(`${'TOTAL'.padEnd(18)} ${$(a.total).padStart(12)} al año  ->  ${$(r.mensualPromedio)} al mes en promedio (${r.sobreSueldoPct}% sobre el sueldo)\n`);
    console.log('No incluye: ' + r.noIncluye.join('; ') + '.');
    console.log('\n' + r.aviso);
  } catch (err) {
    console.error(`costo-empleado.mjs: ${err.message}\n${AYUDA}`);
    process.exit(1);
  }
}
