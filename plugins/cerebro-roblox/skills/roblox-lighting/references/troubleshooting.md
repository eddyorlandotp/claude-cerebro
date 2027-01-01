# Symptom, cause, fix

Find the cause before changing numbers. Start with `Audit.report()`.

| You see | Likely cause | Do |
|---|---|---|
| Fog right in front of the camera, or only the far part should be foggy | Atmosphere starts at the camera | `Atmosphere.StartDistance` 100-250. Keep the Atmosphere; the old FogStart is ignored beside it |
| FogEnd, FogColor do nothing | An Atmosphere exists | Use the Atmosphere |
| Glare or Decay do nothing | Haze is 0 | Raise Haze |
| Far buildings look see-through against the sky | `Atmosphere.Offset` too low: the sky shows through them | Raise it in steps of 0.1 up to about 0.3; too high and far pieces pop in |
| Lamps switched off by a script are on again after walking back | Streaming brings a fresh copy with the server's values | Set it on the server, or tag the lamps and answer `CollectionService:GetInstanceAddedSignal`. With `Lamps`: attribute `Off` on the server |
| `Lighting.Technology` errors in a script | Deprecated and closed to scripts | `LightingStyle` in Studio (`facts.md`) |
| Lamp lights nothing | Not directly in a part or Attachment; or streamed out; or the lamp's part left the view | Move it; for a tiny holder try a larger invisible part (df/4750431) |
| Lamp has a hard edge, or stops short however bright | Brightness does not lengthen reach; above 120 Range is cut to 120; a spot ends at its cone | Brightness back to 1-3, Range up to 120, wider Angle; a second weak, wide light over the rim; else more lamps |
| A room is lit by a lamp outside it | Lamps without Shadows shine through walls | Less Range, aim away, or Shadows on that one narrow spot |
| Neon or emissive glows but the wall stays dark | They light nothing | Add a light: `Rigs.neon` |
| Neon looks white | Colour too pale, bloom too strong | Deeper colour, Threshold up |
| Emissive shows nothing | Colour map black there; mask not in the red channel; it is a Decal | Lighten the colour map; fix the mask; use SurfaceAppearance |
| Everything glows, picture is milky | Bloom Threshold at or under 1; too much Haze | Threshold 1.3-2; Haze down |
| Flat, grey, no depth | Ambient too high; key and fill equal; near, middle and far of one value | Ambient down; pick a key; haze between planes |
| Shadows black | Ambients near 0 with nothing to fill | OutdoorAmbient to dark navy, EnvironmentDiffuseScale up, a bounce light |
| Light creeps in at wall foot or room corners | Sky light is decided on a grid of 4-stud cubes. Known, Roblox does not treat it as a fault (df/2199799) | Walls 6 studs thick (4 fails, 5 not safe); or a shell of plain opaque Parts, CastShadow on, tucked inside the wall where nobody sees them; or a 2 x 2 wedge in the corner; or a zone look with both ambients dark. Mesh walls need Parts behind them (Roblox's docs say 1 stud or more; makers measured 6) |
| Metal looks like grey plastic | EnvironmentSpecularScale 0 | 1 |
| Metal is black at night | It mirrors a black sky | Something bright for it to mirror; a less metallic map |
| Shadows jump from lamp to lamp when turning | More shadowed lamps than Roblox allows | Far fewer shadows: `Lamps` with shadows = 4 |
| Some lamps missing at a distance | Limit on lights; streaming; SLIM far model carries no lights | Emissive for distance |
| Shadows gone on a friend's PC | Low graphics level | Expected. Do not let shadows carry the only information |
| Light snaps back or jumps | Two scripts write it | One writer (`Director`). Search for every write to Lighting |
| Sun crawls in steps, haze lags in a transition | Known engine behaviour (df/4368559) | Change sun and haze seldom; do quick changes with exposure, ambient and colour correction |
| Jump at 6 or 18 o'clock | Sun and moon change places | Low Brightness around both |
| "The current thread cannot write 'LightingStyle'" | Studio only | Set it in Studio; fake styles with other settings |
| Looks right in Studio, different in game | Studio's quality level; Camera effects; client scripts | Compare at the same quality; `LookIO.capture()` on both sides |
| Screenshot without lamps | Camera only just moved | Wait two seconds |
| Every lamp burns in edit mode, few in play | The budget (`Lamps`) runs only in play | Judge in play |
| Low frame rate | Unknown until measured | `performance.md`, in its order |
