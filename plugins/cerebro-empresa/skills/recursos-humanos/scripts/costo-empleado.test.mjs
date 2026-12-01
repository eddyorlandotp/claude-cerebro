import test from 'node:test';
import assert from 'node:assert/strict';
import { cargarParametros, costoEmpleado, diasVacaciones, pctCesantia } from './costo-empleado.mjs';

const p = cargarParametros();
const cerca = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} no es ~${b}`);

test('el JSON trae fecha de verificación, fuentes y lista sin_verificar', () => {
  assert.equal(p.verificado, '2026-12-01');
  assert.match(p.salario_minimo_2026.fuente, /^https:\/\/dof\.gob\.mx/);
  assert.match(p.uma_2026.fuente, /inegi/);
  assert.ok(Array.isArray(p.sin_verificar) && p.sin_verificar.length > 0);
});

test('vacaciones por antigüedad (art. 76 LFT desde 2023)', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(diasVacaciones), [12, 14, 16, 18, 20]);
  assert.equal(diasVacaciones(6), 22);
  assert.equal(diasVacaciones(10), 22);
  assert.equal(diasVacaciones(11), 24);
  assert.equal(diasVacaciones(16), 26);
  assert.throws(() => diasVacaciones(0), /antigüedad/);
});

test('cesantía y vejez 2026 por rango del SBC', () => {
  const r = p.imss_cuotas_patronales.cesantia_y_vejez_2026.rangos;
  const sm = p.salario_minimo_2026.general_diario;
  const uma = p.uma_2026.diaria;
  assert.equal(pctCesantia(sm, sm, uma, r), 3.15);
  // En 2026 el salario mínimo (315.04) ya vale ~2.69 UMA: los rangos de 1.01 a 2.50 UMA no se alcanzan en la zona general.
  assert.equal(pctCesantia(1.4 * uma, 1.2 * uma, uma, r), 3.676);
  assert.equal(pctCesantia(2.8 * uma, sm, uma, r), 6.026);
  assert.equal(pctCesantia(3.0 * uma, sm, uma, r), 6.026);
  assert.equal(pctCesantia(3.2 * uma, sm, uma, r), 6.361);
  assert.equal(pctCesantia(10 * uma, sm, uma, r), 7.513);
});

test('sueldo de 15,000: integración, IMSS e Infonavit cuadran con la fórmula', () => {
  const r = costoEmpleado({ sueldo: 15000 }, p);
  const diario = 180000 / 365;
  cerca(r.salarioDiario, diario);
  cerca(r.factorIntegracion, 1 + 18 / 365, 0.0001);
  cerca(r.sbcDiario, diario * (1 + 18 / 365));
  cerca(r.anual.aguinaldo, 15 * diario);
  cerca(r.anual.primaVacacional, 12 * diario * 0.25);
  cerca(r.anual.imssDetalle['Enfermedad y maternidad - cuota fija'], 0.204 * 117.31 * 365);
  cerca(r.anual.infonavit, 0.05 * r.sbcDiario * 365, 2);
  assert.equal(r.anual.isn, 0);
  assert.ok(r.estimacion && /contador/.test(r.aviso));
  assert.ok(r.anual.total > 180000 * 1.2 && r.anual.total < 180000 * 1.5, `total ${r.anual.total}`);
});

test('ISN, PTU y antigüedad suben el costo', () => {
  const base = costoEmpleado({ sueldo: 15000 }, p).anual.total;
  assert.ok(costoEmpleado({ sueldo: 15000, isn: 3 }, p).anual.total > base);
  cerca(costoEmpleado({ sueldo: 15000, ptu: 5000 }, p).anual.total, base + 5000);
  assert.ok(costoEmpleado({ sueldo: 15000, antiguedad: 6 }, p).anual.total > base);
});

test('tope de 25 UMA en sueldos altos', () => {
  const r = costoEmpleado({ sueldo: 200000 }, p);
  assert.equal(r.topeSbc, true);
  cerca(r.sbcDiario, 25 * 117.31);
});

test('errores claros: abajo del mínimo, prestaciones bajo la ley, datos faltantes', () => {
  assert.throws(() => costoEmpleado({ sueldo: 5000 }, p), /salario mínimo/);
  assert.throws(() => costoEmpleado({ sueldo: 11000, zona: 'frontera' }, p), /salario mínimo/);
  assert.throws(() => costoEmpleado({ sueldo: 15000, aguinaldo: 10 }, p), /aguinaldo/);
  assert.throws(() => costoEmpleado({ sueldo: 15000, primaVac: 20 }, p), /prima vacacional/);
  assert.throws(() => costoEmpleado({}, p), /--sueldo/);
  assert.throws(() => costoEmpleado({ sueldo: 15000, claseRiesgo: 'VI' }, p), /clase-riesgo/);
});
