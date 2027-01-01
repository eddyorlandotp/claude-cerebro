---
name: blender-clothing
description: "Ropa en Blender para personajes: abrigos, uniformes y telas con pliegues, ropa que atraviesa el cuerpo, grosor y peso de la tela. Clothing, garment."
disable-model-invocation: true
arana: suspendida
license: MIT
---

> **Nota del cerebro (no es del autor original).** Copia de [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills), commit `b41afe28b202d88502666979493aaf093e3fccef`, licencia MIT (texto en `licencias/LICENSE-blender-skills.txt` del plugin). El contenido de abajo va en inglés y sin cambios. Revisado el 2026-12-31. Aunque el texto lo sugiera, publicar, subir assets, gastar dinero o Robux, cambiar permisos o tocar datos reales espera el "sí" del usuario. **Antes de correr un script:** pide Blender 5.2 LTS o 5.3 y Python 3.9 o más nuevo; revisa la versión instalada primero y, si es otra, dilo antes de seguir. Los comandos dicen `python skills/blender-core/scripts/run_in_blender.py`: cambia `skills/` por la carpeta real, la que contiene a esta skill (la primera línea de `arana leer` da su ruta). En Windows, si no encuentra Blender, define `BLENDER_EXE` con la ruta de `blender.exe`. Trabaja sobre una **copia** del `.blend`. De las 28 skills del autor se copiaron 12; si nombra otra `blender-*` que no está en este plugin, no se instaló.

# Clothing and deformation checks

Start with the unposed body and check the bind, scene scale and intended layer order. A shell extracted from the body suits a fitted garment. A coat, skirt or oversized sleeve needs a different silhouette, gravity folds and room to move. For loose garments use sewn panels or draping, then retopologize the result.

## Build a fitted garment

```bash
python skills/blender-core/scripts/run_in_blender.py --blend skinned.blend --tool garment -- --body Body --group Torso --name Shirt --offset 0.008 --thickness 0.003 --morphs --save dressed.blend
```

- Select `--group` with body weights above 0.5 or use a world-height band such as `--zmin 0.45 --zmax 1.05`. All vertices of a copied face must be in the region. Use the group for sleeves or when a height band would include unrelated fingers or legs. Choose a new garment name.
- `--offset` moves the shell along surface normals. `--thickness` adds outward Solidify. At metric scale 1, use millimeters of clearance for fitted fabric and increase gradually for outer layers. Inspect armholes, shoulder seams, crotch and collar. Moving every vertex farther out can cause self-intersection in concavities.
- Body UVs carry over. Check distortion, grain direction and new material assignment. With an armature the tool transfers groups by nearest face interpolation, keeps deform weights, limits influences and normalizes. Check `armature`, `vertex_groups` and actual paired motion.
- `--drape 40` settles a pinned top band over the body using classic cloth, then applies the result. Inspect the very first frame for intersections. Use `blender-simulation` for animated cloth or different pinning.
- `--morphs` transfers body keys using Surface Deform at rest. Drive matching body and garment values together. Keeping a live Surface Deform after the Armature can double the deformation.
- `--hide-body` adds an inverted Mask modifier and `Hidden_<name>` group while preserving one boundary ring. Inspect cuff and collar gaps, and verify how the exporter handles the mask before hiding skin permanently.

## Verify in motion

Use a working copy with an appropriate animation or the stress action from `blender-character-rigging`. Match the actual rig and garment names.

```bash
python skills/blender-core/scripts/run_in_blender.py --blend stress.blend --tool garment --require-pass -- --body Body --check Shirt --frames 1,10,20,30,40,50
```

`--check` alone measures the current pose. `--frames 1-50:5` checks a range, includes the final frame and restores the original time. Inspect `failed_count`, `failures` and `worst`. A sample with zero covered vertices is inconclusive and fails. Rays sample evaluated skin normals within 0.1 local units. A closer inward hit or less than 0.0005 outward clearance is flagged. This approximation can miss large gaps, grazing intersections and edges between vertices.

| Observation | Revision |
|---|---|
| Pokes through even at rest | Inspect flipped normals and local shell offset. Correct the pattern before smoothing weights. |
| Only fails when bending | Compare deformation weights with the body on both sides of the joint. Check modifiers and bind transforms. |
| Fails only on a body shape | Check the matching garment key, value and active driver. |
| Layers slide against one another | Use a shared deformation reference. Check adjacent layers as well as skin. |

Review the worst and neighboring frames, plus the silhouette from behind. Use `blender-asset-qa` for mesh quality. For a Roblox layered accessory, preserve the official cage topology, vertex order and UVs as described in `blender-export-pipelines/references/roblox.md`.
