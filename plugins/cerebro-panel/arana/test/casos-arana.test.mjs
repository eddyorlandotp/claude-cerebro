// Pisos de calidad de la araña sobre casos-arana.json (casos escritos como habla el usuario).
// Los pisos quedan un poco abajo de lo logrado: un cambio que empeore una clase falla aquí en vez de pasar callado.
// Para ver el detalle: `arana evaluar --fallos` (o `--reserva`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { configConRepo, hayHermanos, temporal } from '../ayudas-de-prueba.mjs';

process.env.XDG_STATE_HOME = path.join(temporal(), 'estado');
const { construirIndice } = await import('../lib/indice.mjs');
const ev = await import('../lib/evaluar.mjs');

const RUTA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'casos-arana.json');
const opciones = { skip: !hayHermanos && 'no están los plugins hermanos del repo' };

// Logrado en el conjunto de ajuste (dic 2026): ver README, "Evaluación de la araña".
const PISOS = {
  directo: { recall: 0.95, precision: 0.75 },
  platica: { recall: 0.66, precision: 0.6 },
  continuidad: { recall: 0.83, precision: 0.7, silencio: 0.99 },
  ambiguo: { recall: 0.95, precision: 0.7, aprobados: 0.95 },
  multitema: { recall: 0.95, precision: 0.75, completos: 0.85 },
  confirmacion: { silencio: 0.94 },
  negativo: { silencio: 0.82 },
};

let cache = null;
function indice() {
  if (!cache) {
    const { configDir, base } = configConRepo();
    cache = construirIndice({ configDir, cwd: base });
  }
  return cache;
}

test('casos-arana.json está bien formado y cubre cada skill al menos dos veces', opciones, () => {
  const casos = ev.cargarCasos(RUTA);
  assert.deepEqual(ev.validarCasos(casos, indice()), []);
  assert.ok(casos.length >= 260, `${casos.length} casos`);
  for (const p of indice().plugins.filter((x) => x.nombre.startsWith('cerebro-'))) {
    for (const s of p.skills) {
      const n = s.manual ? casos.filter((c) => c.prohibidas?.includes(s.id)).length : casos.filter((c) => c.esperadas.includes(s.id)).length;
      assert.ok(n >= 2, `${s.id} aparece ${n} veces`);
    }
  }
  const reserva = casos.filter((c) => c.reserva).length / casos.length;
  assert.ok(reserva >= 0.23 && reserva <= 0.27, `reserva ${reserva}`);
  for (const clase of ev.CLASES) assert.ok(casos.some((c) => c.clase === clase && c.reserva), `la reserva no tiene ${clase}`);
});

test('pisos por clase en el conjunto de ajuste', opciones, () => {
  const r = ev.evaluar(indice(), ev.cargarCasos(RUTA), { conjunto: 'ajuste' });
  for (const [clase, pisos] of Object.entries(PISOS)) {
    const m = r.porClase[clase];
    assert.ok(m, `no hay casos de ${clase}`);
    for (const [metrica, piso] of Object.entries(pisos)) {
      assert.ok(m[metrica] >= piso, `${clase}: ${metrica} ${m[metrica]} < ${piso}. Corre \`arana evaluar --fallos\``);
    }
  }
  // Nunca se sugiere una skill manual ni una prohibida en los casos de dos sentidos.
  assert.ok(!r.fallos.some((f) => f.clase === 'ambiguo' && f.fallos.some((x) => x.tipo === 'prohibida')), 'ambiguo con prohibida');
});

test('la reserva (no se afina con ella) no se cae', opciones, () => {
  const r = ev.evaluar(indice(), ev.cargarCasos(RUTA), { conjunto: 'reserva' });
  assert.ok(r.global.recall >= 0.85, `recall ${r.global.recall}`);
  assert.ok(r.global.precision >= 0.65, `precisión ${r.global.precision}`);
  assert.ok(r.global.silencio >= 0.88, `silencio ${r.global.silencio}`);
});

test('evaluar: historia, ruido, prohibidas y multitema', () => {
  const chico = { plugins: [
    { nombre: 'web', activo: true, skills: [{ id: 'web:landing', nombre: 'landing', desc: 'Landing que convierte con CTA y precios' }] },
    { nombre: 'buscadores', activo: true, skills: [{ id: 'buscadores:seo', nombre: 'seo', desc: 'SEO técnico para Google, sitemap y meta' }] },
  ] };
  const casos = [
    { id: 'a', clase: 'directo', mensaje: 'hazme una landing con precios', esperadas: ['web:landing'] },
    { id: 'b', clase: 'negativo', mensaje: 'hola', esperadas: [] },
    { id: 'c', clase: 'multitema', mensaje: 'landing con precios y seo para google con sitemap', esperadas: ['web:landing', 'buscadores:seo'] },
    { id: 'd', clase: 'ambiguo', mensaje: 'landing con precios', esperadas: ['web:landing'], prohibidas: ['web:landing'] },
  ];
  const r = ev.evaluar(chico, casos, { conjunto: 'todo' });
  assert.equal(r.porClase.directo.recall, 1);
  assert.equal(r.porClase.negativo.silencio, 1);
  assert.equal(r.porClase.multitema.completos, 1);
  assert.deepEqual(r.fallosPorClase, { ambiguo: ['d'] });
  assert.deepEqual([...ev.historiaDe(['roblox studio', 'roblox luau'])], ['studi', 'roblox', 'luau']); // el más reciente al final
  assert.equal(ev.historiaDe([]), null);
  assert.ok(ev.formatear(r, { fallos: true }).includes('ambiguo'));
});
