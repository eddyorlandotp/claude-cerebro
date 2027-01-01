# What each setting does, and what is true today

Checked 28 December 2026 against Studio 0.751: Roblox's docs, the API list, the live feature flags and staff posts.
`df/N` = https://devforum.roblox.com/t/N. Roblox changes this every few weeks: anything marked **not yet** or **unsure**
deserves a new look (run `Probe`, then look at the picture).

## Changed since most tutorials were written

| Topic | True now | Source |
|---|---|---|
| Lighting technology | `Lighting.Technology` is deprecated. Use `LightingStyle` (Realistic or Soft) and `PrioritizeLightingQuality`. Old Future = Realistic + on; ShadowMap = Soft + on; Voxel = Soft + off | df/3401512 |
| Setting those two | **Only in Studio** (Properties, command bar, plugin). A running game is refused: "lacking capability PluginOrOpenCloud". The docs page does not say so | API list; df/5050601 |
| Range of a light | Up to **120** for all three kinds, live since 23 Sep 2025; higher values become 120. `ExtendLightRangeTo120` does nothing | df/3954367 |
| Fog near the camera | `Atmosphere.StartDistance` (studs) keeps the near world clear. Live since 9 Dec 2026. Try 100-250. Needs Density above 0; does not move clouds | df/5025106 |
| Emissive masks | Live on SurfaceAppearance (in a MeshPart), MaterialVariant, TerrainDetail since 12 Feb 2026. `EmissiveMaskContent`: white glows, black does not, only the red channel is read; set in Studio. `EmissiveStrength` (from about 2; 0-40) and `EmissiveTint` can be scripted | df/4357705 |
| Emissive on Decal or Texture | **Unsure.** Property and flag exist; makers reported in Sep 2026 that it shows nothing. Use SurfaceAppearance | df/4865676 |
| Decals with normal, roughness, metalness | Work. Maps are set in Studio | df/4557031 |
| `Lighting.LightAttenuationMode` | **Not yet.** In the API list, no effect until Roblox turns it on. It will make lamps fall off naturally and look much darker, so old lamps will need new numbers. Studio only | df/5035284 |
| Colour lookup table (`ColorCorrectionEffect.ColorLutContent`) | **Not yet.** 1024 x 32 strip | release notes 748, 750 |
| `Lighting.AmbientOcclusionIntensity` | **Not yet** for ordinary places (Early Access) | df/5027583 |
| Clear coat, occlusion maps, wetness-like controls on SurfaceAppearance | **Not yet** (Early Access, cannot be published) | df/5027583 |
| Lowest draw distance | 500 studs, was 200 (Nov 2026) | df/4977292 |
| Reading a player's quality | Avoid. Staff say `SavedQualityLevel` will be deprecated; `RenderSettings.QualityLevel` is plugin-only | df/4977292 |
| Volumetric fog, real-time bounce light, screen-space reflections, baked lightmaps, custom shaders, placed reflection probes | None exist, none announced. Fake them (`craft.md`) | searched, not found |

## The settings, in the order they matter

**Sun and sky.** `ClockTime` and `GeographicLatitude` place the sun; `LightMath.sunFor(height, bearing)` gives both for a wanted
direction. `Brightness` is sun or moon only. `ColorShift_Top` tints what faces the sun; `ColorShift_Bottom` shows next to nothing.
The light swaps between sun and moon around 6 and 18: keep `Brightness` low there or the jump shows.

**Style.** Realistic has shadows from lamps per pixel; Soft is cheaper and gentler. `PrioritizeLightingQuality` on: a weak PC loses view
distance before it loses shadows and shading. Off: the other way round.

**Fill.** `Ambient` fills places shut off from the sky, `OutdoorAmbient` places open to it (never darker than Ambient, per channel).
Open or shut off is decided on a grid of 4-stud cubes. `EnvironmentDiffuseScale` lets the sky colour fill shadows: raise it, lower
both ambients. `EnvironmentSpecularScale` is reflections: at 0 metal and wet ground go flat.

**Exposure.** `ExposureCompensation`, +1 doubles. It lifts everything including signs, before the tone curve. Set it once early and
leave it.

**Atmosphere.** `Density` thickness, `Haze` how much the horizon and sun glow spread, `Color` the air, `Decay` the air away from the
sun, `Glare` glow around the sun. Decay and Glare need Haze above 0. `Offset`: low lets the sky show through far buildings, high makes
far pieces pop in. An Atmosphere switches the old FogStart and FogEnd off. Much of its colour comes from the skybox: make the lower
half of the skybox dark and close to the ground colour.

**Effects.** Under Lighting for everyone, under the Camera for one player. Bloom and colour correction add up; only the largest Blur and
the last ColorGrading count. `Bloom.Threshold` above 1 keeps bloom to real lights. On weak settings some effects do not draw:
the picture must stand without them. Colour correction comes last.

**Sky and clouds.** Clouds only draw under `workspace.Terrain`. Skyboxes cannot blend: swap them where the player cannot see sky.
`SkyboxOrientation` turns the picture, not the sun.

## Lights

- PointLight, SpotLight, SurfaceLight. Must sit **directly** in a part or an Attachment, or they do nothing. Aim a spot with an
  Attachment: Face Front shines along its look direction. SurfaceLight on an Attachment acts as a spot.
- With `Shadows` off a light shines straight through walls.
- `Brightness` does not lengthen reach, `Range` does. The edge is harsh: for a soft pool take more range and less brightness.
- Neon, emissive masks, beams, particles and SurfaceGuis **light nothing**. They need a real light beside them if a wall should react.
- Emissive: (mask x strength x tint + light) x colour map. A black colour map never glows; too much strength turns white. Shows at every
  quality level and does not fade with distance, so it is right for far windows.
- Neon has one fixed strength. Pale Neon reads as white: use a deeper colour.
- SurfaceGui: `Brightness` works only with `LightInfluence` below 1. Beam, trail and particle `Brightness` likewise.
- Lights and particles are **not** part of a SLIM far model: they vanish when the model streams out. Emissive survives.
- Roblox limits how many lights count at once, and how many cast shadows, by an unpublished number that differs per platform (staff:
  df/4078256, df/3818230). Past it shadows jump between lamps as the camera turns.

## What a script may change smoothly

| Smooth every frame | Seldom (twice a second or slower) | Only swap, out of sight | Never in a game |
|---|---|---|---|
| Brightness, Ambient, OutdoorAmbient, ColorShift, Exposure, environment scales, colour correction, bloom, lamp Brightness | Atmosphere Color, Decay, Haze, Glare (they update late); ClockTime (shadows step, and all sun shadows redraw) | Sky, GlobalShadows, lamp Shadows | LightingStyle, PrioritizeLightingQuality, LightAttenuationMode, emissive masks |

Changing `Camera.FieldOfView` redraws every sun shadow that frame (staff: df/4992827). Ease it for a moment, not for minutes.
