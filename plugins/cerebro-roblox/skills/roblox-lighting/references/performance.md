# What light costs, and how to find out

**Measure before blaming.** The usual first guess, "too many shadow lights", is often wrong. In one large city project the heavy views were
dominated by the number of separate pieces and by client scripts; lamps and shadows hardly moved the frame. Another project's 28 fps
was 20 ms of sun shadows on the CPU (staff reading the profile, df/4755945). Only a measurement tells which.

## Measure in this order

1. Fix the graphics level by hand; automatic quality changes while you look. Stand still at the slow view.
2. **CPU or GPU?** Compare `Stats.RenderCPUFrameTime` and `RenderGPUFrameTime`; look at the MicroProfiler for client scripts.
3. **Split by swapping.** `Measure.ab(label, setA, setB)` with one thing at a time: GlobalShadows off; all lamp Shadows off; all lamps off;
   all SurfaceGuis off; half the scenery hidden. A difference inside the noise is no difference.
4. In the MicroProfiler: `ShadowMapSystem` and `Scene/Shadows` are shadows, `LightGridCPU` and `computeLightingPerform` the light grid,
   `Glow`, `SSAO`, `ColorCorrection` the effects.
5. Change the biggest one. Measure again. Repeat on the weakest PC you support.

Budget Roblox gives as an example: under 1,000 draw calls and 1,000,000 triangles in view.

`Measure.ab` with lamps: restart `Lamps` with other options from the script that owns it. Lights switched off by hand come back within a
quarter of a second. A module required in the command bar is, as far as known, a second copy: it would become a second writer.

## A large city

- Count what stands within reach of the player, not in the whole map: 600 lamps spread over 20,000 x 20,000 studs are almost none; the same
  600 along four streets are a budget question. `Audit` lists the most crowded 100-stud squares.
- `reach` x the largest `Weight` should stay inside the streaming radius, or lamps switch on where nothing stands yet.
- `Weight` decides who wins: street lamps 1.5, signs 1, window spill .7. Without it hundreds of small signs push out the street lamps.
- Past the reach a street is glass, signs and windows glowing in haze. If lamp pools are missed there, a faint baked spot in the ground
  texture costs nothing.

## Known costs

| Cost | How sure |
|---|---|
| Shadowed lights cost far more than plain ones. Cheapest to dearest: narrow spot, narrow surface, point (six directions). A cone over 120 degrees is close to a point | Staff, df/878634 |
| Range costs steeply, more so with shadows; still, one light of 120 is cheaper than four of 60 | Staff, df/3954367 |
| Too many shadowed lights: Roblox shadows a changing handful and the shadows jump | Staff, df/3818230 |
| **Many SurfaceGuis in front of many lights**: 51 screens + 250 lights ran at 15 fps, either alone above 125 (RTX 5060 Ti). Lamp shadows made no difference | One maker with a test place, Dec 2026, df/5017300. No staff answer |
| **Anything moving** inside the sun's shadow area redraws that part of the shadow map, also an invisible part with CastShadow off (0 to 200,000 shadow triangles a frame) | df/5042955; staff call it intended, df/3439857 |
| Changing the field of view redraws all sun shadows each frame it changes | Staff, df/4992827 |
| Moving the sun redraws them too | Staff, 2019, df/278531 |
| Things hidden behind walls still cast shadows and still cost | Staff, df/3300953 |
| Switching a light off (`Enabled = false`) removes most of its cost. `Brightness = 0`: nothing known | df/5017300 |
| Post effects: usually little | Roblox docs |
| Exact limits for lights and shadows, distance at which lamps go simple | **Not published.** "16 shadowed lights" is one unsourced reply; "300 studs" one old measurement |

## Cheap habits

- Glow for distance, real lights near the camera only: `Lamps` keeps the nearest 48 and gives 4 of them shadows. Those two numbers are
  starting points: set them with `Measure`.
- Shadows on narrow spots only, one per place where a shadow tells something.
- CastShadow off on parts under a stud, on glass, on invisible parts and on far fronts. Parts cast shadows however see-through they are.
- Keep moving things small and few near shadowed lamps and in the sun: fans, traffic, scrolling, invisible movers.
- Fully indoor place: GlobalShadows off (but OutdoorAmbient is ignored then).
- Scripts must not write a value that has not changed.
- Never build two behaviours for "weak" and "strong" PCs from the quality setting; make one that degrades well.
