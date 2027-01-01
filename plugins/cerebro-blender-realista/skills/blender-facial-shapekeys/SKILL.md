---
name: blender-facial-shapekeys
description: "Caras que hablan y gritan hechas en Blender: expresiones, parpadeo, boca que sigue la voz, formas faciales. Shape keys, lip sync, visemes."
disable-model-invocation: true
arana: suspendida
license: MIT
---

> **Nota del cerebro (no es del autor original).** Copia de [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills), commit `b41afe28b202d88502666979493aaf093e3fccef`, licencia MIT (texto en `licencias/LICENSE-blender-skills.txt` del plugin). El contenido de abajo va en inglés y sin cambios. Revisado el 2026-12-31. Aunque el texto lo sugiera, publicar, subir assets, gastar dinero o Robux, cambiar permisos o tocar datos reales espera el "sí" del usuario. **Antes de correr un script:** pide Blender 5.2 LTS o 5.3 y Python 3.9 o más nuevo; revisa la versión instalada primero y, si es otra, dilo antes de seguir. Los comandos dicen `python skills/blender-core/scripts/run_in_blender.py`: cambia `skills/` por la carpeta real, la que contiene a esta skill (la primera línea de `arana leer` da su ruta). En Windows, si no encuentra Blender, define `BLENDER_EXE` con la ruta de `blender.exe`. Trabaja sobre una **copia** del `.blend`. De las 28 skills del autor se copiaron 12; si nombra otra `blender-*` que no está en este plugin, no se instaló.

# Facial animation and shape keys

First determine the facial control contract. Use a shape set for tracked expressions or lip sync, bones for rotations such as jaw and gaze, or a hybrid when the destination supports both. Confirm the neutral pose and left/right convention. Preserve vertex count and order once the keys exist.

## Inspect and create channels

```bash
python skills/blender-core/scripts/run_in_blender.py --blend actor.blend --tool shapekeys -- --mesh Head --report
python skills/blender-core/scripts/run_in_blender.py --blend actor.blend --tool shapekeys -- --mesh Head --create arkit --report --save channels.blend
```

`--report` on an unkeyed mesh leaves it unkeyed. `--create arkit` adds missing names from the 52-channel set. `--create visemes` adds 15 speech channels. Newly created keys start at zero. These are **empty channels** until sculpted or populated from corresponding geometry. Check `unsculpted`, `max_offset` and, for ARKit, `arkit_missing`.

- Confirm Basis, vertex correspondence and the intended neutral expression from front and profile views. Keep separate eyes, teeth and tongue aligned with the jaw and eye controls. Avoid duplicating jaw motion in both a bone and a morph.
- Work on one expression at a time with the rest neutral. `shape_key_add(from_mix=False)` starts from the reference shape. `from_mix=True` captures the current combination. Set new values explicitly, especially when authoring through bpy.
- A blink should follow the eyeball surface and close at the lid margin. Test gaze extremes. For lip closure check contact in profile and the corners at a moderate jaw opening.

## Split, mirror and control

```bash
python skills/blender-core/scripts/run_in_blender.py --blend sculpted.blend --tool shapekeys -- --mesh Head --split eyeBlink --falloff 0.015 --report --save split.blend
```

This example requires a sculpted, symmetric `eyeBlink` input. `--split` divides the delta from Basis across local X=0. Positive X is treated as character left. `--falloff` sets the transition width in local units. `--style dot` uses `.L` and `.R`. The operation updates coordinates of matching destination keys. Verify the sum of the two deltas reproduces the source and leave the unsplit key at zero.

`--mirror browDownLeft` updates `browDownRight` using positional symmetry. Check center-line vertices and asymmetric regions manually. Existing target coordinates are replaced, so save the source. For meshes with nonmatching sides use an explicit correspondence map.

`--drivers FaceCtrl` creates a controller if needed and connects undriven key values to its properties. Inspect `already_driven` before assuming the new controller owns every key. Existing driver connections are preserved. For a corrective expression, use a driver on the Key datablock with `SINGLE_PROP` variables referencing the two contributing values. A product such as `a*b` activates only where both expressions contribute.

## Verify the expression set

Preview neutral, 50%, full influence, opposing sides and combinations such as blink plus squint or jaw open plus smile. A nonzero maximum displacement may still be a stray vertex. Inspect unaffected regions and silhouettes. In 5.3.0 avoid applying driven keys to Basis. Prefer 5.3.1 for this operation.

For delivery preserve the original rig, export morph targets and reopen the delivery with `check_export --require morphs`. Verify names, directions, normals and runtime driver behavior. Roblox dynamic heads have a separate pose specification. Mapping ARKit names alone does not produce that rig.
