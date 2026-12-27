// Lo que de verdad escribió la persona. La app de escritorio mete en el mismo mensaje avisos propios
// (<system-reminder>), resultados de tareas y sobres de otras sesiones. Visto en uso real (dic 2026): un "hola" traía
// 1,600 caracteres sobre carpetas y ramas, y la araña sugería Excel y Word.
const BLOQUES = ['system-reminder', 'task-notification', 'side-sessions-event', 'ci-monitor-event', 'local-command-stdout', 'local-command-caveat', 'command-name', 'command-message', 'command-args'];
const RE_BLOQUES = BLOQUES.map((b) => new RegExp(`<${b}\\b[^>]*>[\\s\\S]*?</${b}\\b[^>]*>`, 'gi'));
const AUTOMATICOS = /^\s*(This session is being continued from a previous conversation|\[Request interrupted by user[^\]]*\]\s*$|Tool loaded\.\s*$|Permission granted for this exact command|\[Subagent hand-back\])/i;
// "Claude, …" al inicio es a quién se le habla, no el tema (traía claude-api y claude-md-improver).
const VOCATIVO = /^\s*((hola|oye|ey|buenas|mira)[\s,]+)?claude\s*[,:.]\s*/i;

/** Texto escrito por la persona, sin lo que agrega la app. '' si el mensaje es puro aviso automático. */
export function textoHumano(prompt) {
  let t = typeof prompt === 'string' ? prompt : '';
  if (t.includes('<')) {
    for (const re of RE_BLOQUES) t = t.replace(re, ' ');
    // Sobres: se quita la etiqueta y se conserva lo de adentro (lo pegado sí puede ser el tema).
    t = t.replace(/<\/?(pasted_content|agent-message|cross-session-message|teammate-message)\b[^>]*>/gi, ' ');
  }
  t = t.replace(/^\s*Another Claude session sent a message:\s*/i, '').trim();
  if (AUTOMATICOS.test(t)) return '';
  return t.replace(VOCATIVO, '').trim();
}
