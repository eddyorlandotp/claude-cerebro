// Revisa que la base de datos fiscal esté fechada, con fuente en cada dato y con la tarifa RESICO bien ordenada.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const d = JSON.parse(fs.readFileSync(new URL('../datos/fiscal-mx.json', import.meta.url), 'utf8'));

test('fecha de verificación y lista sin_verificar', () => {
  assert.equal(d.verificado, '2026-12-01');
  assert.ok(Array.isArray(d.sin_verificar) && d.sin_verificar.length > 0);
});

test('cada número 2026 y cada obligación del calendario tiene fuente https', () => {
  for (const [k, v] of Object.entries(d.numeros_2026)) assert.match(v.fuente, /^https:\/\//, k);
  for (const grupo of Object.values(d.calendario)) for (const o of grupo) assert.match(o.fuente, /^https:\/\//, o.obligacion);
});

test('tarifa RESICO personas físicas: tramos ascendentes y tope igual al límite del régimen', () => {
  const t = d.numeros_2026.resico_pf_tarifa_mensual.tramos;
  for (let i = 1; i < t.length; i++) {
    assert.ok(t[i].hasta_mensual > t[i - 1].hasta_mensual);
    assert.ok(t[i].tasa_pct > t[i - 1].tasa_pct);
  }
  assert.equal(t.at(-1).hasta_mensual, d.numeros_2026.resico_pf_limite_ingresos.valor);
  const tasa = (ingreso) => t.find((x) => ingreso <= x.hasta_mensual).tasa_pct;
  assert.equal(tasa(40000), 1.1); // ejemplo del SKILL.md: 40,000 x 1.1% = 440
  assert.equal(Math.round(40000 * tasa(40000)) / 100, 440);
});

test('las bases de las otras skills de empresa también están fechadas', () => {
  for (const ruta of ['../../legal-y-contratos/datos/legal-mx.json', '../../recursos-humanos/datos/laboral-mx.json', '../../bancos-credito-y-cobros/datos/bancos-mx.json']) {
    const x = JSON.parse(fs.readFileSync(new URL(ruta, import.meta.url), 'utf8'));
    assert.equal(x.verificado, '2026-12-01', ruta);
    assert.ok(x.sin_verificar.length > 0, ruta);
  }
});
