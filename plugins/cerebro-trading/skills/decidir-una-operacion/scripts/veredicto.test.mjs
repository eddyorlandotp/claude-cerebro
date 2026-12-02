import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluar, confianzaDe, formatear } from './veredicto.mjs';

const base = { pMeta: 35, pStop: 29, gana: 1.54, pierde: 1.31, cuenta: 49.46 };

test('expectativa en R: probabilidad por ganancia menos probabilidad por pérdida', () => {
  const r = evaluar({ ...base, riesgoMax: 3, casos: 300 });
  // (35 × 1.54 − 29 × 1.31) / 100 = 0.1591 → 0.16 ; en R: 0.1591 / 1.31 = 0.12
  assert.equal(r.evDinero, 0.16);
  assert.equal(r.evR, 0.12);
  assert.equal(r.veredicto, 'ENTRAR');
  assert.equal(r.confianza, 'alta');
});

test('riesgo arriba de la regla: NO ENTRAR, salvo excepción de tamaño mínimo (que se avisa)', () => {
  const no = evaluar({ ...base, riesgoMax: 2 }); // 1.31 / 49.46 = 2.65%
  assert.equal(no.veredicto, 'NO ENTRAR');
  assert.match(no.motivo, /2\.65%/);
  const exc = evaluar({ ...base, riesgoMax: 2, tamanoMinimo: true, casos: 300 });
  assert.equal(exc.veredicto, 'ENTRAR');
  assert.ok(exc.avisos.some((a) => /Excepción de tamaño mínimo/.test(a)));
});

test('expectativa negativa: NO ENTRAR aunque el riesgo sea chico', () => {
  const r = evaluar({ pMeta: 25, pStop: 40, gana: 1.5, pierde: 1, cuenta: 1000 });
  assert.equal(r.veredicto, 'NO ENTRAR');
  assert.ok(r.evR < 0);
});

test('ventaja positiva pero menor al mínimo: ESPERAR, y dice qué probabilidad haría falta', () => {
  const r = evaluar({ pMeta: 41, pStop: 40, gana: 1, pierde: 1, cuenta: 1000, evMin: 0.1 });
  assert.equal(r.veredicto, 'ESPERAR');
  assert.equal(r.cambiaria.pMetaNecesaria, 50); // (0.1×100 + 40) / 1
  assert.match(r.cambiaria.texto, /50%/);
});

test('mismos números, mismo veredicto (no depende del orden ni de repetir la pregunta)', () => {
  const a = evaluar({ ...base, riesgoMax: 3 });
  const b = evaluar({ ...base, riesgoMax: 3 });
  assert.deepEqual(a, b);
});

test('confianza por tamaño de muestra', () => {
  assert.equal(confianzaDe(0).nivel, 'baja');
  assert.equal(confianzaDe(12).nivel, 'baja');
  assert.equal(confianzaDe(80).nivel, 'media');
  assert.equal(confianzaDe(290).nivel, 'alta');
  const r = evaluar({ ...base, riesgoMax: 3 });
  assert.ok(r.avisos.some((x) => /Confianza baja/.test(x)));
});

test('avisa cuando gana menos de lo que arriesga y cuando casi nunca se resuelve', () => {
  const r = evaluar({ pMeta: 30, pStop: 20, gana: 0.8, pierde: 1, cuenta: 1000, casos: 100 });
  assert.ok(r.avisos.some((x) => /por cada 1 que arriesga/.test(x)));
  assert.ok(r.avisos.some((x) => /no toca ni meta ni stop/.test(x)));
});

test('el resultado de "ninguno" entra en la cuenta', () => {
  const sin = evaluar({ pMeta: 30, pStop: 30, gana: 1, pierde: 1, cuenta: 1000 });
  const con = evaluar({ pMeta: 30, pStop: 30, gana: 1, pierde: 1, cuenta: 1000, ninguno: -0.5 });
  assert.equal(sin.evDinero, 0);
  assert.equal(con.evDinero, -0.2); // 40% × −0.5
  assert.equal(con.veredicto, 'NO ENTRAR');
});

test('entradas inválidas se rechazan con mensaje claro', () => {
  assert.throws(() => evaluar({ ...base, pMeta: 80, pStop: 40 }), /no pueden pasar de 100/);
  assert.throws(() => evaluar({ ...base, pierde: 0 }), /mayores que 0/);
  assert.throws(() => evaluar({ pStop: 29, gana: 1, pierde: 1, cuenta: 10 }), /falta --p-meta/);
});

test('la salida de texto empieza por el veredicto y dice qué lo cambiaría', () => {
  const t = formatear(evaluar({ ...base, riesgoMax: 3, casos: 300 }));
  assert.match(t.split('\n')[0], /^VEREDICTO: ENTRAR/);
  assert.match(t, /Qué lo cambiaría/);
});
