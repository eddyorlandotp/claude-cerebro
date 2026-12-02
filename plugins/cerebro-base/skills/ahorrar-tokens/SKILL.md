---
name: ahorrar-tokens
description: Trabajar gastando menos tokens sin bajar la calidad - leer solo lo necesario, filtrar salidas largas, delegar lo ruidoso a subagentes y saber cuándo /clear o /compact. Úsala en sesiones largas o cuando el usuario se queje del límite.
---

# Ahorrar tokens sin volverse más tonto

La regla de oro: **se ahorra quitando ruido, nunca quitando pensamiento ni verificación**. Una respuesta barata que está mal sale más cara, porque hay que repetirla.

## Lo que NUNCA se recorta

- La verificación antes de decir "listo" (tests, abrir la página, correr el comando).
- La lectura del código que vas a cambiar. Leer de menos y adivinar es el error más caro.
- El nivel de esfuerzo/modelo en código que mueve dinero, llaves, auth o datos de usuarios.
- Las explicaciones que el usuario necesita para decidir (ver `modo-mentor`). Sé breve, no críptico: nada de "modo cavernícola".

## Lo que sí se recorta (hazlo siempre)

### Al leer
- Busca antes de abrir: `grep -rn`/Glob para ubicar, luego Read con `offset`/`limit` solo de la parte relevante.
- Para docs, datos de skills y skills: prefiere `arana biblioteca buscar "<tema>"` (pasajes cortos, corre en la PC) y `arana leer <id> --seccion "<texto>"` antes que leer archivos o skills enteros.
- Si solo necesitas la idea de un archivo, log o página larga (no sus detalles), no lo leas al contexto: `arana resumir <archivo|-> [--enfoque "<qué importa>"]` o `arana preguntar <archivo|-> "<pregunta>"` (modelo local, cita líneas).
- NUNCA te bases en eso para código que vas a editar, dinero, temas legales o de seguridad: lee las líneas originales.
- Al usarlo, dile al usuario que esa respuesta vino del modelo local.
- No releas un archivo que acabas de editar ni uno que ya está en el contexto sin cambios.
- Archivos generados (lockfiles, `dist/`, `node_modules/`, minificados, `.min.js`, CSV gigantes) no se leen completos: `head`, `wc -l`, o un script que resuma.
- Si existe un plugin LSP (typescript-lsp, pyright-lsp), úsalo para "ir a la definición" en vez de leer archivos candidatos.

### Al correr comandos
- Filtra la salida en el mismo comando: `2>&1 | tail -40`, `| grep -E "FAIL|ERROR|error" -A5 | head -80`, `--quiet`, `--reporter=dot`.
- Logs: busca por patrón y rango de tiempo, no los vuelques enteros (`journalctl -u x --since "10 min ago" | tail -50`).
- Datos grandes (JSON de APIs, respuestas on-chain): guárdalos a archivo y procésalos con `jq`/python; muestra solo el resumen.
- Si el usuario tiene **RTK** instalado (`command -v rtk`), sus comandos ya salen comprimidos. Cuando estés diagnosticando un fallo y la salida comprimida no alcance, usa `rtk bypass <cmd>` o `-v` para ver todo: **ahorrar no justifica depurar a ciegas**.

### Al trabajar
- Tareas ruidosas (correr suites de tests, leer docs largas, revisar muchos archivos, procesar logs): delega a un subagente con el resultado pedido en pocas líneas.
- **Modelo del subagente según lo que hace** (no según lo importante del tema):
  - Buscar en la web, leer muchas páginas o archivos, extraer datos, resumir → `model: "sonnet"` (o `haiku` si es solo encontrar). Un subagente así con el modelo grande gastó ~100–160 mil tokens cada uno en una sesión real.
  - Decidir, diseñar, revisar código con dinero o seguridad, escribir lo que se entrega → el modelo principal (tú).
  - Ponle límites al encargo: cuántas fuentes como máximo, largo del reporte ("menos de 600 palabras") y qué NO leer.
- **Proyecto grande nuevo = conversación nueva.** En una conversación de cientos de miles de tokens, cada paso relee todo (aunque salga de caché, cuenta). Si el usuario cambia a un proyecto grande distinto, ofrécele empezarlo en una sesión nueva con un resumen corto; lo que se aprendió vive en recetas, memoria y archivos del proyecto.
- **Mide antes de opinar del gasto**: `arana tokens` (los chats recientes) o `arana tokens "<transcript>"` dicen cuánto pesa el contexto y qué lo infló. Medido en dic 2026 en los chats del usuario: releer el contexto era 63–81% del costo; lo que escribe el modelo, 11% aprox. La araña avisa sola al pasar de 250k, 400k y 550k tokens.
- **Rutinas diarias (ficha del día, revisar correo) = chat nuevo cada día**, que arranque leyendo el reporte o las notas del proyecto. Un "ya" en un chat de 570k tokens relee los 570k.
- **Capturas de pantalla**: cada una se queda en el contexto hasta el final del chat. Para comprobar texto o estructura usa `read_page` o `get_page_text`; deja la captura para juzgar cómo se ve (diseño), y ahí sí tómala completa.
- Prefiere CLIs (`gh`, `wrangler`, `solana`) sobre servidores MCP cuando hagan lo mismo.
- Antes de una tarea grande, plan corto aprobado (plan mode / skill de planear): evita rehacer trabajo, que es el mayor desperdicio.
- No repitas en tu respuesta lo que el usuario ya ve (diffs completos, archivos enteros). Resume qué cambió y dónde.

## Qué decirle al usuario (cuando aplique, una línea)

- Cambió de tema por completo → sugiere `/rename` y luego `/clear` (no cuesta nada; `/resume` para volver).
- Sesión muy larga en el mismo tema → `/compact Conserva: <decisiones, archivos y pendientes clave>`. Ojo: compactar un contexto enorme es en sí una petición grande; si no necesita continuidad, `/clear` es mejor.
- Tarea sencilla (renombrar, formatear, preguntas rápidas) → `/effort` más bajo o `/model` Sonnet; tarea difícil o de dinero → modelo y esfuerzo altos.
- Para ver en qué se va el uso: `/usage` (en planes Pro/Max muestra atribución por plugin/skill/MCP y recomendaciones; la tecla `f` aplica las que puede) y `/context` para ver qué ocupa la ventana.
- Historial de consumo por día: `npx ccusage@latest daily` (lee los logs locales, no sube nada).
- Auditoría completa de plugins por proyecto: `/cerebro-base:dieta-de-contexto`.

## CLAUDE.md

- Mantén el CLAUDE.md de cada proyecto por debajo de ~200 líneas: solo stack, comandos, reglas y rutas clave.
- Instrucciones de flujos específicos (deploy, migraciones, revisiones) van en skills, que se cargan solo cuando se usan.
- Puedes agregar una sección `# Compact instructions` con lo que debe sobrevivir a la compactación (p. ej. "conserva decisiones, rutas de archivos y salida de tests fallidos").

## Fuentes (verificado nov 2026)

- Manage costs effectively (Claude Code): https://code.claude.com/docs/en/costs
- Skills, presupuesto de descripciones y `disable-model-invocation`: https://code.claude.com/docs/en/skills
- RTK (Rust Token Killer), `rtk bypass`, salida filtrada: https://github.com/rtk-ai/rtk
- ccusage: https://github.com/ryoppippi/ccusage
