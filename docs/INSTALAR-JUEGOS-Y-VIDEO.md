# Agregar Roblox, Blender y video a una PC con Windows

> Para **Claude Code** en la PC del usuario. El cerebro ya está instalado ahí. Agrega tres plugins y un programa. Todo es gratis, sin cuentas ni claves.

| Qué | Versión | Para qué |
|---|---|---|
| `cerebro-roblox` | 0.3.0, 22 skills | Terror, luz, golpes, combate, rondas, pruebas, revisar código |
| `cerebro-blender-realista` | 0.1.0, 12 skills | Personajes y criaturas realistas |
| `cerebro-video` | 0.1.0, 4 skills | Historia, guion, movimiento y estilo de videos |
| `cerebro-panel` | 0.5.1 | La araña aprende a sugerir las nuevas |
| `luau-lsp` (programa) | 1.71.0 | Encuentra errores de escritura en el código del juego |

## Antes de empezar

- Que no haya subidas, pruebas ni renders corriendo en ningún chat: el paso final recarga Claude Code.
- No instales nada fuera de esta lista. No agregues otra conexión a Roblox Studio ni pases el proyecto a Rojo.
- Si un paso falla, detente ahí, no busques otra fuente y reporta el mensaje tal cual.

## 1. Plugins

1. Mira de dónde lee el cerebro esta PC: `claude plugin marketplace list`.
   - Carpeta local: `git -C "<esa carpeta>" pull --ff-only`. Si falla por cambios locales, avisa; no los borres.
   - GitHub: `claude plugin marketplace update cerebro`.
2. Instala y actualiza:

   ```bash
   claude plugin install cerebro-roblox@cerebro
   claude plugin install cerebro-blender-realista@cerebro
   claude plugin install cerebro-video@cerebro
   claude plugin update cerebro-panel@cerebro
   ```

3. `claude plugin list` debe mostrar las versiones de la tabla, los cuatro prendidos.

## 2. luau-lsp, el revisor de código

| | |
|---|---|
| Origen | https://github.com/JohnnyMorganz/luau-lsp, versión publicada `1.71.0` (13 dic 2026), licencia MIT |
| Archivos | `luau-lsp-win64.zip` y `scripts/globalTypes.d.luau` de esa misma etiqueta |
| Dónde queda | `%LOCALAPPDATA%\cerebro-herramientas\luau-lsp\1.71.0` |
| Qué **no** toca | El PATH, Roblox Studio, los archivos del juego, el registro de Windows |
| Datos | El modo que se usa (`analyze`) no manda nada. El envío de fallas al autor es aparte y viene apagado: **no** uses `--enable-crash-reporting` |

En PowerShell, todo junto:

```powershell
$ErrorActionPreference = 'Stop'
$v = '1.71.0'
$d = "$env:LOCALAPPDATA\cerebro-herramientas\luau-lsp\$v"
New-Item -ItemType Directory -Force $d | Out-Null

# El programa, comparado con la huella que publica GitHub
$r = Invoke-RestMethod "https://api.github.com/repos/JohnnyMorganz/luau-lsp/releases/tags/$v"
$a = $r.assets | Where-Object { $_.name -eq 'luau-lsp-win64.zip' }
if (-not $a -or -not $a.digest) { throw 'GitHub no muestra el archivo o su huella: detente y avisa.' }
Invoke-WebRequest $a.browser_download_url -OutFile "$d\luau-lsp-win64.zip" -UseBasicParsing
$h = 'sha256:' + (Get-FileHash "$d\luau-lsp-win64.zip" -Algorithm SHA256).Hash.ToLower()
if ($h -ne $a.digest) { Remove-Item "$d\luau-lsp-win64.zip"; throw "La huella no coincide: $h" }
Expand-Archive "$d\luau-lsp-win64.zip" $d -Force

# Los tipos de Roblox, con huella fija
Invoke-WebRequest "https://raw.githubusercontent.com/JohnnyMorganz/luau-lsp/$v/scripts/globalTypes.d.luau" -OutFile "$d\globalTypes.d.luau" -UseBasicParsing
$t = (Get-FileHash "$d\globalTypes.d.luau" -Algorithm SHA256).Hash.ToLower()
if ($t -ne 'e722cb7e0c4f50402f29c1d60d45fa9be107a5166627b0d3fa503c307df4069f') { Remove-Item "$d\globalTypes.d.luau"; throw "Los tipos no coinciden: $t" }

& "$d\luau-lsp.exe" --version
```

Debe terminar diciendo `1.71.0`. Si Windows bloquea el programa, no cambies la seguridad: avisa.

**Prueba.** Guarda esto como `prueba.luau` en una carpeta temporal:

```lua
local parte = Instance.new("Partt")
prnt("hola")
```

Corre `node "<carpeta de cerebro-roblox>/skills/revisar-codigo-luau/scripts/revisar.mjs" prueba.luau`. Debe marcar **dos errores seguros** (`Partt` y `prnt`). Borra `prueba.luau`.

**Quitarlo:** borra la carpeta `%LOCALAPPDATA%\cerebro-herramientas\luau-lsp`. No deja nada más.

## 3. Blender

1. Mira la versión instalada. Los scripts piden **5.2 LTS o 5.3** y Python 3.9 o más nuevo. Si es otra, no la cambies a media producción: las guías se leen igual y los scripts esperan. Dile al usuario cuál hay.
2. Si es correcta: `python "<carpeta de cerebro-blender-realista>/skills/blender-core/scripts/run_in_blender.py" env_report`. Si no encuentra Blender, define `BLENDER_EXE` con la ruta de `blender.exe`.

## 4. Videos: no hay que instalar nada

Con el ffmpeg que ya se usa, este comando busca lo que delata un video tipo diapositivas o dañado: imagen congelada 2 segundos o más, pantalla negra y silencios largos.

```bash
ffmpeg -hide_banner -nostats -i video.mp4 -vf "freezedetect=n=-50dB:d=2,blackdetect=d=0.5" -af "silencedetect=n=-45dB:d=1.5" -f null -
```

Lee las líneas con `freeze_start`, `black_start` y `silence_start`: dan el segundo exacto. Un silencio o una pausa pueden ser a propósito; míralos antes de corregir. Si el video no tiene sonido, quita la parte `-af`.

## 5. Recargar

La PC **no** se reinicia. Basta una de estas dos:

| Forma | Qué hacer |
|---|---|
| Sin cerrar | Escribir `/reload-plugins` en cada chat de Claude Code abierto, desde la PC (app de escritorio 2.1.260 o más nueva) |
| Reiniciar la app | Cerrar Claude por completo y abrirlo. En la terminal: salir y volver con `claude --continue` |

Las conversaciones se conservan con las dos. Cerrar la app corta lo que esté corriendo en ese momento.

## 6. Comprobar

1. `claude plugin details` de cada plugin nuevo: 22, 12 y 4 skills, con 0 hooks y 0 servidores MCP.
2. La araña debe sugerir:

| Pide | Debe salir |
|---|---|
| "el monstruo de mi juego de roblox atraviesa las paredes" | `cerebro-roblox:roblox-npc-ai` |
| "quiero que el monstruo del juego de roblox dé miedo" | `cerebro-roblox:terror-narrativo-roblox` |
| "en mi juego de roblox la bola no se siente cuando le pego con la espada" | `cerebro-roblox:roblox-feel-audio-vfx` |
| "el video parece diapositivas, hazlo más como película" | `cerebro-video:explainer-video` |

3. Si falta alguna: `/plugin`, pestaña Errors, y reporta el mensaje tal cual.

## Quitar todo

`claude plugin uninstall <nombre>@cerebro` con cada plugin nuevo, borrar la carpeta del paso 2 y recargar. No toca los juegos, los videos ni Roblox Studio.

## Herramientas revisadas que no se instalan

| Herramienta | Motivo |
|---|---|
| selene | Revisa casi lo mismo que luau-lsp, y para conocer Roblox baja datos de otro repo en cada PC |
| StyLua | Solo acomoda el código; cambiaría muchas líneas sin arreglar nada |
| Rojo, Rokit, Wally | Cambian la forma de trabajar: pasan el juego a archivos. Mejor al empezar un juego nuevo |
| ProfileStore | Es código para dentro del juego. Conviene cuando se guarde progreso |
| ffmpeg-skill | Buena y gratis, pero sacó cinco versiones en un día y repite lo que ya se hace con ffmpeg |
| HyperFrames | Haría videos por su cuenta y manda datos de uso |

## Sin comprobar

Todo se probó en Linux. En Windows falta: la instalación de los plugins, el bloque de PowerShell, `luau-lsp.exe` y los scripts de Blender. Por eso cada paso trae su comprobación.
