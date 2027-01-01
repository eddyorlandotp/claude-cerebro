---
name: blender-asset-qa
description: "Revisar en Blender un modelo antes de entregarlo: normales volteadas, huecos, piezas sueltas, fotos desde varios ángulos y calificación. Asset QA, turntable."
disable-model-invocation: true
arana: suspendida
license: MIT
---

> **Nota del cerebro (no es del autor original).** Copia de [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills), commit `b41afe28b202d88502666979493aaf093e3fccef`, licencia MIT (texto en `licencias/LICENSE-blender-skills.txt` del plugin). El contenido de abajo va en inglés y sin cambios. Revisado el 2026-12-31. Aunque el texto lo sugiera, publicar, subir assets, gastar dinero o Robux, cambiar permisos o tocar datos reales espera el "sí" del usuario. **Antes de correr un script:** pide Blender 5.2 LTS o 5.3 y Python 3.9 o más nuevo; revisa la versión instalada primero y, si es otra, dilo antes de seguir. Los comandos dicen `python skills/blender-core/scripts/run_in_blender.py`: cambia `skills/` por la carpeta real, la que contiene a esta skill (la primera línea de `arana leer` da su ruta). En Windows, si no encuentra Blender, define `BLENDER_EXE` con la ruta de `blender.exe`. Trabaja sobre una **copia** del `.blend`. De las 28 skills del autor se copiaron 12; si nombra otra `blender-*` que no está en este plugin, no se instaló.

# Mesh and asset review

Inspect one coherent asset at a time. Include parts whose contacts matter. Exclude unused high-poly sources, cages, cutters and alternate LODs. A book and its cover can be checked together. A row of unrelated props will produce meaningless separation reports.

## Get measurements and images

```bash
python skills/blender-core/scripts/run_in_blender.py --blend asset.blend --tool qa_check --require-pass -- --objects Body Handle --profile game
python skills/blender-core/scripts/run_in_blender.py --blend asset.blend --tool review_shots -- --objects Body Handle --mode material --res 512 --out //review/material.png
python skills/blender-core/scripts/run_in_blender.py --blend asset.blend --tool review_shots -- --objects Body Handle --mode wire --views front right three_quarter --out //review/wire.png
```

Read `ok`, `pass`, `errors`, `warnings`, `skipped` and the per-object counts. `ok` reports execution. A successful review requires no errors and no automatic skips. With `--require-pass` a completed but rejected review exits 3. If asked only to audit, return findings without editing the asset.

| Profile | Intended interpretation |
|---|---|
| `game` | Evaluated topology and geometric contact, source UVs, weights, scale and materials. Open boundaries can be intentional. |
| `render` | Visual problems and missing materials. Tolerates some topology that an engine or printer cannot use. |
| `print` | Closed, consistent shells with no open boundaries, wire edges or degenerate faces. Separately check wall thickness, clearances and slicer output. |
| `roblox` | Per-mesh budget, closed topology, one in-range UV set, no n-gons and influence limits. Check avatar or accessory rules separately. |

Use exact mesh names in the active view layer for `qa_check`. Pass a PNG path to `review_shots`. Inspect the returned `sheet` and individual `views`. Use `random` for part boundaries, `wire` for topology, `solid` for silhouette and `material` for image placement. Wire previews limit thickness at acute corners and under parent scaling. For thin parts with uneven scale, inspect a close-up. Workbench previews do not evaluate the full shader. Check the final lighting in a real render.

## Prioritize defects

| Finding | What to check before editing |
|---|---|
| `zfighting` | Locate same-facing overlapping planes. Remove duplicates, change the panel construction or give a decal deliberate clearance. |
| `back_to_back` | Opposite faces can be a valid contact. Delete only hidden surfaces whose removal will not open a required closed shell. |
| `floating` or `enclosed` | Check intended attachment, origin, parent and gap. Inspect the reported center and part from several angles. Separate eyes, buttons or internal parts can be valid. |
| `inside_out_islands` or `inconsistent_normals_edges` | Inspect winding, face orientation and internal walls. Correct the affected region and recheck tangents. |
| Boundary, non-manifold or wire edges | Distinguish an intentional open sheet from a hole or duplicate interior face. Inspect caps before filling. |
| Duplicate vertices, loose geometry or zero area | Find the smallest intentional gap before choosing a merge distance. Preserve authored seams, split normals and morphs. |
| Unapplied or negative scale | Check parent and armature transforms before baking. Mirrored transforms can change winding downstream. |
| Zero-area, missing or overlapping UVs | Check the active layer and whether the set is unique, tiled, mirrored or a lightmap. See `blender-retopology-uv`. |
| Empty material slot or missing image | Check face assignments, packed images and library-relative paths. Verify scalar maps and normal data are Non-Color. |
| Unweighted vertices or excessive influences | Inspect deform groups and the Armature modifier with `rig_check`. Confirm weights in extreme poses. |

## State coverage precisely

Geometry checks use evaluated meshes unless `--no-modifiers` is set. UV, material and vertex-group diagnostics use source data. The UV overlap estimate uses a coarse per-mesh raster. It cannot certify a shared atlas. Proximity tests sample triangles and islands, so inspect near-tangent details manually.

`--eps` controls near-coplanar distance and `--tol` controls attachment tolerance in scene units. Match the physical scale of the asset. Above `--max-tris` (300,000 by default) overlap and detachment checks are skipped. Inspect individual parts and neighboring interfaces, or deliberately raise the threshold with sufficient memory. Avoid claiming full coverage from a partial check.

Report concrete defects by object, measured size or triangle count, supported exceptions and residual uncertainty. If repair was requested, rerun on the **saved** result. For exported files use `blender-export-pipelines` as well.
