import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leerExperimentos, evaluar, ranking, partirLinea } from './experimentos.mjs';

const HOY = Date.parse('2026-12-01T00:00:00Z');
const base = {
  id: 'T', hipotesis: '', presupuesto: 1000, gastado: 500, ingresos: 1000,
  inicio: Date.parse('2026-11-01T00:00:00Z'), fin: Date.parse('2026-12-31T00:00:00Z'),
  metrica: 'm', meta: 10, valor: 12, estado: 'activo',
};

test('escalar cuando cumple meta y ROI', () => {
  const r = evaluar(base, HOY);
  assert.equal(r.veredicto, 'escalar');
  assert.equal(r.roi, 1);
  assert.equal(r.diasRestantes, 30);
});

test('umbral de escalar configurable: ROI 100% no alcanza si se pide 150%', () => {
  assert.equal(evaluar(base, HOY, { roiEscalar: 1.5 }).veredicto, 'seguir');
});

test('cortar por pasarse del tope aunque el ROI sea bueno', () => {
  assert.equal(evaluar({ ...base, gastado: 1200, ingresos: 5000 }, HOY).veredicto, 'cortar');
});

test('cortar si venció sin llegar a la meta', () => {
  const e = { ...base, fin: Date.parse('2026-11-25T00:00:00Z'), valor: 3 };
  assert.equal(evaluar(e, HOY).veredicto, 'cortar');
});

test('cortar a media vida con ROI negativo', () => {
  const e = { ...base, ingresos: 100, valor: 2 }; // 30 de 60 días, ROI -80%
  assert.equal(evaluar(e, HOY).veredicto, 'cortar');
});

test('sin datos suficientes: pocos días o sin valor', () => {
  const nuevo = { ...base, inicio: Date.parse('2026-11-25T00:00:00Z') };
  assert.equal(evaluar(nuevo, HOY).veredicto, 'sin datos suficientes');
  assert.equal(evaluar({ ...base, valor: null }, HOY).veredicto, 'sin datos suficientes');
  assert.equal(evaluar({ ...base, gastado: 0, ingresos: 0, valor: null }, HOY).roi, null);
});

test('cerrados no se reevalúan y el ranking pone activos por ROI', () => {
  const lista = [
    { ...base, id: 'bajo', ingresos: 600 },
    { ...base, id: 'cerrado', estado: 'cerrado', ingresos: 99999 },
    { ...base, id: 'alto', ingresos: 2000 },
  ];
  const r = ranking(lista, HOY);
  assert.deepEqual(r.map((x) => x.id), ['alto', 'bajo', 'cerrado']);
  assert.equal(r[2].veredicto, 'cerrado');
});

test('la plantilla se lee y da veredictos variados', () => {
  const exp = leerExperimentos(fs.readFileSync(new URL('../plantillas/experimentos.csv', import.meta.url), 'utf8'));
  assert.equal(exp.length, 5);
  assert.equal(exp[0].hipotesis.includes(','), true);
  const r = Object.fromEntries(ranking(exp, HOY).map((x) => [x.id, x.veredicto]));
  assert.equal(r.E1, 'escalar');
  assert.equal(r.E3, 'cortar');
  assert.equal(r.E4, 'sin datos suficientes');
  assert.equal(r.E5, 'cortado');
});

test('errores claros', () => {
  assert.deepEqual(partirLinea('a,"b,c",d'), ['a', 'b,c', 'd']);
  assert.throws(() => leerExperimentos('id,gastado\nx,1\n'), /falta la columna/);
  assert.throws(() => leerExperimentos('id,presupuesto,gastado,ingresos,inicio,fin\nx,1,1,1,ayer,2026-01-01\n'), /fecha inválida/);
  assert.throws(() => leerExperimentos('id,presupuesto,gastado,ingresos,inicio,fin,estado\nx,1,1,1,2026-01-01,2026-02-01,pausa\n'), /estado debe ser/);
});
