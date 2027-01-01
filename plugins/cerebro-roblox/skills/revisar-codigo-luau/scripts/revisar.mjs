#!/usr/bin/env node
// Revisa archivos .luau/.lua con luau-lsp analyze y separa lo que casi seguro truena de lo que solo hay que mirar.
// Solo lee: no cambia el código, no se conecta a internet y no instala nada.
//   node revisar.mjs carpeta-o-archivos... [--sourcemap=sourcemap.json] [--todo]
// Busca el programa en LUAU_LSP y los tipos en LUAU_TIPOS; si no, en la carpeta cerebro-herramientas del usuario.
// Sale con 1 si hay errores seguros, 2 si no pudo revisar, 0 si no encontró errores seguros.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const VERSION = '1.71.0';
const win = process.platform === 'win32';
const casa = win && process.env.LOCALAPPDATA ? process.env.LOCALAPPDATA : path.join(os.homedir(), '.local', 'share');
const carpeta = path.join(casa, 'cerebro-herramientas', 'luau-lsp', VERSION);
const programa = process.env.LUAU_LSP || path.join(carpeta, win ? 'luau-lsp.exe' : 'luau-lsp');
const tipos = process.env.LUAU_TIPOS || path.join(carpeta, 'globalTypes.d.luau');

function salir(mensaje) {
  console.error(mensaje);
  process.exit(2);
}

const args = process.argv.slice(2);
const todo = args.includes('--todo');
const mapa = args.find((a) => a.startsWith('--sourcemap='))?.slice('--sourcemap='.length);
const rutas = args.filter((a) => !a.startsWith('--'));
const raras = args.filter((a) => a.startsWith('--') && a !== '--todo' && !a.startsWith('--sourcemap='));
if (raras.length) salir(`No conozco: ${raras.join(' ')}`);
if (!rutas.length) salir('Di qué revisar: node revisar.mjs carpeta-o-archivos...');
for (const [que, donde] of [['el programa', programa], ['los tipos de Roblox', tipos]]) {
  if (!fs.existsSync(donde)) salir(`Falta ${que}: ${donde}\nSe instala con la guía del repo, docs/INSTALAR-JUEGOS-Y-VIDEO.md. Pide el "sí" antes.`);
}
if (mapa && !fs.existsSync(mapa)) salir(`No existe ${mapa}`);

const archivos = new Set();
function juntar(ruta) {
  const s = fs.statSync(ruta, { throwIfNoEntry: false });
  if (!s) salir(`No existe ${ruta}`);
  if (s.isDirectory()) {
    for (const e of fs.readdirSync(ruta, { withFileTypes: true })) {
      if (e.isSymbolicLink() || ['node_modules', '.git', 'Packages'].includes(e.name)) continue;
      if (e.isDirectory() || /\.luau?$/.test(e.name)) juntar(path.join(ruta, e.name));
    }
  } else if (/\.luau?$/.test(ruta) && !/\.d\.luau?$/.test(ruta)) archivos.add(path.resolve(ruta));
}
rutas.forEach(juntar);
if (!archivos.size) salir('No hay archivos .luau ni .lua ahí.');

const base = ['analyze', '--platform=roblox', `--definitions=@roblox=${tipos}`, '--formatter=plain'];
if (mapa) base.push(`--sourcemap=${path.resolve(mapa)}`);
const lista = [...archivos];
const avisos = new Map();
// En tandas: Windows corta las líneas de comando muy largas.
for (let i = 0; i < lista.length; i += 60) {
  const r = spawnSync(programa, [...base, ...lista.slice(i, i + 60)], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true });
  if (r.error) salir(`No arrancó ${programa}: ${r.error.message}`);
  let ultimo = null;
  let leidos = 0;
  for (const linea of r.stdout.split(/\r?\n/)) {
    const m = linea.match(/^(.+?\.luau?)(?: \[[^\]]*\])?:(\d+):(\d+)-\d+: \(W0\) (\w+): (.*)$/);
    if (m) {
      leidos++;
      ultimo = { archivo: path.relative(process.cwd(), m[1]) || m[1], linea: +m[2], tipo: m[4], texto: m[5] };
      avisos.set(`${m[1]}:${m[2]}:${m[3]}:${m[4]}:${m[5]}`, ultimo);
    } else if (ultimo && linea.trim()) ultimo.texto += ' ' + linea.trim();
  }
  if (r.status !== 0 && !leidos) salir(`luau-lsp terminó con ${r.status ?? r.signal} sin decir qué vio:\n${(r.stderr || r.stdout).slice(-1500)}`);
}

// Lo que casi siempre es un error de verdad, también en código sin tipos.
const SEGURO = [
  (a) => a.tipo === 'SyntaxError',
  (a) => a.tipo === 'UnknownGlobal' || /^Unknown global /.test(a.texto),
  (a) => /^Invalid class name /.test(a.texto),
  (a) => /^Expected this to be '(number|string|boolean|Vector3|CFrame|Color3|UDim2)', but got '(number|string|boolean|Vector3|CFrame|Color3|UDim2)'/.test(a.texto),
  (a) => /^Argument count mismatch/.test(a.texto),
];
// Ruido cuando se revisan archivos sueltos: no sabe en qué lugar del juego vive cada uno.
const SUELTO = /^(Unknown require|Unknown type )|not found in external type|^Value of type .* could be nil/;
const estilo = new Set(['DeprecatedApi', 'LocalUnused', 'FunctionUnused', 'ImportUnused', 'LocalShadow', 'SameLineStatement', 'MultiLineStatement']);

const grupos = { seguro: [], mirar: [], estilo: [], suelto: [] };
for (const a of avisos.values()) {
  if (SEGURO.some((f) => f(a))) grupos.seguro.push(a);
  else if (estilo.has(a.tipo)) grupos.estilo.push(a);
  else if (!mapa && SUELTO.test(a.texto)) grupos.suelto.push(a);
  else grupos.mirar.push(a);
}
function imprimir(titulo, g) {
  if (!g.length) return;
  console.log(`\n${titulo} (${g.length})`);
  for (const a of g.sort((x, y) => x.archivo.localeCompare(y.archivo) || x.linea - y.linea)) console.log(`  ${a.archivo}:${a.linea}  ${a.tipo}: ${a.texto.slice(0, 220)}`);
}
console.log(`${lista.length} archivos revisados`);
imprimir('ERRORES SEGUROS, arréglalos antes de probar', grupos.seguro);
imprimir('PARA MIRAR, puede ser falsa alarma', grupos.mirar);
if (todo) {
  imprimir('LIMPIEZA', grupos.estilo);
  imprimir('NO SE PUDO SABER sin el mapa del juego', grupos.suelto);
} else if (grupos.estilo.length + grupos.suelto.length) {
  console.log(`\nSin mostrar: ${grupos.estilo.length} de limpieza y ${grupos.suelto.length} que no se pueden saber con archivos sueltos (--todo los enseña).`);
}
process.exit(grupos.seguro.length ? 1 : 0);
