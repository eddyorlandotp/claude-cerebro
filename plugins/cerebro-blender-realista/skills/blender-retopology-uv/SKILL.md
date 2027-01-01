---
name: blender-retopology-uv
description: "Retopología y UV en Blender: rehacer una escultura como malla limpia que se doble bien, costuras, texturas estiradas, densidad pareja. Retopo, unwrap."
disable-model-invocation: true
arana: suspendida
license: MIT
---

> **Nota del cerebro (no es del autor original).** Copia de [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills), commit `b41afe28b202d88502666979493aaf093e3fccef`, licencia MIT (texto en `licencias/LICENSE-blender-skills.txt` del plugin). El contenido de abajo va en inglés y sin cambios. Revisado el 2026-12-31. Aunque el texto lo sugiera, publicar, subir assets, gastar dinero o Robux, cambiar permisos o tocar datos reales espera el "sí" del usuario. **Antes de correr un script:** pide Blender 5.2 LTS o 5.3 y Python 3.9 o más nuevo; revisa la versión instalada primero y, si es otra, dilo antes de seguir. Los comandos dicen `python skills/blender-core/scripts/run_in_blender.py`: cambia `skills/` por la carpeta real, la que contiene a esta skill (la primera línea de `arana leer` da su ruta). En Windows, si no encuentra Blender, define `BLENDER_EXE` con la ruta de `blender.exe`. Trabaja sobre una **copia** del `.blend`. De las 28 skills del autor se copiaron 12; si nombra otra `blender-*` que no está en este plugin, no se instaló.

# Retopology and UV layout

Choose a topology target from the final use. Preserve the high-poly source until the low mesh has passed deformation, texture and silhouette checks. A successful remesh establishes a starting surface.

## Choose a reduction method

```bash
python skills/blender-core/scripts/run_in_blender.py --blend scan.blend --tool auto_retopo -- --objects Sculpt --method quadriflow --tris 8000 --save low.blend
```

Read `objects.Sculpt.low` for the actual new name. The tool hides the source in the viewport and render. It clears shape keys on the copy because the vertex correspondence changes. Check `tris_after`, `uvs_kept` and `shape_keys_dropped`. Reveal and select the source explicitly when baking.

| Method | When to use it | What to check |
|---|---|---|
| `quadriflow` | Organic scan or static prop | Targets roughly half the requested triangles in quads. Voxel remesh precedes a retry on the unremeshed mesh. Inspect fingers, holes and thin walls for fusion. Unwrap again. |
| `decimate` | Background prop or proxy | Targets a ratio and projects onto the source. Check boundary drift, silhouette and UV distortion. |
| `planar` | Flat CAD panels and boolean results | Dissolves by angle while respecting sharp, seam, material and UV borders. The triangle target does not control this mode. Check triangulation. |
| Manual | Faces and bending joints | Start with a separate mesh, surface snapping and Shrinkwrap. Check inside tight folds for projection to the opposite wall. |

Build concentric rings around the eyes and mouth. Route the cheek loop around the mouth corner. At elbows and knees, support the bending crease and allow enough loops on the stretching side. Place poles away from curvature peaks. Judge the loops in stress poses before committing to a bake. In 5.3 use `mesh.relax_edge_loops` or `mesh.space_edge_loops_evenly` on selected loops where appropriate.

## Unwrap for the texture set

```bash
python skills/blender-core/scripts/run_in_blender.py --blend low.blend --tool uv_pack -- --objects Sculpt_low --method smart --res 2048 --margin-px 12 --save uv.blend
python skills/blender-core/scripts/run_in_blender.py --blend uv.blend --tool texel_density -- --objects Sculpt_low --res 2048 --set 512 --margin-px 12 --save scaled.blend
```

- For hard-surface tangent-space bakes, split UVs at intentional hard shading edges. Place additional cuts on undersides and occluded sides. `--method seams --seams-from-sharp 60` marks edges by geometric angle. Inspect softer shading splits separately.
- `min_stretch` and `seams` need sensible cuts, especially on closed shells. Read `warnings` and per-object `fallback`. Smart projection is a quick alternative for rigid parts. For trim strips use Follow Active Quads and align rows to the trim texture.
- Use `AABB` to iterate, then compare coverage and packing time against `CONVEX` or `CONCAVE`. Pixel margins are divided by texture resolution. Leave enough room for bake dilation, lower mips and filtering.
- Target one shared atlas per invocation. Both pack and density changes can make shared meshes independent. `texel_density` without `--set` only measures. It uses the active UV layer, world transform and unit scale. Inspect `island_min`, `island_max` and `spread`. A good mean can conceal a collapsed island.
- For a square texture, density is resolution times the square root of UV area divided by physical area in square meters. Choose density from camera distance and platform memory. For example, 512 px/m uses a quarter of a 2K tile along a one-meter span. If `after.fits_0_1` is false, reduce density, increase resolution or split the set.

## Check exceptions

`--method lightmap` only adds `UVMap_Lightmap` and keeps authored UVs. `--lightmap` adds it after repacking the active layer with another method. Require unique, padded coverage for lightmaps. Stacked mirrored shells and repeating trim strips can be intentional for surface textures. Separate overlapping islands during unique bakes. For UDIMs check each tile and keep image sources tiled.

Verify a checker grid on the evaluated mesh and inspect `qa_check` for zero-area faces and approximate overlap. Its raster is per object and can miss tiny or cross-object overlaps. Review the full atlas in the UV Editor. In Blender 5.x UV selection state is shared across maps. Confirm the active layer and selected faces before invoking an Edit Mode operator.
