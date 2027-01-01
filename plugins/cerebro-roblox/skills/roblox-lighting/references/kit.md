# The code kit

Thirteen modules in `scripts/`. Copy the ones needed; most jobs need three or four.

**State of testing, 28 Dec 2026:** 39 tests pass in the Luau Playground against stand-ins for Roblox built from its real API list
(names, types, blending, zones, flicker safety, lamp budget, undo). **Nothing has run in Roblox Studio yet and nobody has looked at the
result.** So the first use is a test: `Probe`, one lamp, one zone, a look at the picture. Then remove this paragraph's warning.

After changing a module: `node tests/build.mjs out.luau`, then as its first lines say. Add a test for what you changed.

## Putting it in

1. Edit mode. A Folder `LightKit` in ReplicatedStorage; each file a ModuleScript with the file's name. They require each other through
   `script.Parent`.
2. From the command bar: `local Kit = game.ReplicatedStorage.LightKit; print(require(Kit.Probe).run())`.
   Edit mode keeps a module it has read: after changing one, require a `:Clone()` of the whole folder.
3. Before anything else: `local IO = require(Kit.LookIO); IO.backup("approved"); print(IO.source(IO.capture(), "approved"))`. Store the text
   and paste it into `Looks.all`. The backup folder keeps what numbers cannot: sky, blur, colour grading.

| Module | Use | Where |
|---|---|---|
| `Probe.run()` | What can be written today | Edit and play (answers differ) |
| `Audit.report(root?)` | Counts and faults, read-only | Edit, play |
| `LookIO` `backup(name)`, `capture()`, `apply(look)`, `restore(captured)`, `source(look, name)` | Save, put on, put back, print a look | Edit, play |
| `Looks` `all`, `from`, `mix`, `merge`, `at` | Looks as data; `from` says whose numbers | Anywhere |
| `Shots` `save`, `go`, `source`, `values(on)`, `flip(a, b)`, `done` | Compare from fixed cameras | Edit, client in play |
| `Rigs` `street`, `neon`, `spill`, `aim`, `bounce`, `shaft`, `clear` | Fittings on models that exist; undoable | Edit |
| `LightMath` `sunFor`, `sunAngles`, `pool`, `angleFor`, `rangeFor`, `kelvin`, `value` | Sums | Anywhere |
| `Director` `start`, `weather`, `setBase`, `moment`, `lightning`, `hold`, `stop` | The only writer of the place's light in play | Client |
| `Lamps` `start`, `setLevel`, `count`, `stop` | The only writer of lamp brightness in play | Client |
| `WorldClock` `set`, `now`, `strike` | Same hour and same lightning for everyone | Server sets, all read |
| `Flicker`, `LampBudget` | Used by Lamps | - |
| `Measure` `ab`, `sample` | Cost of a choice | Client in a playtest |

## A whole set-up

This example is run by the tests. `Looks.all.approved` is the text you pasted in step 3; the look must exist.

```lua
-- StarterPlayerScripts, LocalScript
if not game:IsLoaded() then
	game.Loaded:Wait() -- Director takes the place's own light as its base when it starts
end
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Looks = require(ReplicatedStorage.LightKit.Looks)
local Lamps = require(ReplicatedStorage.LightKit.Lamps)
local Director = require(ReplicatedStorage.LightKit.Director)
local WorldClock = require(ReplicatedStorage.LightKit.WorldClock)

local day = Looks.merge(Looks.all.approved, { Lamps = { Level = 0.3 } })
local dusk, night = Looks.all.neonDusk, Looks.all.neonNight
local swap = Looks.merge(dusk, { Lighting = { Brightness = 0 } }) -- sun and moon change places at 6 and 18: nobody sees it

Lamps.start({ most = 48, shadows = 4, reach = 220 })
Director.start({
	track = {
		{ at = 5, look = night },
		{ at = 6, look = swap },
		{ at = 7.5, look = day },
		{ at = 16.5, look = day }, -- a second mark holds the day; without it noon is half dusk
		{ at = 17.6, look = dusk },
		{ at = 18, look = swap },
		{ at = 19, look = night },
	},
	clock = WorldClock.now,
	lampLevel = Lamps.setLevel,
})
```

```lua
-- ServerScriptService, Script
local WorldClock = require(game:GetService("ReplicatedStorage").LightKit.WorldClock)
WorldClock.set(17, 48) -- 17:00, a day lasts 48 minutes. WorldClock.set(15.5) holds the clock still.
-- WorldClock.strike() is one lightning for everybody
```

- A light that never changes needs neither Director nor WorldClock: set it in Studio and stop there.
- A value left out of one mark falls back to the saved place at that hour (lamp level: 1), so name the same things in every mark.
- Rain, smog, power cut: `Director.weather(look, seconds)`, `nil` clears it. `setBase` ends the day track.
- Zone part: tag `LightZone`, attributes `Look`, `Priority`, `Blend`, `Lightning` (0 for a sealed room); invisible, CanCollide, CanQuery and
  CanTouch off; in a Persistent model when streaming is on. End the box at a bend, so nobody sees the change from outside.
- `Director.hold(true)` while another tool or a cutscene owns the light. A hit flash is a `Director.moment`, not a second script.
- If Lighting holds two effects of one class, give the kit's one the attribute `LightKit` = true.
- Lamp attributes, read all the time: `Full` true brightness (in play change this, not Brightness; in edit mode both), `Weight` who wins when
  there are too many (it also multiplies reach: at 1.5 a lamp burns from 330 studs, not 220), `Flicker`, `Always` ignores the lamp level of the hour, `Off` keeps it dark.
- If the project already has a lamp script or a light controller, carry the idea over into it. Two writers fight.
