#!/usr/bin/env node
// La araña: utilidad local (sin red; la única IA es el modelo local opcional en 127.0.0.1) que indexa las skills instaladas, recomienda
// las que encajan con un texto, las entrega por ruta y guarda el hilo de la sesión.
//
//   arana indice [--json]              reconstruye y muestra el índice de skills
//   arana recomendar "<texto>" [--json]
//   arana buscar "<texto>" [-k 5]      como recomendar pero sin umbral
//   arana evaluar [casos.json] [--json] [--fallos] [--reserva|--todo]   recall, precisión y silencio contra casos
//   arana leer <id|nombre>             imprime una skill lista para usarse (aunque su plugin esté apagado)
//   arana leer <id> --indice|--seccion "<texto>"   solo la lista de secciones, o solo la que encaja
//   arana biblioteca indexar|buscar "<consulta>"|estado   búsqueda de texto completo local (SQLite FTS5)
//                                      sobre skills, sus datos y los espejos de documentación
//   arana hilo <transcript> [--md]     resumen extractivo de una sesión
//   arana modo ligero|completo|estado
//   arana espejo listar|agregar <url>|actualizar [nombre]|ruta [carpeta]
//   arana receta agregar|listar|buscar|quitar   soluciones ya conocidas que la araña susurra
//   arana citas <archivo|-> [--red]    revisa las referencias de un texto antes de entregarlo
//   arana local estado|prender|apagar  modelo local (Ollama, solo 127.0.0.1:11434), bajo demanda
//   arana resumir <archivo|-> [--palabras 150] [--enfoque "..."]   resumen local (map-reduce si es largo)
//   arana preguntar <archivo|-> "<pregunta>"   respuesta local solo con el texto, citando líneas
//   arana vigilante estado|iniciar|detener|correr   apaga Ollama y el panel cuando Claude se cierra
//   arana hook <Evento>                lo llaman los hooks del plugin (JSON por stdin)
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const comando = args[0];

function bandera(nombre) {
  const i = args.indexOf(nombre);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
}

function opcion(nombres, defecto) {
  for (const n of nombres) {
    const i = args.indexOf(n);
    if (i >= 0 && i + 1 < args.length) {
      const v = args[i + 1];
      args.splice(i, 2);
      return v;
    }
  }
  return defecto;
}

// Si quien lee cierra la tubería (p. ej. `arana indice | head`), se termina en silencio.
process.stdout.on('error', (e) => {
  if (e && e.code === 'EPIPE') process.exit(0);
});
const decir = (t = '') => process.stdout.write(t + '\n');
const quejarse = (t) => process.stderr.write(t + '\n');

// ---------------------------------------------------------------- hook (camino rápido, fail-open)

async function correrGancho(evento) {
  // Pase lo que pase, un hook de la araña termina en 0 y pronto.
  const salir = () => process.exit(0);
  const reloj = setTimeout(salir, 4000);
  reloj.unref?.();
  process.on('uncaughtException', salir);
  process.on('unhandledRejection', salir);
  try {
    let cruda = '';
    if (!process.stdin.isTTY) {
      try {
        cruda = fs.readFileSync(0, 'utf8');
      } catch {
        cruda = '';
      }
    }
    let entrada = {};
    try {
      entrada = cruda.trim() ? JSON.parse(cruda) : {};
    } catch {
      entrada = {};
    }
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) entrada = {};
    const { GANCHOS } = await import('../lib/ganchos.mjs');
    const funcion = GANCHOS[evento];
    if (!funcion) return;
    const texto = await funcion(entrada);
    // Texto plano (UserPromptSubmit, SessionStart) o JSON (eventos donde el texto plano no llega a Claude).
    if (texto) process.stdout.write((typeof texto === 'string' ? texto : JSON.stringify(texto)) + '\n');
  } catch (e) {
    if (process.env.ARANA_DEPURAR) quejarse(`[araña] ${evento}: ${e?.stack ?? e}`);
  }
}

// ---------------------------------------------------------------- comandos

async function cmdIndice() {
  const json = bandera('--json');
  const { obtenerIndice, todasLasSkills } = await import('../lib/indice.mjs');
  const indice = obtenerIndice({ cwd: process.cwd(), forzar: true });
  if (json) {
    // Sin los pesos de búsqueda, que solo le sirven al recomendador.
    const limpio = {
      ...indice,
      plugins: indice.plugins.map((p) => ({ ...p, skills: p.skills.map(({ terminos, ...s }) => s) })),
    };
    decir(JSON.stringify(limpio, null, 2));
    return;
  }
  const todas = todasLasSkills(indice);
  decir(`${indice.plugins.length} plugins, ${todas.length} skills (${todas.filter((s) => !s.activo).length} de plugins apagados)`);
  for (const p of indice.plugins) {
    const extras = Object.entries(p.extras ?? {}).filter(([, v]) => v).map(([k]) => k).join('+');
    decir(`${p.activo ? 'prendido' : 'apagado '}  ${p.nombre.padEnd(30)} ${String(p.skills.length).padStart(3)} skills${extras ? '  [' + extras + ']' : ''}`);
  }
}

async function cmdRecomendar() {
  const json = bandera('--json');
  const k = Number(opcion(['-k', '--k'], 3)) || 3;
  const texto = args.slice(1).join(' ');
  if (!texto) return uso(2);
  const [{ obtenerIndice }, { recomendar }, { leerModo }] = await Promise.all([
    import('../lib/indice.mjs'), import('../lib/recomendar.mjs'), import('../lib/modo.mjs'),
  ]);
  const lista = recomendar(obtenerIndice({ cwd: process.cwd() }), texto, { k, modo: leerModo() });
  if (json) {
    decir(JSON.stringify(lista.map(({ id, puntaje, activo }) => ({ id, puntaje, activo }))));
    return;
  }
  if (!lista.length) return decir('(sin coincidencia clara)');
  for (const r of lista) decir(`${r.puntaje.toFixed(2)}  ${r.id}${r.activo ? '' : '  (plugin apagado)'}`);
}

async function cmdEvaluar() {
  const json = bandera('--json');
  const conFallos = bandera('--fallos');
  const conjunto = bandera('--reserva') ? 'reserva' : bandera('--todo') ? 'todo' : 'ajuste';
  const { fileURLToPath } = await import('node:url');
  const archivo = args[1] ? path.resolve(args[1]) : path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'test', 'casos-arana.json');
  const [{ obtenerIndice }, ev, { leerModo }] = await Promise.all([
    import('../lib/indice.mjs'), import('../lib/evaluar.mjs'), import('../lib/modo.mjs'),
  ]);
  const indice = obtenerIndice({ cwd: process.cwd() });
  const casos = ev.cargarCasos(archivo);
  const problemas = ev.validarCasos(casos, indice);
  // Con el índice instalado puede faltar algún plugin: se avisa, pero se evalúa igual.
  if (problemas.length && !json) quejarse(`(${problemas.length} avisos sobre los casos; el primero: ${problemas[0]})`);
  const reporte = ev.evaluar(indice, casos, { modo: leerModo(), conjunto });
  decir(json ? JSON.stringify(ev.aJSON(reporte, { fallos: conFallos }), null, 2) : ev.formatear(reporte, { fallos: conFallos }));
}

async function cmdBuscar() {
  const json = bandera('--json');
  const k = Math.max(1, Math.min(20, Number(opcion(['-k', '--k'], 5)) || 5));
  const texto = args.slice(1).join(' ');
  if (!texto) return uso(2);
  const [{ obtenerIndice }, { buscar }, { leerModo }, { descCorta }] = await Promise.all([
    import('../lib/indice.mjs'), import('../lib/recomendar.mjs'), import('../lib/modo.mjs'), import('../lib/texto.mjs'),
  ]);
  const lista = buscar(obtenerIndice({ cwd: process.cwd() }), texto, { k });
  if (json) {
    decir(JSON.stringify(lista.map(({ id, puntaje, activo, ruta }) => ({ id, puntaje, activo, ruta }))));
    return;
  }
  if (!lista.length) return decir('(ninguna skill local se parece a eso)');
  const ligero = leerModo() === 'ligero';
  for (const r of lista) {
    const nota = r.manual ? ' (solo manual)' : !r.activo && !ligero ? ' (plugin apagado)' : '';
    decir(`${r.id} — ${descCorta(r.desc, 90)}${nota}`);
  }
}

async function cmdLeer() {
  // Se sacan antes de leer $ARGUMENTS (lo que sobra después del id).
  const verIndice = bandera('--indice');
  const seccion = opcion(['--seccion'], null);
  const consulta = args[1];
  if (!consulta) return uso(2);
  const { obtenerIndice, buscarSkill, leerFrontmatter } = await import('../lib/indice.mjs');
  const indice = obtenerIndice({ cwd: process.cwd() });
  const { skill, candidatas } = buscarSkill(indice, consulta);
  if (!skill) {
    if (candidatas.length) {
      quejarse(`"${consulta}" no es un id exacto. ¿Cuál de estas?`);
      for (const c of candidatas) quejarse(`  ${c.id}`);
    } else {
      quejarse(`No encontré la skill "${consulta}". Prueba: arana buscar "<tema>"`);
    }
    process.exitCode = 1;
    return;
  }
  let crudo;
  try {
    crudo = fs.readFileSync(skill.ruta, 'utf8');
  } catch (e) {
    quejarse(`No pude leer ${skill.ruta}: ${e.message}`);
    process.exitCode = 1;
    return;
  }
  const plugin = indice.plugins.find((p) => (p.clave ?? p.nombre) === skill.clavePlugin);
  const raiz = plugin?.raiz ?? skill.dir;
  const datos = path.join(indice.configDir, 'plugins', 'data', String(skill.clavePlugin).replace(/[^A-Za-z0-9_-]/g, '-'));
  const sustituir = (t) => {
    t = t.replaceAll('${CLAUDE_SKILL_DIR}', skill.dir).replaceAll('${CLAUDE_PLUGIN_ROOT}', raiz).replaceAll('${CLAUDE_PLUGIN_DATA}', datos);
    const extra = args.slice(2).join(' ');
    return extra ? t.replaceAll('$ARGUMENTS', extra) : t;
  };
  const crudoCuerpo = leerFrontmatter(crudo).cuerpo;
  if (verIndice || seccion !== null) return leerSecciones({ skill, crudo, crudoCuerpo, sustituir, verIndice, seccion });
  const cuerpo = sustituir(crudoCuerpo.replace(/^\s*\n/, ''));
  decir(`# skill ${skill.id} · carpeta: ${skill.dir}`);
  if (/(^|\s)!`[^`]+`/.test(cuerpo)) decir('(nota: esta skill trae comandos !`...` que aquí no se ejecutan; córrelos tú si hacen falta)');
  decir(cuerpo.trimEnd());
}

/** `arana leer <id> --indice` (lista de secciones) o `--seccion "<texto>"` (solo lo que encaja). */
async function leerSecciones({ skill, crudo, crudoCuerpo, sustituir, verIndice, seccion }) {
  const { seccionesDeSkill, elegirSecciones } = await import('../lib/biblioteca.mjs');
  const lineas = crudoCuerpo.split('\n');
  const desplazamiento = Math.max(0, crudo.split(/\r?\n/).length - lineas.length);
  const secciones = await seccionesDeSkill(lineas, desplazamiento);
  decir(`# skill ${skill.id} · carpeta: ${skill.dir}`);
  const indice = () => {
    decir(`Secciones (lee una con: arana leer ${skill.id} --seccion "<título>"):`);
    for (const s of secciones) decir(`  L${String(s.linea).padEnd(5)} ${String(s.lineas.length).padStart(4)} líneas  ${s.titulo}`);
  };
  if (verIndice) return indice();
  const elegidas = elegirSecciones(secciones, seccion);
  if (!elegidas.length) {
    decir(`(ninguna sección encaja con "${seccion}")`);
    return indice();
  }
  decir(elegidas.map((s) => sustituir(s.lineas.join('\n')).trim()).join('\n\n'));
}

async function cmdBiblioteca() {
  const sub = args[1] ?? 'estado';
  const b = await import('../lib/biblioteca.mjs');
  if (!['indexar', 'buscar', 'estado'].includes(sub)) return uso(2);
  if (!(await b.cargarSqlite())) {
    quejarse(b.SIN_SQLITE);
    process.exitCode = 1;
    return;
  }
  const { legible } = await import('../lib/espejos.mjs');
  const comoConstruir = 'Aún no hay biblioteca local. Constrúyela con: arana biblioteca indexar   (tarda unos minutos la primera vez)';
  if (sub === 'indexar') {
    let skills = bandera('--skills');
    let docs = bandera('--docs');
    if (!skills && !docs) skills = docs = true;
    // Lanzada por el hook de arranque: prioridad baja para no estorbar al usuario.
    if (bandera('--fondo')) {
      try {
        (await import('node:os')).setPriority(19);
      } catch {
        // sin permiso: sigue con la prioridad normal
      }
    }
    const hilos = Math.max(1, Math.min(32, Math.floor(Number(opcion(['--hilos'], b.hilosPorDefecto()))) || 1));
    const r = await b.indexar({ skills, docs, hilos, cwd: process.cwd() });
    if (r.ocupado) return decir('Ya hay otra indexación corriendo; espera a que termine.');
    decir(`Indexé ${r.archivos} archivos nuevos o cambiados (${r.pasajes} pasajes) y quité ${r.quitados}` +
      `${r.saltados ? `; salté ${r.saltados} de más de 1 MB` : ''}.`);
    decir(`Total: ${r.totalArchivos} archivos, ${r.totalPasajes} pasajes · ${r.segundos.toFixed(1)} s con ${r.hilos} hilo${r.hilos === 1 ? '' : 's'} · base ${legible(r.bytes)} (${b.rutaDb()})`);
    return;
  }
  if (sub === 'estado') {
    const e = await b.estado();
    if (e.sinDb) return decir(comoConstruir);
    decir(`Biblioteca: ${b.rutaDb()} · ${legible(e.bytes)} · ${e.archivos} archivos · último índice ${e.ultimo ?? '?'}`);
    for (const t of e.porTipo) decir(`  ${t.tipo.padEnd(6)} ${String(t.pasajes).padStart(7)} pasajes  ${String(t.archivos).padStart(6)} archivos`);
    if (e.porEspejo.length) decir('Espejos:');
    for (const m of e.porEspejo) decir(`  ${m.origen.padEnd(34)} ${String(m.pasajes).padStart(7)} pasajes  ${String(m.archivos).padStart(6)} archivos`);
    return;
  }
  const json = bandera('--json');
  const k = Math.max(1, Math.min(20, Number(opcion(['-k', '--k'], 5)) || 5));
  const tipo = opcion(['--tipo'], null);
  const espejo = opcion(['--espejo'], null);
  if (tipo && !['skill', 'dato', 'doc'].includes(tipo)) {
    quejarse('--tipo debe ser skill, dato o doc');
    process.exitCode = 2;
    return;
  }
  const texto = args.slice(2).join(' ').trim();
  if (!texto) {
    quejarse('Uso: arana biblioteca buscar "<consulta>" [-k 5] [--tipo skill|dato|doc] [--espejo <nombre>] [--json]');
    process.exitCode = 2;
    return;
  }
  const r = await b.buscarPasajes(texto, { k, tipo, espejo });
  if (r.sinDb) {
    if (json) return decir('[]');
    decir(comoConstruir);
    return;
  }
  if (json) {
    decir(JSON.stringify(r.hits.map((h) => ({ tipo: h.tipo, origen: h.origen, seccion: h.seccion, archivo: h.archivo, linea: h.linea, ruta: h.ruta, puntaje: h.puntaje, texto: b.recortarPasaje(h.texto, r.raices) }))));
    return;
  }
  if (!r.raices.length) return decir('(la consulta no tiene palabras buscables)');
  if (!r.hits.length) return decir('(nada en la biblioteca local encaja; prueba otras palabras o busca en la web)');
  decir(b.formatearHits(r.hits, r.raices));
  if (r.hits.some((h) => h.tipo === 'doc')) {
    const { dirEspejos } = await import('../lib/espejos.mjs');
    const dir = dirEspejos();
    if (dir) decir(`\n(rutas de docs relativas a ${dir}${path.sep}<espejo>)`);
  }
}

async function cmdHilo() {
  const md = bandera('--md');
  const ruta = args[1];
  if (!ruta) return uso(2);
  const [{ Hilo }, { Interprete }] = await Promise.all([import('../lib/hilo.mjs'), import('../../servidor/lib/transcript.mjs')]);
  let contenido;
  try {
    contenido = fs.readFileSync(ruta, 'utf8');
  } catch (e) {
    quejarse(`No pude leer ${ruta}: ${e.message}`);
    process.exitCode = 1;
    return;
  }
  const interprete = new Interprete();
  const hilo = new Hilo();
  for (const l of contenido.split('\n')) for (const e of interprete.linea(l)) hilo.ingerir(e);
  decir(md ? hilo.aMarkdown() : JSON.stringify(hilo.resumen(), null, 2));
}

async function cmdModo() {
  const sub = args[1] ?? 'estado';
  const json = bandera('--json');
  const m = await import('../lib/modo.mjs');
  if (!['ligero', 'completo', 'estado'].includes(sub)) return uso(2);
  if (!m.existeClaude()) {
    quejarse('No encuentro el comando `claude` en el PATH; lo necesito para medir y para prender/apagar plugins.');
    process.exitCode = 1;
    return;
  }
  const pintar = (e) =>
    `modo ${e.modo}: ${e.prendidos} plugins prendidos, ${e.apagados} apagados · contexto fijo ≈ ${e.tokensFijos.toLocaleString('es-MX')} tokens por sesión` +
    (e.sinMedir.length ? ` (sin medir: ${e.sinMedir.length})` : '');
  if (sub === 'estado') {
    const e = await m.estadoModo({});
    if (json) return decir(JSON.stringify(e, null, 2));
    decir(pintar(e));
    if (e.desfase.length) {
      decir(`OJO: el modo guardado es ligero, pero ${e.desfase.length} plugins fuera del núcleo están prendidos otra vez (pasa al reinstalar o actualizar plugins).`);
      decir('     Para volver a apagarlos: arana modo ligero   ·   Para dejar todo prendido: arana modo completo');
    }
    decir(`skills al alcance de la araña en plugins apagados: ${e.skillsApagadas} (≈ ${e.tokensApagados.toLocaleString('es-MX')} tokens que no se cargan)`);
    for (const f of [...e.filas].sort((a, b) => (b.costo ?? 0) - (a.costo ?? 0))) {
      decir(`  ${f.activo ? 'prendido' : 'apagado '}  ${String(f.costo ?? '?').padStart(6)} tok  ${f.clave}${f.nucleo ? '  (núcleo)' : ''}`);
    }
    return;
  }
  const avisar = (t) => quejarse('  ' + t);
  if (sub === 'ligero') {
    const r = await m.aLigero({ avisar });
    if (json) return decir(JSON.stringify(r, null, 2));
    decir(`antes:   ${pintar(r.antes)}`);
    decir(`después: ${pintar(r.despues)}`);
    decir(`apagados ahora: ${r.apagados.length}${r.fallos.length ? ` · fallaron: ${r.fallos.map((f) => f.clave).join(', ')}` : ''}`);
    decir('Los cambios aplican en la próxima sesión de Claude Code (o con /reload-plugins). Para regresar: arana modo completo');
    if (r.fallos.length) process.exitCode = 1;
    return;
  }
  const r = await m.aCompleto({ avisar });
  if (json) return decir(JSON.stringify(r, null, 2));
  if (r.sinFoto) return decir(`No había un modo ligero que deshacer. ${pintar(r.antes)}`);
  decir(`antes:   ${pintar(r.antes)}`);
  decir(`después: ${pintar(r.despues)}`);
  decir(`restaurados: ${r.cambios.length}${r.fallos.length ? ` · fallaron: ${r.fallos.map((f) => f.clave).join(', ')} (la foto se conserva: vuelve a correr el comando)` : ''}`);
  if (r.fallos.length) process.exitCode = 1;
}

async function cmdEspejo() {
  const sub = args[1] ?? 'listar';
  const e = await import('../lib/espejos.mjs');
  const mostrarUnidades = () => {
    decir('Aún no hay carpeta de espejos. Unidades montadas con espacio libre:');
    for (const u of e.unidades()) decir(`  ${u.punto.padEnd(34)} ${e.legible(u.libre).padStart(9)} libres  (${u.tipo})`);
    decir('Pregúntale al usuario en cuál guardarlos y configúrala con: arana espejo ruta <carpeta>');
  };
  if (sub === 'ruta') {
    if (args[2]) return decir(`Carpeta de espejos: ${e.fijarDir(args[2])}`);
    const dir = e.dirEspejos();
    if (dir) return decir(dir);
    mostrarUnidades();
    process.exitCode = 3;
    return;
  }
  if (sub === 'listar') {
    const dir = e.dirEspejos();
    const hay = e.instalados(dir);
    if (dir) {
      decir(`Carpeta: ${dir}`);
      for (const x of hay) decir(`  descargado  ${x.nombre.padEnd(28)} ${x.actualizado ? x.actualizado.toISOString().slice(0, 10) : '?'}  ${x.ruta}`);
      if (!hay.length) decir('  (ninguno descargado todavía)');
    } else {
      mostrarUnidades();
    }
    const nombres = new Set(hay.map((x) => x.nombre));
    decir('Sugeridos (arana espejo agregar <nombre>):');
    for (const s of e.sugeridos()) {
      if (nombres.has(s.nombre)) continue;
      decir(`  ${s.nombre.padEnd(22)} ${String(s.tamano ?? '?').padEnd(9)} ${s.tema}`);
    }
    return;
  }
  if (sub === 'agregar') {
    if (!args[2]) return uso(2);
    if (!e.dirEspejos()) {
      mostrarUnidades();
      process.exitCode = 3;
      return;
    }
    try {
      const r = e.agregar(args[2]);
      decir(r.yaEstaba ? `Ya estaba: ${r.ruta}` : `Descargado en ${r.ruta}`);
      if (r.faltantes?.length) decir(`Ojo: el repo ya no tiene ${r.faltantes.join(', ')}; revisa dónde quedó su documentación.`);
    } catch (err) {
      quejarse(err.message);
      process.exitCode = 1;
    }
    return;
  }
  if (sub === 'actualizar') {
    const lista = e.actualizar(args[2] ?? null);
    if (!lista.length) decir('No hay espejos que actualizar.');
    for (const r of lista) decir(`${r.ok ? 'ok   ' : 'FALLÓ'} ${r.nombre}: ${r.detalle}`);
    if (lista.some((r) => !r.ok)) process.exitCode = 1;
    return;
  }
  uso(2);
}

async function cmdAprender() {
  const { aprenderDeHistorial, leerAprendizaje, factorDe } = await import('../lib/aprendizaje.mjs');
  const { dirConfig } = await import('../lib/rutas.mjs');
  if (args[1] !== 'ver') {
    // Archivo de pid para que el vigilante pueda detenerlo si Claude se cierra a media corrida.
    const { dirDatos, asegurarDir } = await import('../lib/rutas.mjs');
    const archivoPid = path.join(asegurarDir(dirDatos()), 'aprender.pid');
    fs.writeFileSync(archivoPid, `${process.pid}\n`);
    let r;
    try {
      r = await aprenderDeHistorial({ configDir: dirConfig() });
    } finally {
      fs.rmSync(archivoPid, { force: true });
    }
    decir(`Aprendí de ${r.archivos} conversaciones: ${r.turnos} turnos con sugerencias, ${r.skills} skills con historial.`);
  }
  const a = leerAprendizaje();
  const filas = Object.entries(a.skills).sort((x, y) => y[1].sug - x[1].sug).slice(0, 25);
  for (const [id, r] of filas) decir(`  ${String(r.sug).padStart(3)} sugerida  ${String(r.uso).padStart(3)} usada  ×${factorDe(r).toFixed(2)}  ${id}`);
}

async function cmdReceta() {
  const r = await import('../lib/recetas.mjs');
  const sub = args[1];
  if (sub === 'agregar') {
    const cuando = opcion(['--cuando'], '');
    const hacer = opcion(['--hacer'], '');
    const patron = opcion(['--patron', '--error'], null);
    // Por defecto solo aplica en este proyecto (su raíz, aunque Claude esté en una subcarpeta): una receta
    // sacada de un repo ajeno no debe susurrarse en otros. Para algo de toda la PC hay que pedirlo con --global.
    bandera('--proyecto');
    const global = bandera('--global');
    const proyecto = global ? null : opcion(['--carpeta'], null) ?? r.raizProyecto(process.cwd());
    const { receta, reemplazo } = r.agregarReceta({ cuando, hacer, patron, proyecto });
    decir(`${reemplazo ? 'Actualizada' : 'Guardada'} la receta ${receta.id}${receta.proyecto ? ` (solo en ${receta.proyecto})` : ''}: ${receta.hacer}`);
    return;
  }
  if (sub === 'quitar') {
    const id = args[2];
    if (!id) return uso(2);
    decir(r.quitarReceta(id) ? `Quité la receta ${id}.` : `No hay receta ${id}.`);
    return;
  }
  if (sub === 'buscar') {
    const texto = args.slice(2).join(' ');
    const lista = r.buscarRecetas(texto, { cwd: process.cwd(), k: 5 });
    if (!lista.length) decir('Ninguna receta encaja.');
    for (const { receta: x, por } of lista) decir(`${x.id}  [${por}]  ${x.cuando}  →  ${x.hacer}`);
    return;
  }
  if (!sub || sub === 'listar') {
    const lista = r.leerRecetas();
    if (!lista.length) decir('No hay recetas todavía. Guarda una: arana receta agregar --cuando "<situación>" --hacer "<qué hacer>" [--proyecto]');
    for (const x of lista) decir(`${x.id}  ${x.creada}  usos ${x.usos ?? 0}${x.proyecto ? '  [' + x.proyecto + ']' : ''}\n    cuando: ${x.cuando}${x.patron ? `  (error: "${x.patron}")` : ''}\n    hacer:  ${x.hacer}`);
    return;
  }
  uso(2);
}

async function cmdCitas() {
  const json = bandera('--json');
  const red = bandera('--red');
  const diasCrudo = opcion(['--dias'], null);
  const dias = diasCrudo === null ? undefined : Math.floor(Number(diasCrudo));
  const fuente = args[1];
  if (!fuente || (dias !== undefined && !(dias >= 0))) {
    quejarse('Uso: arana citas <archivo.md|-> [--red] [--dias 90] [--json]');
    process.exitCode = 2;
    return;
  }
  let texto;
  try {
    texto = fs.readFileSync(fuente === '-' ? 0 : fuente, 'utf8');
  } catch (e) {
    quejarse(`No pude leer ${fuente}: ${e.message}`);
    process.exitCode = 1;
    return;
  }
  const { revisarCitas, formatearCitas } = await import('../lib/citas.mjs');
  const r = await revisarCitas(texto, { cwd: process.cwd(), base: fuente === '-' ? null : path.dirname(path.resolve(fuente)), red, dias });
  decir(json ? JSON.stringify(r, null, 2) : formatearCitas(r));
  process.exitCode = r.problemas.length ? 2 : 0;
}

// ---------------------------------------------------------------- modelo local (Ollama en 127.0.0.1)

const gb = (n) => `${(n / 1e9).toFixed(1)} GB`;

/** generar() del modelo local que además acumula tiempos y tokens para el renglón final. */
function generadorConCuenta(local) {
  const cuenta = { evalCount: 0, evalDuration: 0, llamadas: 0 };
  const gen = async (op) => {
    const r = await local.generar(op);
    cuenta.llamadas++;
    cuenta.evalCount += r.evalCount;
    cuenta.evalDuration += r.evalDuration;
    return r;
  };
  const velocidad = () => (cuenta.evalDuration ? ` · ${(cuenta.evalCount / (cuenta.evalDuration / 1e9)).toFixed(1)} tok/s` : '');
  return { gen, cuenta, velocidad };
}

async function cmdLocal() {
  const sub = args[1] ?? 'estado';
  const local = await import('../lib/local.mjs');
  const { vigilanteVivo } = await import('../lib/vigilante.mjs');
  if (sub === 'estado') {
    const e = await local.estado();
    decir(`Modelo local: ${e.activo ? 'activo' : 'DESACTIVADO (arana.local.activo: false)'} · modelo ${e.modelo} · num_ctx ${e.numCtx}`);
    decir(e.version
      ? `Ollama: corriendo (v${e.version}) en ${local.HOST}${e.propio ? ` · lo arrancó la araña (pid ${e.propio})` : ' · arrancado por fuera de la araña'}`
      : 'Ollama: detenido');
    if (e.version) {
      if (!e.modelos.length) decir('Cargado: ningún modelo en memoria');
      for (const m of e.modelos) decir(`Cargado: ${m.nombre} · ${gb(m.size)} · ${m.donde} (size_vram ${gb(m.sizeVram)} de ${gb(m.size)})`);
    }
    const v = vigilanteVivo();
    decir(`Vigilante: ${v ? `vivo (pid ${v})` : 'no corre'}`);
    return;
  }
  if (sub === 'prender') {
    const r = await local.asegurar();
    decir(r.arrancado ? `Ollama arrancado en ${r.segundos.toFixed(1)} s (pid ${r.pid}).` : `Ollama ya estaba corriendo (v${r.version}).`);
    const c = local.configLocal();
    const p = await local.precargar();
    decir(`Modelo ${c.modelo} cargado en ${p.segundos.toFixed(1)} s (se descarga solo tras 5 min sin uso).`);
    for (const m of await local.cargados()) decir(`  ${m.nombre} · ${gb(m.size)} · ${m.donde}`);
    decir('El vigilante apaga Ollama cuando cierres Claude.');
    return;
  }
  if (sub === 'apagar') {
    const r = await local.apagar();
    decir(`Ollama apagado.${r.descargados.length ? ` Descargué ${r.descargados.join(', ')}.` : ''} Detuve: ${r.detenidos.join(', ') || 'nada (no corría)'}.`);
    if (r.quedan) {
      decir(`OJO: quedan ${r.quedan} procesos ollama (¿sin permiso para cerrarlos?). Revisa con: tasklist | findstr /i ollama`);
      process.exitCode = 1;
    }
    if (r.quedaApi) {
      decir('OJO: la API sigue respondiendo en 127.0.0.1:11434 (¿lo arrancó otro usuario o servicio?).');
      process.exitCode = 1;
    }
    return;
  }
  uso(2);
}

/** Lee <archivo|-> con tope de 2 MB; null y mensaje si falla. */
async function leerFuenteLocal(local, fuente) {
  try {
    return local.leerEntrada(fuente);
  } catch (e) {
    quejarse(e.code === 'ENOENT' ? `No existe ${fuente}` : e.message);
    process.exitCode = 1;
    return null;
  }
}

async function cmdResumir() {
  const palabras = Math.floor(Number(opcion(['--palabras'], 150))) || 150;
  const enfoque = opcion(['--enfoque'], '');
  const fuente = args[1];
  if (!fuente) {
    quejarse('Uso: arana resumir <archivo|-> [--palabras 150] [--enfoque "<qué importa>"]');
    process.exitCode = 2;
    return;
  }
  const local = await import('../lib/local.mjs');
  const c = local.configLocal();
  if (!c.activo) {
    quejarse(new local.LocalApagado().message);
    process.exitCode = 1;
    return;
  }
  const texto = await leerFuenteLocal(local, fuente);
  if (texto === null) return;
  const t0 = Date.now();
  const { gen, velocidad } = generadorConCuenta(local);
  const r = await local.resumir(texto, { palabras, enfoque, numCtx: c.numCtx, generar: gen, avisar: (t) => process.stderr.write(`  ${t}\n`) });
  const kb = (Buffer.byteLength(texto) / 1024).toFixed(1);
  decir(r.resumen);
  decir('');
  decir(`(${kb} KB, ${texto.split(/\r?\n/).length} líneas · ${r.trozos} trozo${r.trozos === 1 ? '' : 's'}, ${r.llamadas} llamadas · ${((Date.now() - t0) / 1000).toFixed(1)} s${velocidad()} · ${c.modelo} · ${local.NOTA_RESUMEN})`);
}

async function cmdPreguntar() {
  const fuente = args[1];
  const pregunta = args.slice(2).join(' ').trim();
  if (!fuente || !pregunta) {
    quejarse('Uso: arana preguntar <archivo|-> "<pregunta>"');
    process.exitCode = 2;
    return;
  }
  const local = await import('../lib/local.mjs');
  const c = local.configLocal();
  if (!c.activo) {
    quejarse(new local.LocalApagado().message);
    process.exitCode = 1;
    return;
  }
  const texto = await leerFuenteLocal(local, fuente);
  if (texto === null) return;
  const t0 = Date.now();
  const { gen, velocidad } = generadorConCuenta(local);
  const r = await local.preguntar(texto, pregunta, { numCtx: c.numCtx, generar: gen });
  decir(local.formatearRespuesta(r));
  decir('');
  decir(`(${(Buffer.byteLength(texto) / 1024).toFixed(1)} KB · leyó ${r.trozosEnviados} de ${r.trozosTotales} trozos · ${((Date.now() - t0) / 1000).toFixed(1)} s${velocidad()} · ${c.modelo} · ${local.NOTA_RESPUESTA})`);
}

async function cmdVigilante() {
  const sub = args[1] ?? 'estado';
  const simulado = bandera('--simular-cerrado');
  const seg = Number(opcion(['--intervalo'], 0));
  const v = await import('../lib/vigilante.mjs');
  if (sub === 'estado') {
    const pid = v.vigilanteVivo();
    decir(pid ? `vigilante vivo (pid ${pid}) · bitácora: ${v.rutaLog()}` : `vigilante no corre · bitácora: ${v.rutaLog()}`);
    return;
  }
  if (sub === 'iniciar') {
    const r = v.iniciarVigilante();
    decir(r.yaCorria ? `El vigilante ya corría (pid ${r.pid}).` : `Vigilante arrancado (pid ${r.pid}).`);
    return;
  }
  if (sub === 'detener') {
    const pid = v.detenerVigilante();
    decir(pid ? `Detuve el vigilante (pid ${pid}).` : 'El vigilante no corría.');
    return;
  }
  if (sub === 'correr') {
    const op = {};
    if (seg > 0) op.intervalo = Math.max(1, seg) * 1000;
    if (simulado) {
      // Prueba de la regla: actúa como si Claude ya estuviera cerrado (toma el lugar del vigilante normal).
      const previo = v.detenerVigilante();
      if (previo) decir(`(detuve el vigilante anterior, pid ${previo}, para la simulación)`);
      op.simulado = true;
      op.claudePresente = async () => false;
    }
    const r = await v.correr(op);
    if (r.salida === 'otro') decir(`Ya hay un vigilante corriendo (pid ${r.pid}).`);
    else decir(`vigilante terminó: ${r.salida === 'apagado' ? 'Claude no estaba, apagué todo' : 'no quedaba nada que vigilar'}`);
    return;
  }
  uso(2);
}

function uso(codigo = 0) {
  const texto = [
    'arana: la araña de cerebro-panel (local; IA solo en resumir/preguntar, con el modelo local)',
    '  arana indice [--json]',
    '  arana recomendar "<texto>" [--json] [-k 3]',
    '  arana buscar "<texto>" [-k 5]',
    '  arana evaluar [casos.json] [--json] [--fallos] [--reserva|--todo]   mide la araña contra casos escritos a mano',
    '  arana leer <id|nombre> [--indice | --seccion "<texto>"]',
    '  arana biblioteca indexar [--skills] [--docs] [--hilos N]',
    '  arana biblioteca buscar "<consulta>" [-k 5] [--tipo skill|dato|doc] [--espejo <nombre>] [--json]',
    '  arana biblioteca estado',
    '  arana hilo <transcript.jsonl> [--md]',
    '  arana tokens [transcript.jsonl] [--json]   a dónde se fueron los tokens de un chat y cuánto pesa su contexto',
    '  arana modo ligero|completo|estado [--json]',
    '  arana espejo listar | agregar <url|nombre> | actualizar [nombre] | ruta [carpeta]',
    '  arana receta listar | buscar "<texto>" | quitar <id>',
    '  arana receta agregar --cuando "<situación>" --hacer "<qué hacer>" [--patron "<texto del error>"] [--global]',
    '  arana citas <archivo.md|-> [--red] [--dias 90] [--json]   revisa archivos:línea, skills, cifras contra su fuente,',
    '                         fechas viejas y (con --red) URLs; sale con 2 si encuentra problemas',
    '  arana aprender [ver]   recalcula qué sugerencias sirvieron (de las conversaciones guardadas)',
    '  arana local estado | prender | apagar   modelo local (Ollama en 127.0.0.1; se apaga solo al cerrar Claude)',
    '  arana resumir <archivo|-> [--palabras 150] [--enfoque "<qué importa>"]   resumen local de un texto largo',
    '  arana preguntar <archivo|-> "<pregunta>"   respuesta local SOLO con el texto, citando líneas',
    '  arana vigilante estado | iniciar | detener | correr [--simular-cerrado] [--intervalo s]',
    '  arana hook <Evento>   (uso interno de los hooks)',
  ].join('\n');
  (codigo ? quejarse : decir)(texto);
  process.exitCode = codigo;
}

/** arana tokens [transcript.jsonl] [--json]: a dónde se fueron los tokens de un chat; sin ruta, los 6 chats más recientes. */
async function cmdTokens() {
  const { medirChat, formatearMedicion } = await import('../lib/contexto.mjs');
  const fs = await import('node:fs');
  const path = await import('node:path');
  const os = await import('node:os');
  const ruta = args.slice(1).find((a) => !a.startsWith('--'));
  const json = args.includes('--json');
  if (ruta) {
    const m = await medirChat(ruta);
    decir(json ? JSON.stringify(m, null, 2) : formatearMedicion(m));
    return;
  }
  const raiz = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
  const chats = [];
  for (const carpeta of fs.readdirSync(raiz, { withFileTypes: true })) {
    if (!carpeta.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(raiz, carpeta.name))) {
      if (!f.endsWith('.jsonl')) continue;
      const r = path.join(raiz, carpeta.name, f);
      chats.push({ ruta: r, mtime: fs.statSync(r).mtimeMs });
    }
  }
  chats.sort((a, b) => b.mtime - a.mtime);
  const k = (n) => `${Math.round(n / 1000)}k`;
  const filas = [];
  for (const c of chats.slice(0, 6)) filas.push({ ...c, m: await medirChat(c.ruta) });
  if (json) { decir(JSON.stringify(filas.map(({ ruta: r, m }) => ({ ruta: r, ...m })), null, 2)); return; }
  for (const { ruta: r, mtime, m } of filas) {
    decir(`${new Date(mtime).toISOString().slice(0, 16).replace('T', ' ')} UTC · contexto ${k(m.final)} (máx ${k(m.maximo)}) · ${m.llamadas} llamadas · salida ${k(m.salida)} · releer contexto ${m.reparto.cacheLeida}% del costo\n   ${r}`);
  }
  decir('Detalle de uno: arana tokens "<ruta>"');
}

const COMANDOS = {
  tokens: cmdTokens,
  indice: cmdIndice, recomendar: cmdRecomendar, evaluar: cmdEvaluar, buscar: cmdBuscar, leer: cmdLeer, hilo: cmdHilo, modo: cmdModo, espejo: cmdEspejo, receta: cmdReceta, aprender: cmdAprender,
  biblioteca: cmdBiblioteca, citas: cmdCitas, local: cmdLocal, resumir: cmdResumir, preguntar: cmdPreguntar, vigilante: cmdVigilante,
};

if (comando === 'hook') {
  await correrGancho(args[1]);
  process.exit(0);
} else if (COMANDOS[comando]) {
  try {
    await COMANDOS[comando]();
  } catch (e) {
    quejarse(`arana ${comando}: ${e?.message ?? e}`);
    process.exitCode = 1;
  }
} else {
  uso(comando && comando !== 'ayuda' && comando !== '--help' && comando !== '-h' ? 2 : 0);
}
