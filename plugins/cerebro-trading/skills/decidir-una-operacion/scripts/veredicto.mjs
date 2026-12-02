#!/usr/bin/env node
// Veredicto de una operación con números, sin red. Mismos números, mismo veredicto: no depende de quién insista.
//
//   node veredicto.mjs evaluar --p-meta 35 --p-stop 29 --gana 1.54 --pierde 1.31 --cuenta 49.46
//        [--riesgo-max 2] [--ev-min 0.1] [--ninguno 0] [--casos 290] [--tamano-minimo] [--json]
//
//   --p-meta / --p-stop  probabilidad (%) de tocar la meta o el stop en el plazo (de probabilidad.mjs)
//   --gana / --pierde    dinero que se gana en la meta y se pierde en el stop, ya con comisiones (números positivos)
//   --ninguno            resultado promedio en dinero cuando no toca ninguno (por omisión 0)
//   --riesgo-max         % máximo de la cuenta por operación según las reglas del usuario (por omisión 2)
//   --ev-min             ventaja mínima para entrar, en R (por omisión 0.1 = 10 centavos por cada peso arriesgado)
//   --casos              cuántos casos históricos respaldan las probabilidades (define la confianza)
//   --tamano-minimo      el tamaño ya es el mínimo de la bolsa: el riesgo de más se reporta como excepción, no como rechazo
import { pathToFileURL } from 'node:url';

const AYUDA = `Uso:
  node veredicto.mjs evaluar --p-meta PCT --p-stop PCT --gana N --pierde N --cuenta N
       [--riesgo-max 2] [--ev-min 0.1] [--ninguno 0] [--casos N] [--tamano-minimo] [--json]`;

const num = (v, nombre, d) => {
  if (v === undefined || v === '' || v === true) { if (d !== undefined) return d; throw new Error(`falta --${nombre}`); }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`--${nombre} debe ser un número`);
  return n;
};
const r2 = (n) => Math.round(n * 100) / 100;

/** Confianza según cuántos casos respaldan las probabilidades. Menos de 30 casos es ruido. */
export function confianzaDe(casos) {
  if (!(casos > 0)) return { nivel: 'baja', motivo: 'sin muestra histórica que respalde las probabilidades' };
  if (casos < 30) return { nivel: 'baja', motivo: `solo ${casos} casos (menos de 30 es ruido)` };
  if (casos < 200) return { nivel: 'media', motivo: `${casos} casos` };
  return { nivel: 'alta', motivo: `${casos} casos` };
}

/**
 * Veredicto: ENTRAR, ESPERAR o NO ENTRAR, con la expectativa en R y lo que tendría que cambiar para otro veredicto.
 * Es una función pura: con los mismos números da siempre lo mismo.
 */
export function evaluar({ pMeta, pStop, gana, pierde, cuenta, riesgoMax = 2, evMin = 0.1, ninguno = 0, casos = 0, tamanoMinimo = false }) {
  pMeta = num(pMeta, 'p-meta'); pStop = num(pStop, 'p-stop'); gana = num(gana, 'gana'); pierde = num(pierde, 'pierde');
  cuenta = num(cuenta, 'cuenta'); riesgoMax = num(riesgoMax, 'riesgo-max', 2); evMin = num(evMin, 'ev-min', 0.1); ninguno = num(ninguno, 'ninguno', 0);
  if (pMeta < 0 || pStop < 0 || pMeta + pStop > 100.5) throw new Error('las probabilidades van de 0 a 100 y juntas no pueden pasar de 100');
  if (!(gana > 0 && pierde > 0)) throw new Error('--gana y --pierde deben ser mayores que 0 (en dinero, ya con comisiones)');
  if (!(cuenta > 0)) throw new Error('--cuenta debe ser mayor que 0');
  const pNinguno = Math.max(0, 100 - pMeta - pStop);
  const evDinero = (pMeta * gana - pStop * pierde + pNinguno * ninguno) / 100;
  const evR = evDinero / pierde;
  const rr = gana / pierde;
  const riesgoPct = (pierde / cuenta) * 100;
  // Probabilidad de meta que haría falta (con el mismo stop) para llegar a la ventaja mínima.
  const pMetaNecesaria = Math.min(100, Math.max(0, (evMin * pierde * 100 + pStop * pierde - pNinguno * ninguno) / gana));
  const confianza = confianzaDe(num(casos, 'casos', 0));

  const avisos = [];
  let veredicto;
  let motivo;
  const excedeRiesgo = riesgoPct > riesgoMax + 1e-9;
  if (excedeRiesgo && !tamanoMinimo) {
    veredicto = 'NO ENTRAR';
    motivo = `arriesga ${r2(riesgoPct)}% de la cuenta y la regla es ${riesgoMax}%: baja el tamaño o acerca el stop a donde la idea se invalida`;
  } else if (evR <= 0) {
    veredicto = 'NO ENTRAR';
    motivo = `la expectativa es ${r2(evR)} R: en promedio pierde`;
  } else if (evR < evMin) {
    veredicto = 'ESPERAR';
    motivo = `la ventaja es ${r2(evR)} R, menor que el mínimo de ${evMin} R: hace falta mejor entrada o meta más probable`;
  } else {
    veredicto = 'ENTRAR';
    motivo = `expectativa de ${r2(evR)} R con riesgo de ${r2(riesgoPct)}% de la cuenta`;
  }
  if (excedeRiesgo && tamanoMinimo) avisos.push(`Excepción de tamaño mínimo: arriesga ${r2(riesgoPct)}% y la regla es ${riesgoMax}%. Solo vale si esa excepción está escrita en las reglas del usuario.`);
  if (rr < 1) avisos.push(`Gana ${r2(rr)} por cada 1 que arriesga: necesita acertar mucho más de la mitad de las veces que se resuelve.`);
  if (confianza.nivel === 'baja') avisos.push(`Confianza baja: ${confianza.motivo}. Un veredicto de ENTRAR con confianza baja va en tamaño mínimo o no va.`);
  if (pNinguno >= 40 && ninguno === 0) avisos.push(`${r2(pNinguno)}% de las veces no toca ni meta ni stop: define qué se hace al terminar el plazo y pásalo en --ninguno.`);

  return {
    veredicto, motivo, confianza: confianza.nivel, confianzaMotivo: confianza.motivo,
    evR: r2(evR), evDinero: r2(evDinero), rr: r2(rr), riesgoPct: r2(riesgoPct), pNinguno: r2(pNinguno),
    cambiaria: {
      pMetaNecesaria: r2(pMetaNecesaria),
      texto: veredicto === 'ENTRAR'
        ? `Dejaría de ser ENTRAR si la probabilidad de meta baja de ${r2(pMetaNecesaria)}% (hoy ${pMeta}%) o si el riesgo pasa de ${r2(Math.max(riesgoMax, riesgoPct))}% de la cuenta.`
        : `Pasaría a ENTRAR si la probabilidad de meta sube a ${r2(pMetaNecesaria)}% o más (hoy ${pMeta}%) con el riesgo dentro de ${riesgoMax}%.`,
    },
    avisos,
  };
}

export function formatear(r) {
  const lineas = [
    `VEREDICTO: ${r.veredicto} · confianza ${r.confianza} (${r.confianzaMotivo})`,
    `Motivo: ${r.motivo}.`,
    `Expectativa: ${r.evR} R (${r.evDinero >= 0 ? '+' : ''}${r.evDinero} por operación en promedio) · gana ${r.rr} por cada 1 arriesgado · riesgo ${r.riesgoPct}% de la cuenta · sin resolver ${r.pNinguno}%`,
    `Qué lo cambiaría: ${r.cambiaria.texto}`,
    ...r.avisos.map((a) => `Aviso: ${a}`),
    'Este veredicto sale de los números. Solo cambia si cambian los números (dato nuevo), no por insistir.',
  ];
  return lineas.join('\n');
}

function argumentos(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const k = a.slice(2);
    const sig = argv[i + 1];
    if (sig === undefined || sig.startsWith('--')) o[k] = true;
    else { o[k] = sig; i++; }
  }
  return o;
}

function principal(argv) {
  const a = argumentos(argv);
  if (a._[0] !== 'evaluar') { console.log(AYUDA); return a._.length ? 1 : 0; }
  try {
    const r = evaluar({
      pMeta: a['p-meta'], pStop: a['p-stop'], gana: a.gana, pierde: a.pierde, cuenta: a.cuenta,
      riesgoMax: a['riesgo-max'], evMin: a['ev-min'], ninguno: a.ninguno, casos: a.casos, tamanoMinimo: a['tamano-minimo'] === true,
    });
    console.log(a.json ? JSON.stringify(r, null, 2) : formatear(r));
    return 0;
  } catch (e) {
    console.error(`veredicto: ${e.message}\n${AYUDA}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = principal(process.argv.slice(2));
