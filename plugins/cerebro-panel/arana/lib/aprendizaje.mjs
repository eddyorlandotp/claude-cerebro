// La araña aprende de lo que pasa, sin IA: cuenta cuántas veces sugirió cada skill y cuántas de esas
// veces Claude de verdad la usó en ese mismo turno. Lo que se sugiere mucho y nunca se usa pierde
// confianza (deja de estorbar); lo que se usa gana un poco. Todo en un archivo local.
//
// Archivo: <carpeta de datos>/aprendizaje.json → { v: 1, skills: { "<id>": { sug, uso, ultima } } }
import path from 'node:path';
import { dirDatos, leerJSON, escribirAtomico } from './rutas.mjs';

const ruta = () => path.join(dirDatos(), 'aprendizaje.json');

export function leerAprendizaje() {
  const j = leerJSON(ruta(), null);
  return j && j.v === 1 && j.skills && typeof j.skills === 'object' ? j : { v: 1, skills: {} };
}

/**
 * Factor por el que se multiplica el puntaje de una skill (0.6 … 1.15).
 * - Sin historial suficiente (< 4 sugerencias): 1, no se juzga.
 * - Sugerida ≥ 4 veces y nunca usada: baja; más fuerte mientras más veces se ignoró.
 * - Usada: sube según la proporción de veces que sirvió.
 */
export function factorDe(registro) {
  if (!registro) return 1;
  const sug = Number(registro.sug) || 0;
  const uso = Math.min(Number(registro.uso) || 0, sug);
  if (sug < 4) return 1;
  if (uso === 0) return sug >= 10 ? 0.6 : sug >= 7 ? 0.7 : 0.82;
  const tasa = uso / sug;
  return tasa >= 0.5 ? 1.15 : tasa >= 0.25 ? 1.08 : tasa >= 0.1 ? 1 : 0.9;
}

/** ¿El id usado corresponde al sugerido? (una skill leída por ruta trae solo su nombre, sin plugin) */
export function coincide(sugerida, usada) {
  if (!sugerida || !usada) return false;
  if (sugerida === usada) return true;
  const nombre = (x) => String(x).split(':').pop();
  return nombre(sugerida) === nombre(usada);
}

/**
 * Cierra un turno: cada skill sugerida cuenta como sugerida; si aparece entre las usadas, también como usada.
 * Nunca lanza (contar es opcional).
 */
export function registrarTurno(sugeridas, usadas) {
  if (!sugeridas?.length) return;
  try {
    const a = leerAprendizaje();
    const hoy = new Date().toISOString().slice(0, 10);
    for (const id of new Set(sugeridas)) {
      const r = a.skills[id] ?? { sug: 0, uso: 0 };
      r.sug += 1;
      if ((usadas ?? []).some((u) => coincide(id, u))) r.uso += 1;
      r.ultima = hoy;
      a.skills[id] = r;
    }
    escribirAtomico(ruta(), JSON.stringify(a) + '\n');
  } catch {
    // sin aprendizaje este turno
  }
}

/** Ids de skills que la araña sugirió en el texto de su aviso ("[araña] Skills que encajan: a:b, c:d …"). */
export function idsDeAviso(texto) {
  const t = String(texto ?? '');
  if (!t.includes('[araña]')) return [];
  // Solo la parte de skills (las recetas no son skills).
  const parte = t.split(/\[araña\] (Receta|Este error)/)[0];
  return [...new Set([...parte.matchAll(/([a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9-]*)/g)].map((m) => m[1]))];
}

/**
 * Recalcula todo desde los transcripts guardados (la verdad completa): por cada turno, qué sugirió la
 * araña y qué skills cargó Claude antes del siguiente mensaje del usuario. Reemplaza los conteos.
 */
export async function aprenderDeHistorial({ configDir, maxArchivos = 300 } = {}) {
  const fs = await import('node:fs');
  const readline = await import('node:readline');
  const { textoHumano } = await import('./mensaje.mjs');
  const { Interprete } = await import('../../servidor/lib/transcript.mjs');
  const raiz = path.join(configDir, 'projects');
  const archivos = [];
  try {
    for (const d of fs.readdirSync(raiz)) {
      let hijos = [];
      try { hijos = fs.readdirSync(path.join(raiz, d)); } catch { continue; }
      for (const f of hijos) if (f.endsWith('.jsonl')) archivos.push(path.join(raiz, d, f));
    }
  } catch {
    return { archivos: 0, turnos: 0, skills: 0 };
  }
  archivos.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  const conteo = {};
  let turnos = 0;
  for (const archivo of archivos.slice(0, maxArchivos)) {
    const it = new Interprete({ sesion: path.basename(archivo, '.jsonl') });
    let sugeridas = [];
    let usadas = [];
    const cerrar = () => {
      if (sugeridas.length) {
        turnos++;
        for (const id of new Set(sugeridas)) {
          const r = conteo[id] ?? { sug: 0, uso: 0 };
          r.sug += 1;
          if (usadas.some((u) => coincide(id, u))) r.uso += 1;
          conteo[id] = r;
        }
      }
      sugeridas = [];
      usadas = [];
    };
    // Por líneas: hay transcripts de cientos de MB (capturas) y uno de más de 512 MB no cabe en un texto.
    let entrada;
    try { fs.accessSync(archivo, fs.constants.R_OK); entrada = fs.createReadStream(archivo); } catch { continue; }
    let automatico = false; // el último mensaje fue un aviso de la app: lo sugerido ahí no cuenta contra la skill
    for await (const l of readline.createInterface({ input: entrada, crlfDelay: Infinity })) {
      if (!l) continue;
      // El aviso de la araña llega como adjunto del hook justo después del mensaje del usuario.
      if (l.includes('[araña]') && l.includes('"hook_success"')) {
        try {
          const j = JSON.parse(l);
          if (j.attachment?.hookEvent === 'UserPromptSubmit' && !automatico) sugeridas.push(...idsDeAviso(j.attachment.content ?? j.attachment.stdout));
        } catch { /* línea rara */ }
        continue;
      }
      for (const e of it.linea(l)) {
        if (e.tipo === 'prompt' && !e.enCola) {
          cerrar();
          automatico = typeof e.texto === 'string' && textoHumano(e.texto).length < 6;
        }
        else if (e.tipo === 'skill_usada' && e.id) usadas.push(String(e.id));
      }
    }
    cerrar();
  }
  const a = { v: 1, skills: {}, historial: { fecha: new Date().toISOString(), archivos: Math.min(archivos.length, maxArchivos), turnos } };
  const hoy = new Date().toISOString().slice(0, 10);
  for (const [id, r] of Object.entries(conteo)) a.skills[id] = { ...r, ultima: hoy };
  escribirAtomico(ruta(), JSON.stringify(a) + '\n');
  return { archivos: a.historial.archivos, turnos, skills: Object.keys(conteo).length };
}
