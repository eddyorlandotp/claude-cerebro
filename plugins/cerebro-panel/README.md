# cerebro-panel ("Telaraña")

Un panel local, **sin IA y sin nube**, para ver a Claude Code trabajar en un segundo monitor: la cara que piensa, la araña que sugiere skills, el flujo del turno, el medidor de contexto y el hilo de la sesión. Más "la araña": una utilidad que elige por palabras qué skill hace falta y guarda un resumen de la sesión para que Claude retome sin releer.

Requisitos: Node 20 o más nuevo. Cero dependencias, sin `npm install`, sin build.

## Abrirlo

- Dentro de Claude Code: `/cerebro-panel:abrir-panel` (pregunta en qué monitor si hay varios) y `/cerebro-panel:cerrar-panel`.
- A mano: `node servidor/servidor.mjs` y abre <http://127.0.0.1:4317>. Opciones: `--puerto 4317`, `--demo` (sesión de ejemplo en bucle), `--velocidad 2`, `--config-dir <ruta>`.
- Script: `servidor/abrir.sh estado | iniciar | monitores | abrir [--monitor NOMBRE] [--demo] | cerrar`.

El panel sigue solo la sesión de Claude Code con actividad más reciente y se cambia si empieza otra.

## La araña

```
arana indice                      qué skills hay instaladas (prendidas y apagadas)
arana recomendar "<texto>"        las que encajan con un mensaje (calla si no hay coincidencia clara)
arana buscar "<texto>" [-k 5]     lo mismo sin umbral, una línea por skill
arana leer <id>                   imprime una skill lista para usarse, aunque su plugin esté apagado
arana hilo <transcript> [--md]    resumen extractivo de una sesión
arana modo ligero|completo|estado
arana espejo listar|agregar|actualizar|ruta    copias locales de documentación (/cerebro-panel:espejos)
```

`arana` queda en el PATH del Bash de Claude mientras el plugin está habilitado (carpeta `bin/`). En tu propia terminal: `node arana/bin/arana.mjs ...`.

**La araña elige por palabras, no entiende.** Usa BM25 con raíces de palabras y un diccionario chico de sinónimos (`arana/lib/texto.mjs`). A veces fallará; por eso existe `arana buscar`.

## Evaluación de la araña

`arana/test/casos-arana.json` trae 337 casos escritos como habla el usuario (dictado, largo, con faltas), que cubren cada skill de los plugins `cerebro-*` al menos dos veces, en siete clases: `directo`, `platica` (charla larga que nombra el tema una vez), `continuidad` (seguimiento dentro de una conversación), `ambiguo` (palabra de dos sentidos), `multitema`, `confirmacion` y `negativo` (se espera silencio). 82 casos (24.3%, uno de cada cuatro por clase) están marcados `reserva`: se apartaron antes de afinar y no se usan para ajustar (conteos en `arana/test/evaluacion-arana.json`).

```
arana evaluar [casos.json] [--json] [--fallos] [--reserva|--todo]
```

Mide recall@3 (una esperada entre las sugeridas), precisión (sugeridas que están en `esperadas` o `aceptables`), silencio en los casos sin esperadas y, con `--fallos`, la lista de fallos por clase y por plugin. La CLI usa el índice instalado (con skills de terceros compitiendo, la precisión sale más baja); la referencia es el índice del repo, que usa `arana/test/casos-arana.test.mjs` para fijar pisos por clase.

Conjunto de ajuste (255 casos), antes → después (índice del repo, dic 2026; fuente: `arana/test/evaluacion-arana.json`):

| clase | recall@3 | precisión | silencio |
|---|---|---|---|
| directo | 98.9% → 98.9% | 74.8% → 80.0% | — |
| platica | 36.0% → 72.0% | 76.7% → 66.7% | — |
| continuidad | 68.6% → 88.6% | 61.7% → 76.7% | 50.0% → 100.0% |
| ambiguo (aprobados: sin prohibidas) | 65.0% → 100.0% aprobados | 61.5% → 75.0% | — |
| multitema (completos: los dos temas) | 85.0% → 90.0% completos | 77.6% → 81.6% | — |
| confirmacion | — | — | 94.1% → 100.0% |
| negativo | — | — | 65.2% → 87.0% |
| **total** | 79.3% → 91.1% | 70.0% → 75.8% | 76.2% → 92.9% |

Reserva (82 casos, medida una sola vez al final; misma fuente): recall 76.8% → 89.9%, precisión 69.6% → 70.1%, silencio 92.3% → 92.3%. En `platica` la precisión bajó (de 87.5% a 71.4% en la reserva) y también en `platica` del ajuste: la araña ahora habla más en charlas largas y a veces sugiere una skill vecina.

## Cuánto contexto agrega

Medido con los hooks reales (caracteres exactos; tokens estimados a ~3.5 caracteres por token):

| Hook | Cuándo | Agrega |
|---|---|---|
| `UserPromptSubmit`, modo completo | solo si hay coincidencia clara, y cada skill una sola vez por sesión | 57–147 caracteres (≈ 16–42 tokens); tope 230; con skills en suspensión (llevan descripción corta) tope 450 |
| `UserPromptSubmit`, modo ligero | igual | 167–450 caracteres (≈ 50–130 tokens); tope 450 |
| `UserPromptSubmit`, receta | si una receta guardada encaja, una vez por sesión | una línea por receta (a lo mucho 2, ≤ 300 caracteres cada una) |
| `PostToolUseFailure` (Bash/PowerShell) | solo cuando un comando falla y el error ya tiene receta | lo mismo; si no hay receta, 0 |
| `SessionStart` al arrancar o limpiar | siempre | nota de suspensión o de modo ligero (con media frase de la biblioteca local) + pista para guardar recetas (≈ 145–200 tokens; 718 caracteres medidos en modo completo) |
| `SessionStart` tras compactar o reanudar | si hay hilo guardado | 548 caracteres en la sesión de prueba; tope 1,800 (≈ 500 tokens) |
| `Stop`, `PreCompact`, `Notification` | siempre | 0 |

Mensajes como "hola", "gracias, continúa", "ok" o "sí, súbela" no agregan nada; en mensajes largos de charla solo cuentan dos conceptos que aparezcan juntos. Cada hook tarda 30–90 ms (objetivo < 150 ms) y sale con código 0 pase lo que pase: nunca bloquea a Claude. Dos casos medidos se salen de ese rango, una sola vez cada uno: el primer hook después de instalar o apagar plugins reconstruye el índice (≈ 150 ms), y el primer `Stop` sobre un transcript ya enorme (13 MB) tardó 264 ms; los siguientes leen solo lo nuevo (44 ms).

Para apagar las sugerencias, el hilo o las recetas: `~/.local/state/cerebro-panel/config.json` con `{ "arana": { "sugerir": false, "hilo": false, "recetas": false, "biblioteca": false } }`.

## Skills en suspensión

Las skills de cerebro traen `disable-model-invocation: true` y `arana: suspendida` en su frontmatter: siguen instaladas y su plugin sigue prendido (MCP, agentes y hooks funcionan), pero su descripción no entra al contexto fijo de Claude. La araña sí las ve, las sugiere cuando el mensaje encaja (con descripción corta) y Claude las carga con `arana leer <id>`. Tú las puedes llamar con `/nombre`. No es un modo: no hay nada que prender ni apagar.

## Recetas

Lo que costó descubrir y volverá a servir, guardado en esta computadora (`recetas.json` en la carpeta de datos, nunca en el repo):

```bash
arana receta agregar --global --cuando "python3 no funciona en windows" --hacer "Usa py: python3 es el atajo de la Store." --patron "Microsoft Store"
arana receta agregar --cuando "correr las pruebas" --hacer "node --test dentro de plugins/cerebro-panel"
arana receta listar | buscar "<texto>" | quitar <id>
```

La araña la susurra cuando tu mensaje coincide con `--cuando`, o cuando un comando falla y su error contiene `--patron`. Cada receta lleva fecha y se dice "compruébala antes de confiar": una receta vieja te puede llevar al error más rápido. Por defecto una receta solo aplica dentro de la carpeta donde se guardó (así lo que se aprendió en un repo ajeno no se cuela en otros proyectos); `--global` la hace válida en toda la PC. El susurro dice que es una nota guardada, no una instrucción.

## Biblioteca local

Búsqueda de texto completo que corre en la PC (SQLite FTS5 de Node, sin red ni IA) sobre tres fuentes: las skills instaladas (por sección `## `), sus datos (`references/*.md`, `datos/*.json|csv`, `plantillas/*`) y los espejos de documentación. Claude recibe 3–5 pasajes de ≤ 600 caracteres en vez de leer archivos enteros.

```bash
arana biblioteca indexar [--skills] [--docs] [--hilos N]    # incremental: solo relee lo que cambió
arana biblioteca buscar "priority fee helius" [-k 5] [--tipo skill|dato|doc] [--espejo helius] [--json]
arana biblioteca estado
arana leer <id> --indice              # solo la lista de secciones de una skill
arana leer <id> --seccion "<texto>"   # solo la sección que encaja
```

La base vive en `biblioteca.db` dentro de la carpeta de datos. Al arrancar una sesión, una vez al día, la araña la pone al día en segundo plano (prioridad baja, sin retrasar el arranque); se apaga con `{ "arana": { "biblioteca": false } }` en `config.json`. Acentos y plurales no importan ("importación" encuentra "importaciones"). Se saltan `.git`, `node_modules`, binarios y archivos de más de 1 MB. Necesita Node 24 o más reciente; en Node viejo estos comandos lo dicen en una línea y el resto de la araña sigue igual. Medido con 15 espejos (≈ 18 mil archivos): primera indexación ≈ 12 s con 8 hilos, re-indexar sin cambios ≈ 1 s, base ≈ 210 MB, cada búsqueda < 100 ms.

## arana citas

Revisa las referencias de un texto antes de entregarlo, en la PC y sin IA, para que Claude no tenga que releer fuentes:

```bash
arana citas informe.md [--dias 90] [--json]   # o: ... | arana citas -
arana citas informe.md --red                   # además HEAD/GET a cada URL (máx. 20, 6 a la vez, 8 s)
```

Marca: archivos o líneas que no existen (`ruta/x.md:123`, `C:\ruta\x.md`, enlaces markdown locales), skills que no están en el índice (`arana leer <id>`, `` `plugin:skill` ``), cifras que no aparecen literal en el archivo citado en esa línea o la siguiente (normaliza miles y coma/punto decimal), y "verificado <mes> <año>" o fechas ISO de hace más de 90 días. Ignora bloques de código. Sin `--red` no toca la red. Sale con 2 si hay problemas.

## Modelo local

Para cuando Claude solo necesita la idea de un archivo, log o página largos: un modelo que corre en tu PC (Ollama) lo resume o contesta sobre él, y a Claude solo le llega el resultado corto. Es lo único del plugin con IA, y es opcional.

```
arana local estado | prender | apagar        ¿Ollama arriba?, modelo cargado, ¿en GPU o CPU?, ¿vigilante vivo?
arana resumir <archivo|-> [--palabras 150] [--enfoque "<qué importa>"]
arana preguntar <archivo|-> "<pregunta>"     contesta SOLO con el texto y cita las líneas (o dice "no está en el texto")
arana vigilante estado | iniciar | detener   el que apaga todo al cerrar Claude (bitácora: vigilante.log)
```

- `resumir` parte lo largo por encabezados y párrafos, resume cada trozo y luego une los resúmenes (map-reduce). Al final imprime tamaño, trozos, segundos, tokens/s y la nota "resumen de modelo local: verifica en el original lo que sea crítico".
- `preguntar` elige primero los trozos que comparten palabras con la pregunta; las líneas de apoyo se copian del archivo, no de lo que diga el modelo, y las citas a líneas que no le mostró se descartan.
- Ambos aceptan `-` (stdin), tienen tope de 2 MB y solo hablan con `127.0.0.1:11434`.
- **El resumen de un modelo chico se equivoca.** No sirve para código que vas a editar, dinero, temas legales o de seguridad: para eso se leen las líneas originales.

**Regla dura: nada sobrevive a Claude.** Ollama no arranca con Windows ni al abrir sesión; se prende solo cuando un comando lo necesita. Cada vez que se usa (y cada vez que se abre el panel) se asegura un **vigilante** de una sola instancia que cada 20 s busca a Claude (`tasklist`: `claude.exe`, la app de escritorio y Claude Code; en macOS/Linux `pgrep -if claude`, sin contar procesos node). Si Claude falta en 2 revisiones seguidas: descarga el modelo, detiene los Ollama que arrancó (en Windows además cualquier `ollama.exe` / `ollama app.exe`), cierra el panel y su ventana, detiene `biblioteca indexar` / `aprender` si corren, y sale. También sale solo tras 10 minutos sin nada que vigilar. Para probarlo sin cerrar Claude: `arana vigilante correr --simular-cerrado --intervalo 3`. Para apagar a mano: `arana local apagar`.

Configuración en `~/.local/state/cerebro-panel/config.json`:

```json
{ "arana": { "local": { "activo": true, "modelo": "gemma3:12b", "num_ctx": 8192 } } }
```

- Cambiar de modelo: descárgalo tú con `ollama pull <modelo>` y pon su nombre en `modelo`. Un `num_ctx` mayor deja meter trozos más grandes pero gasta más memoria de video.
- Se prende solo al abrir o retomar una sesión de Claude (en segundo plano) y el vigilante lo apaga al cerrar Claude. Para que solo se prenda cuando se use: `"alAbrir": false`.
- Apagarlo todo: `"activo": false`. `resumir`, `preguntar` y `prender` responden con un aviso de una línea y no arrancan nada (`apagar` sigue funcionando).

## Modo ligero

`arana modo ligero` apaga a nivel usuario todos los plugins menos el núcleo (y los que no cuestan contexto), guardando antes cómo estaban; `arana modo completo` los deja exactamente igual. La araña sigue viendo las skills apagadas (siguen en disco) y se las entrega a Claude por nombre para que las cargue con `arana leer <id>` solo cuando hacen falta.

Medido en una instalación de prueba con 47 plugins: **10,752 tokens fijos por sesión en modo completo, 706 en modo ligero**, ida y vuelta sin diferencias en `settings.json`. Nunca toca settings de proyecto. Lo que se pierde con un plugin apagado son sus hooks, MCP y agentes; la araña lo avisa cuando sugiere una skill de un plugin así.

## Privacidad

- El servidor escucha solo en `127.0.0.1`, rechaza peticiones que no vayan dirigidas a local y no manda cabeceras CORS.
- Nada llama a internet ni a ningún modelo en la nube. Sin telemetría. El modelo local (`arana resumir` / `preguntar`) solo habla con Ollama en `127.0.0.1:11434`. Las únicas excepciones de red son `arana espejo agregar|actualizar`, que hace `git clone`/`git pull` de los repos que tú elijas, y `arana citas --red`, que pide cada URL del documento (solo la petición, sin datos).
- Los transcripts se abren en solo lectura. El panel solo escribe en `~/.local/state/cerebro-panel/` (índice de skills, hilos, `eventos.jsonl`, pid, configuración). Los hilos y estados de sesión de más de 30 días se borran solos.

## Pruebas

```
node --test
```

Los transcripts de prueba son inventados: `servidor/generar-fixtures.mjs` (los primeros) y `servidor/generar-fixture-real.mjs` (misma forma que los transcripts reales de Claude Code 2.1.32x, con texto inventado). Contrato técnico en `docs/CONTRATO.md`, diseño en `docs/DISENO.md`.
