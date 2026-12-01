// Rojo (falla de nuestro sistema) vs amarillo (tropiezo normal del trabajo de Claude), con casos reales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { origenDeFallo, interpretarTexto } from '../lib/transcript.mjs';

test('tropiezos normales de Claude: amarillo (proceso)', () => {
  for (const t of [
    'Exit code 1\ncurl: (22) The requested URL returned error: 404',
    'Exit code 128\nfatal: not a git repository (or any of the parent directories): .git',
    'The server-side auto mode classifier gave no verdict for Agent: another call in this response was changed',
    'Error: Chromium distribution \'chrome\' is not found at C:\\Users\\x\\chrome.exe',
    '<tool_use_error>File has not been read yet. Read it first before writing to it.</tool_use_error>',
    'Exit code 1\narana.mjs: --hacer mide 400 caracteres; el máximo es 300',
    // El guardián bloqueando a propósito es su trabajo, no una falla
    "PreToolUse:Bash hook error: [cerebro-guardia] Bloqueado: vas a meter '.env' a git y parece un archivo de secretos",
    'PreToolUse:Bash hook error: [cerebro-guardia] Confirmación: esto hace force-push a main/master',
  ]) assert.equal(origenDeFallo(t), 'proceso', t);
});

test('fallas de nuestras piezas: rojo (propio)', () => {
  for (const t of [
    'PreToolUse:Bash hook error: /usr/bin/bash: line 1: rtk: command not found',
    'UserPromptSubmit hook error: node: C:/x/cerebro-panel/0.4.0/arana/bin/arana.mjs: Traceback',
    'PreToolUse:Bash hook error: Traceback (most recent call last):\n  File "C:/x/cerebro-guardia/0.2.0/scripts/guardia.py", line 10',
  ]) assert.equal(origenDeFallo(t), 'propio', t);
});

test('hook_non_blocking_error: solo los nuestros llegan al panel, en rojo', () => {
  const linea = (command, stderr) => JSON.stringify({ type: 'attachment', timestamp: '2026-12-01T05:00:00.000Z', attachment: { type: 'hook_non_blocking_error', hookName: 'PreToolUse:Bash', hookEvent: 'PreToolUse', command, stderr, exitCode: 127 } });
  const contenido = [
    linea('rtk hook claude', 'Failed with non-blocking status code: /usr/bin/bash: line 1: rtk: command not found'),
    linea('command hook 2', 'Failed with non-blocking status code: Python was not found; run without arguments to install from the Microsoft Store'),
    linea('python3 "${CLAUDE_PLUGIN_ROOT}/hooks/pretooluse.py"', 'Failed with non-blocking status code: Python was not found'),
  ].join('\n') + '\n';
  const eventos = interpretarTexto(contenido).eventos.filter((e) => e.tipo === 'falla_sistema');
  assert.equal(eventos.length, 1, 'los hooks de otros plugins no se muestran');
  assert.equal(eventos[0].origen, 'propio');
  assert.match(eventos[0].detalle, /rtk: command not found/);
  assert.equal(eventos[0].hook, 'PreToolUse:Bash');
});
