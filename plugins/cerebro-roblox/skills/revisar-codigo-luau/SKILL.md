---
name: revisar-codigo-luau
description: "Revisar scripts Luau de Roblox antes de pegarlos en Studio: errores de sintaxis, nombres mal escritos, clases que no existen, número donde va texto. Linter, type check, luau-lsp."
disable-model-invocation: true
arana: suspendida
---

# Revisar código Luau antes de meterlo a Studio

> **Skill propia del cerebro.** Usa un solo programa de terceros, `luau-lsp` 1.71.0 (MIT), en su modo `analyze`: lee archivos, no los cambia y no manda nada a internet. Se instala con `docs/INSTALAR-JUEGOS-Y-VIDEO.md` del repo, con el "sí" del usuario.

Sirve para encontrar en un segundo lo que en el juego aparece tarde: una función mal escrita dentro de una escena que casi nadie alcanza a ver. **No** dice si el juego se siente bien, ni encuentra errores de lógica, de red o de tiempos. Eso se prueba jugando.

## Cuándo usarla

- Terminaste de escribir o cambiar un script y todavía no lo metes a Studio.
- Vas a publicar una versión: revisa todos los scripts del juego una vez.
- Un error solo sale a veces y quieres descartar primero lo obvio.
- Juntas el código de dos chats o de dos personas.

No hace falta Rojo ni cambiar la forma de trabajar. El código puede seguir viviendo en Studio.

## Cómo

La carpeta de esta skill es la que da la primera línea de `arana leer`.

1. **Ten el código en archivos.** Si vive solo en Studio, léelo con la conexión de Studio (`script_read` o la que haya) y guarda cada script en una carpeta temporal **fuera** del proyecto, con extensión `.luau`. Conserva el nombre del script para encontrarlo después.
2. **Corre el revisor:**

   ```bash
   node "<carpeta de la skill>/scripts/revisar.mjs" "<carpeta con los .luau>"
   ```

3. **Arregla los ERRORES SEGUROS.** Abre cada línea y confirma antes de cambiar. El programa sale con código 1 mientras quede alguno.
4. **Lee PARA MIRAR** y decide uno por uno. Muchas son falsas alarmas, ver la tabla.
5. **Vuelve a correrlo**, mete el código a Studio y pruébalo ahí. Pasar el revisor no es haber probado.

Con `--todo` enseña también la limpieza (variables sin usar, `wait` en vez de `task.wait`) y lo que no pudo saber.

## Cómo leer lo que dice

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| `SyntaxError` | El script ni siquiera arranca | Arreglar siempre |
| `Unknown global 'prnt'` | Nombre mal escrito, o variable que nunca se creó | Arreglar siempre |
| `Invalid class name 'Partt'` | `Instance.new` con una clase que no existe | Arreglar siempre |
| `Expected this to be 'number', but got 'string'` | Se pasa texto donde va número | Casi siempre es error |
| `Property X of type 'Humanoid' is read-only` | Muchas veces la propiedad **no existe** o está mal escrita, aunque diga "read-only" | Buscar el nombre en la documentación |
| `Key 'X' not found in ...` | Campo que nadie declaró, o nombre mal escrito | Mirar: en tablas que crecen sobre la marcha es normal |
| `... could be nil` o `got 'Humanoid?'` | Puede no haber nada ahí: personaje que murió o pieza que no cargó | Mirar: si puede pasar en el juego, revisar antes de usarla |
| `Unknown require` | No sabe dónde está el otro módulo | Normal con archivos sueltos |

Las falsas alarmas **no** se arreglan cambiando código que funciona. Si dudas, deja el código como está y dilo.

## Sacarle más

- **Una propiedad mal escrita (`hum.Helth`) se le escapa** si no sabe de qué tipo es la variable, y eso es lo normal en scripts sin `--!strict`.
- Poner `--!strict` en la primera línea de un script le pide revisar más a fondo. Empieza por los módulos que usan todos (daño, guardado, compras, rondas), no por todo el juego a la vez.
- Anotar tipos en las funciones (`function danar(h: Humanoid, n: number)`) hace que encuentre llamadas equivocadas en otros archivos.
- Si el proyecto ya usa Rojo, genera el mapa y pásalo: `--sourcemap=sourcemap.json`. Así reconoce los módulos entre sí y baja el ruido. No metas Rojo a media producción solo por esto.

## Sin el programa instalado

Si falta, el revisor lo dice y da la ruta donde lo buscó. Opciones, en orden:

1. Pedir el "sí" e instalarlo con la guía.
2. Mientras tanto, abrir el script en Studio: **Script Analysis** (pestaña Script o View) marca casi lo mismo, un archivo a la vez.

`LUAU_LSP` y `LUAU_TIPOS` apuntan a otra copia del programa y de los tipos.

## Lo que no hace

- No acomoda el código. Para eso existe StyLua, que no cambia cómo funciona el juego y por eso no viene aquí.
- No revisa la seguridad del servidor: `cerebro-juegos:roblox-anti-exploit`.
- No conoce lo que Roblox agregó después de la versión de los tipos. Si marca como inexistente algo nuevo, compáralo con la documentación.

## Seguir con

- Error que sale al jugar: `cerebro-roblox:roblox-debugging`.
- Probar en grupo: `cerebro-roblox:pruebas-multijugador-roblox`.
- Antes de publicar: `cerebro-roblox:roblox-publish-checklist`.

## Fuentes (verificado dic 2026)

- luau-lsp, modo `analyze`, platform y definitions: https://github.com/JohnnyMorganz/luau-lsp (etiqueta 1.71.0, commit af698a2473a0c79217164dc9608a607538aa0d62)
- Los avisos de fallas a su autor son opcionales y no existen en `analyze`: sección Crash Reporting del README de ese repo.
- `--!strict` y tipos en Luau: https://create.roblox.com/docs/luau/type-checking
- Comprobado en Linux, compilado desde su código: encontró 6 de 7 errores puestos a propósito en dos scripts, y ninguna falsa alarma en "errores seguros" sobre 24 módulos que ya funcionan. El que se le pasó fue una propiedad mal escrita en un script sin `--!strict`; con `--!strict` la encontró. En Windows falta probarlo.
