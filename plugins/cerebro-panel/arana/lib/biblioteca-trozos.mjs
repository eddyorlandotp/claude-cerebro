// Cómo se parte cada archivo en pasajes para la biblioteca local (markdown, JSON, CSV, texto).
// Todo es puro y sin dependencias: lo usan el hilo principal y los obreros (worker_threads).
import fs from 'node:fs';
import path from 'node:path';

export const MAX_PASAJE = 1500; // caracteres por pasaje (≈ 400 tokens)
export const MAX_ARCHIVO = 1024 * 1024; // archivos más grandes no se indexan
const MAX_VALOR = 300; // en JSON, un valor larguísimo se recorta
const FILAS_CSV = 20;

const ENCABEZADO = /^(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/;
const CERCA = /^[ \t]{0,3}(```|~~~)/;

/** Quita el frontmatter (--- … ---) y dice cuántas líneas ocupaba, para no perder la numeración. */
export function sinFrontmatter(texto) {
  const lineas = texto.split(/\r?\n/);
  if (!/^---[ \t]*$/.test(lineas[0] ?? '')) return { lineas, desplazamiento: 0, titulo: '' };
  for (let i = 1; i < lineas.length; i++) {
    if (/^(---|\.\.\.)[ \t]*$/.test(lineas[i])) {
      const fm = lineas.slice(1, i).join('\n');
      const m = /^title:[ \t]*["']?(.+?)["']?[ \t]*$/m.exec(fm);
      return { lineas: lineas.slice(i + 1), desplazamiento: i + 1, titulo: m ? m[1] : '' };
    }
  }
  return { lineas, desplazamiento: 0, titulo: '' };
}

/**
 * Secciones de un markdown por encabezados de nivel ≤ `niveles` (los bloques de código no cuentan).
 * Devuelve [{ titulo, nivel, linea (1 = primera de `lineas` + desplazamiento), lineas: [...] }].
 */
const sinRelleno = (l) => l.replace(/<!--.*?-->/g, '').trim();

export function seccionesMarkdown(lineas, { niveles = 2, desplazamiento = 0, tituloInicio = '', minimo = 0 } = {}) {
  const salida = [];
  let actual = { titulo: tituloInicio, nivel: 0, linea: desplazamiento + 1, lineas: [] };
  let enCodigo = null;
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    const cerca = CERCA.exec(l);
    if (cerca) {
      if (!enCodigo) enCodigo = cerca[1];
      else if (l.trim().startsWith(enCodigo)) enCodigo = null;
    }
    const m = enCodigo || cerca ? null : ENCABEZADO.exec(l);
    if (m && m[1].length <= niveles) {
      // Un encabezado sin nada abajo ("# DataStore" seguido de "## Guardar") no es un pasaje:
      // su título pasa a ser contexto de la sección que sigue.
      // Con `minimo` (al indexar) vale para cualquier nivel, y una sección con muy poco cuerpo se pega a la anterior.
      const cuerpo = actual.lineas.slice(1).map(sinRelleno).join('').length;
      const soloTitulo = actual.nivel > 0 && cuerpo === 0 && (minimo > 0 || actual.nivel < m[1].length);
      if (!soloTitulo && actual.lineas.some((x) => x.trim())) {
        const previa = salida[salida.length - 1];
        if (minimo > 0 && cuerpo < minimo && previa) previa.lineas.push(...actual.lineas);
        else salida.push(actual);
      }
      let titulo = m[2].trim();
      if (soloTitulo) {
        titulo = `${actual.titulo} › ${titulo}`;
        if (titulo.length > 140) titulo = '…' + titulo.slice(-139);
      }
      actual = { titulo, nivel: m[1].length, linea: desplazamiento + i + 1, lineas: [] };
    }
    actual.lineas.push(l);
  }
  if (actual.lineas.some((x) => x.trim())) {
    const previa = salida[salida.length - 1];
    const cuerpo = actual.lineas.slice(1).map(sinRelleno).join('').length;
    if (minimo > 0 && actual.nivel > 0 && cuerpo < minimo && previa) previa.lineas.push(...actual.lineas);
    else salida.push(actual);
  }
  return salida;
}

/** Encabezados de reStructuredText: una línea de texto subrayada con = - ~ ^ etc. */
function seccionesRst(lineas, desplazamiento = 0) {
  const salida = [];
  let actual = { titulo: '', linea: desplazamiento + 1, lineas: [] };
  for (let i = 0; i < lineas.length; i++) {
    const sig = lineas[i + 1] ?? '';
    const l = lineas[i];
    if (l.trim() && /^([=\-~^"'`#*+])\1{2,}\s*$/.test(sig) && sig.trim().length >= l.trim().length - 2) {
      if (actual.lineas.some((x) => x.trim())) salida.push(actual);
      actual = { titulo: l.trim(), linea: desplazamiento + i + 1, lineas: [] };
    }
    actual.lineas.push(l);
  }
  if (actual.lineas.some((x) => x.trim())) salida.push(actual);
  return salida;
}

/** Parte una sección larga en pasajes de ≤ max caracteres, cortando de preferencia en líneas vacías. */
export function partirLargo({ titulo, linea, lineas }, max = MAX_PASAJE) {
  const salida = [];
  let buf = [];
  let largo = 0;
  let inicio = linea;
  const vaciar = () => {
    const texto = buf.join('\n').trim();
    if (texto) salida.push({ seccion: titulo, linea: inicio, texto });
    buf = [];
    largo = 0;
  };
  // Párrafos: grupos de líneas separados por líneas vacías.
  let parrafo = [];
  let inicioParrafo = linea;
  const meterParrafo = () => {
    if (!parrafo.length) return;
    const tam = parrafo.reduce((a, l) => a + l.length + 1, 0);
    if (largo && largo + tam > max) vaciar();
    if (!buf.length) inicio = inicioParrafo;
    if (tam > max) {
      // Párrafo enorme: por líneas, y una línea enorme por pedazos.
      let n = inicioParrafo;
      for (const l of parrafo) {
        if (largo && largo + l.length + 1 > max) vaciar();
        if (!buf.length) inicio = n;
        if (l.length > max) {
          for (let k = 0; k < l.length; k += max) {
            buf.push(l.slice(k, k + max));
            largo += max;
            vaciar();
            inicio = n;
          }
        } else {
          buf.push(l);
          largo += l.length + 1;
        }
        n++;
      }
    } else {
      buf.push(...parrafo);
      largo += tam;
    }
    parrafo = [];
  };
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (!l.trim()) {
      meterParrafo();
      if (buf.length) {
        buf.push('');
        largo += 1;
      }
      continue;
    }
    if (!parrafo.length) inicioParrafo = linea + i;
    parrafo.push(l);
  }
  meterParrafo();
  vaciar();
  return salida;
}

/** Pasajes de un markdown: por encabezados y, si una sección es larga, por párrafos. */
export function trozosMarkdown(texto, { niveles = 3, max = MAX_PASAJE } = {}) {
  const { lineas, desplazamiento, titulo } = sinFrontmatter(String(texto ?? ''));
  const secciones = seccionesMarkdown(lineas, { niveles, desplazamiento, tituloInicio: titulo, minimo: 40 });
  return secciones.flatMap((s) => partirLargo(s, max));
}

export function trozosTexto(texto, { rst = false, max = MAX_PASAJE } = {}) {
  const lineas = String(texto ?? '').split(/\r?\n/);
  const secciones = rst ? seccionesRst(lineas) : [{ titulo: '', linea: 1, lineas }];
  return secciones.flatMap((s) => partirLargo(s, max));
}

function aplanar(valor, prefijo, salida) {
  if (Array.isArray(valor)) {
    if (!valor.length) salida.push(`${prefijo}: []`);
    valor.forEach((v, i) => aplanar(v, `${prefijo}[${i}]`, salida));
  } else if (valor && typeof valor === 'object') {
    const claves = Object.keys(valor);
    if (!claves.length) salida.push(`${prefijo}: {}`);
    for (const k of claves) aplanar(valor[k], prefijo ? `${prefijo}.${k}` : k, salida);
  } else {
    let v = String(valor).replace(/\s+/g, ' ');
    if (v.length > MAX_VALOR) v = v.slice(0, MAX_VALOR - 1) + '…';
    salida.push(`${prefijo}: ${v}`);
  }
}

/** JSON aplanado en líneas `ruta.de.la.clave: valor`, un grupo de pasajes por clave de primer nivel. */
export function trozosJson(texto, { max = MAX_PASAJE } = {}) {
  let datos;
  try {
    datos = JSON.parse(String(texto ?? '').replace(/^﻿/, ''));
  } catch {
    return trozosTexto(texto, { max });
  }
  const lineaDe = (clave) => {
    const i = texto.indexOf(JSON.stringify(clave));
    return i < 0 ? 1 : texto.slice(0, i).split('\n').length;
  };
  const grupos = [];
  if (Array.isArray(datos)) {
    for (let i = 0; i < datos.length; i += FILAS_CSV) {
      const salida = [];
      datos.slice(i, i + FILAS_CSV).forEach((v, j) => aplanar(v, `[${i + j}]`, salida));
      grupos.push({ titulo: `[${i}-${Math.min(datos.length, i + FILAS_CSV) - 1}]`, linea: 1, lineas: salida });
    }
  } else if (datos && typeof datos === 'object') {
    for (const k of Object.keys(datos)) {
      const salida = [];
      aplanar(datos[k], k, salida);
      grupos.push({ titulo: k, linea: lineaDe(k), lineas: salida });
    }
  } else {
    grupos.push({ titulo: '', linea: 1, lineas: [String(datos)] });
  }
  // En JSON las líneas ya no son las del archivo: todos los pasajes del grupo apuntan a la clave.
  return grupos.flatMap((g) => partirLargo({ ...g, lineas: g.lineas }, max).map((p) => ({ ...p, linea: g.linea })));
}

/** CSV: un pasaje por cada ~20 filas, repitiendo el encabezado para que cada pasaje se entienda solo. */
export function trozosCsv(texto) {
  const lineas = String(texto ?? '').replace(/^﻿/, '').split(/\r?\n/);
  const primera = lineas.findIndex((l) => l.trim());
  if (primera < 0) return [];
  const encabezado = lineas[primera];
  const salida = [];
  let filas = [];
  let inicio = primera + 2;
  let contadas = 0; // filas de datos ya guardadas
  const vaciar = () => {
    if (!filas.length) return;
    salida.push({ seccion: `filas ${contadas + 1}-${contadas + filas.length}`, linea: inicio, texto: [encabezado, ...filas].join('\n').slice(0, 4 * MAX_PASAJE) });
    contadas += filas.length;
    filas = [];
  };
  for (let i = primera + 1; i < lineas.length; i++) {
    if (!lineas[i].trim()) continue;
    if (!filas.length) inicio = i + 1;
    filas.push(lineas[i]);
    if (filas.length >= FILAS_CSV) vaciar();
  }
  vaciar();
  if (!salida.length) salida.push({ seccion: 'encabezado', linea: primera + 1, texto: encabezado });
  return salida;
}

/** ¿Parece binario? (un byte NUL en los primeros 8 KB) */
export function esBinario(buf) {
  return buf.subarray(0, 8192).includes(0);
}

/**
 * Lee un archivo y lo parte en pasajes según su clase y extensión. Nunca lanza:
 * devuelve null si no se pudo leer, es binario o pasa del tamaño máximo.
 * clase: 'skill' (SKILL.md, por `## `), 'dato' o 'doc'.
 */
export function trocearArchivo({ ruta, clase }) {
  try {
    const buf = fs.readFileSync(ruta);
    if (buf.length > MAX_ARCHIVO || esBinario(buf)) return null;
    const texto = buf.toString('utf8');
    const ext = path.extname(ruta).toLowerCase();
    if (clase === 'skill') return trozosMarkdown(texto, { niveles: 2 });
    if (ext === '.json') return trozosJson(texto);
    if (ext === '.csv') return trozosCsv(texto);
    if (ext === '.md' || ext === '.mdx') return trozosMarkdown(texto, { niveles: 3 });
    return trozosTexto(texto, { rst: ext === '.rst' });
  } catch {
    return null;
  }
}
