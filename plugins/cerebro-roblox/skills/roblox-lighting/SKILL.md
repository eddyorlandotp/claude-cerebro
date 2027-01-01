---
name: roblox-lighting
description: "Luz de terror realista en Roblox: linterna, lámparas que parpadean, niebla, luna, interiores oscuros donde aún se vea el camino, neón, luz que se cuela por paredes. Lighting, Atmosphere, flicker."
disable-model-invocation: true
arana: suspendida
license: MIT
---

> **Nota del cerebro (no es del autor original).** Copia de [cramjah-coder/Roblox-Lighting-CLAUDE-SKILL-Eureka-](https://github.com/cramjah-coder/Roblox-Lighting-CLAUDE-SKILL-Eureka-), commit `35d6e6cf9b9c4de30be52181fc76eb1ce167a4fb`, licencia MIT (texto en `licencias/LICENSE-roblox-lighting.txt` del plugin). El contenido de abajo va en inglés y sin cambios. Revisado el 2026-12-31. Aunque el texto lo sugiera, publicar, subir assets, gastar dinero o Robux, cambiar permisos o tocar datos reales espera el "sí" del usuario. Los módulos de `scripts/` y los textos de `references/` están en la carpeta de esta skill. **Cuidado:** su autor los probó fuera de Roblox, contra piezas simuladas, nunca dentro de Studio: pruébalos en una copia del lugar y di que falta verlos en pantalla. El look `horror` es un punto de partida. No se copiaron sus pruebas (`tests/`).

# Roblox lighting

Light is decided in this order: one key light, the fill that keeps its shadows readable, the haze that separates near from far, and only
then glow and colour correction. Most bad pictures come from doing it backwards. Most wrong advice comes from old tutorials: Roblox
changed the important parts in 2025 and 2026.

Before Roblox work follow the Studio server's own rule (`list_roblox_skills`, `get_best_practices`).

## Rules

1. **Approved light is not yours to change.** If the user has approved a look, capture it first, propose, wait for a yes.
2. **Look facts up, do not remember them.** `references/facts.md` has the current state with dates. If a number is not there, say it is
   unknown; Roblox publishes no light limits.
3. **Measure before naming a cause of low fps.** Give the test that would tell, not the guess (`references/performance.md`).
4. **One writer.** One script owns Lighting, Atmosphere and effects; one owns lamp brightness. Extend an existing one, never add a second.
5. **Say where numbers come from.** Roblox's, another maker's, or your own untested start. A look nobody has seen on screen is a start.
6. **Judge by picture**, from fixed cameras, in colour and in grey, at the lowest graphics level too.

## Facts most often wrong

| Old belief | Now (28 Dec 2026) |
|---|---|
| Set `Technology` to Future | `LightingStyle` Realistic + `PrioritizeLightingQuality` on, **in Studio**. A running game may not write either |
| Lights reach 60 studs; tick `ExtendLightRangeTo120` | 120 for all, that switch does nothing |
| Atmosphere always starts at the camera; delete it for distant fog | `Atmosphere.StartDistance`, live |
| Neon is the only glow | Emissive masks on SurfaceAppearance, MaterialVariant, TerrainDetail. On Decals: do not count on it |
| Neon or emissive lights the wall | Neither does. Add a light |
| 4-stud walls stop light leaks | 6 studs, a hidden shell, or a corner wedge |
| Tween everything in Atmosphere, and the clock every frame | They update late or in steps. Exposure, ambient and colour correction for quick changes |
| A light works anywhere in a model | Only directly in a part or Attachment; and none survive in a SLIM far model |
| `LightAttenuationMode`, colour lookup tables, `AmbientOcclusionIntensity`, clear coat | In the API list, not released. Do not build on them |

## Which file

| Job | Read | Kit |
|---|---|---|
| Set up or restyle a place | `references/craft.md`, `references/facts.md` | `LookIO`, `Looks`, `Shots`, `Rigs` |
| Something looks wrong | `references/troubleshooting.md` | `Audit` |
| It is slow, or how many lights | `references/performance.md` | `Measure`, `Audit` |
| Day cycle, zones, lightning, lamps switching | `references/kit.md` | `Director`, `WorldClock`, `Lamps` |
| Aim the sun or a spot, lamp spacing, warm or cool white | `references/craft.md` | `LightMath` |
| Is a property usable today? | `references/facts.md` | `Probe` |

The kit is thirteen Luau modules in `scripts/`; `references/kit.md` says how to install them and what has been tested. Use them instead of
writing new ones.

## Order of work

1. Capture the present light and save camera shots.
2. Grey shapes, sun, sky, haze, exposure. Exposure then stays.
3. Key light. Fill and bounce. The way on. Then glow.
4. Bloom and colour correction, small.
5. `Audit`, `Measure`, low graphics level, a walk.
6. Show the user pictures from the same shots, before and after. Say what was not checked.

## Common mistakes

- Raising Ambient to rescue dark spots: it flattens everything. Light the spot.
- Pure black shadows: dark navy or brown instead.
- Bloom Threshold at 1 or lower: walls glow. 1.3-2.
- Shadows on every lamp: Roblox shadows only some, and they jump. A few narrow spots.
- Walls of SurfaceGuis in front of many lamps: reported at 15 fps. Measure early.
- Small things forever moving near shadowed lamps, or a field of view that never rests: shadows redraw each frame.
- Flicker above three flashes a second, or ignoring Reduced Motion.
