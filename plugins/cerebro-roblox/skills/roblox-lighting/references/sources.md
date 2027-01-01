# Sources

Gathered 28 December 2026, Roblox Studio 0.751. `df/N` = https://devforum.roblox.com/t/N. **Staff** = written by Roblox.
Everything is retold in our own words; numbers belong to the people named. If something of yours is credited wrongly, open an issue.

## Facts that decide the most

| Claim | Source |
|---|---|
| Lighting style and quality priority replaced Technology | Staff, df/3401512 |
| A running game may not change them | Roblox's API list ("PluginOrOpenCloud"); df/5050601 |
| Lamps reach 120 studs | Staff, df/3954367 |
| `Atmosphere.StartDistance` | Staff, df/5025106 |
| Emissive masks: red channel, no light cast, strength scriptable | Staff, df/4357705 |
| Emissive on decals reported not to work | Two makers, df/4865676 |
| Narrow spots cast the cheapest shadows, point lights the dearest | Staff, 2020, df/878634 |
| Limits on lamps and on shadowed lamps, numbers not published | Staff, df/4078256 and df/3818230 |
| Light creeping through walls is not treated as a bug | Staff, df/2199799 |
| Walls need 6 studs | Tested by a maker in 2020, df/429796. Roblox's indoor guide says 1 stud or more |
| Many SurfaceGuis and many lamps together: 15 fps | One maker with a test place, df/5017300. No staff answer when read |
| An invisible moving part redraws sun shadows | One maker, df/5042955 |
| Changing the field of view redraws sun shadows | Staff, df/4992827 |
| Sun shadows at 20 ms a frame in one game | Staff reading a profile, df/4755945 |
| Lowest draw distance 500 studs | Staff, df/4977292 |

## Where sources disagree

- Wall thickness: 1 stud (Roblox's guide) or 6 (makers).
- Whether shadows matter for speed: less than the scene (df/3127146) or often the dearest part (staff, df/3300953). Measure.
- "16 shadowed lights" (df/4239728) is one reply without a source.
- "Lamps turn simple at 300 studs" (df/68336) is one old measurement.
- Release notes marked "pending" do not prove a feature is off.

## Whose looks

| Look | From |
|---|---|
| `campfireEvening`, `cabinInterior`, `laserTag`, `island` | Roblox's documentation (create.roblox.com/docs) |
| `golden` | bloxdevguides.com, no named author |
| `lowSun` | Im_ClearAverage, df/4075958 (asking how to improve it) |
| `contrastDay` | CoasterOof, df/1104439 |
| `dimHall`, `brightOffice` | simplified.media, no named author |
| `horror` | generalistprogrammer.com |
| `underground` | After dostakek, df/3318168 |
| `neonDusk`, `neonNight`, `blueHour`, `wetOvercast`, `cleanLab` | This kit. Reasoned, never seen on a screen |

## Craft

- Key light first: Betancourt, 80.lv, 2017. Believable sources: Warren, 80.lv, 2016; Buttiens, 80.lv, 2019.
- Key against fill: Theodore, gamedeveloper.com, 2005. Lighting levels: Yang and Shaver, GDC 2018 slides.
- Neon alley: Tanasache, 80.lv, 2020. Neon city: Sisodiya, 80.lv, 2021.
- Lamp spacing: Global Designing Cities guide. White temperature: Tanner Helland's published fit.
- Halo cards: df/329530. Shafts that fade as you come near: df/2845337. Wet ground: df/2476461, df/863895. Parallax windows: df/2441916.
- Shared clock: df/2095004. Stepping shadows: df/1987388, df/4368559.
