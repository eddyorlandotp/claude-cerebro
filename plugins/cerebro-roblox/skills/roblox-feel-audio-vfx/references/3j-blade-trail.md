## 3j. A blade trail as a fan of bands (fast sword cuts)

A fast sword cut sweeps 150-200 degrees in 0.035-0.05 s, two or three drawn frames at 60 fps. This is a trail for such cuts that reads as one sheet ending in pointed tails, with a served module that builds it from the blade's own past frames.

Evidence: built in Studio 0.748 Play on 2026-11-20 on a dual-blade combo demo of ours (4.4 s, 15 strike windows on two blades: single cuts, double cuts, a spin and a crossed finisher), first as a pure function of time on the demo's exact poses. The band build was made earlier for a greatsword in another game of ours and approved by the owner there; here its times were scaled to the faster cuts. Fresh judges in two blind rounds (clip order flipped) named its defects: the fixes are the measured rows below, the rest is under Known limits. The owner watched the demo at real speed and asked for it in the product (2026-11-20). It was then ported to `scripts/blade_fan.luau`, which sees only the blade's guard and tip once per drawn frame, and run on the demo's body with 60 and 30 fps game frames emulated in a 0.2x capture and at real speed: no Output errors. At 60 fps it drew the same fans as the approved render at the beats compared (nine cut beats, the spin and the finisher) except the first cut, seen nearly edge-on, and over the whole clip its white and pink pixel shares were within 6 % and 9 % of the approved render's. Numbers are chosen by eye unless marked measured. No real phone, no published game.

Files: `scripts/blade_fan.luau`, one ModuleScript; strip in assets/vfx-examples/blade_fan_strip.jpg. Client only.

```lua
local BladeFan = require(ReplicatedStorage.Fx.BladeFan)
-- two Attachments on the blade: where the trail starts (just past the guard) and ends (the tip)
local fan = BladeFan.new(blade.TrailStart, blade.TrailEnd)
slashTrack:GetMarkerReachedSignal("Cut"):Connect(function()
	fan:swing(0.1) -- points cut from just before now to 0.1 s on draw; a spin: fan:swing(0.25, 0.6)
end)
-- on a hit, hold the fan as long as the tracks (scripts/hit_stop.luau)
local seconds = HitStop.play(character, victim, damage)
fan:setSpeed(0)
task.delay(seconds, function() fan:setSpeed(1) end)
```

Options are the fields of `BladeFan.defaults`: `bands` 7, `life` 0.15, `coreLife` 0.014, `grid` 1/150 s, `color` and `tail` (crimson by default), `lightEmission` 0.45, `brightness` 1.25, `minSpeed` 40 and `fullSpeed` 110 studs/s, `near` 5 studs, `light` true. One `RenderPriority.Last` binding updates every fan; set `BladeFan.autoStep = false` before the first `new` to call `BladeFan.step(dt)` yourself (a replay, a fixed-step capture).

**Anatomy.**

| Part | Numbers | Why |
|---|---|---|
| Bands | 7 along the blade, guard to tip, each overlapping its neighbours by 1.2 % of the blade; each band a chain of flat beams through its middle at the blade now and every 1/150 s back | one sheet; without the overlap a hairline shows between bands |
| Band life | the tip band lives `life`, the guard band 0.55 of it, every other band 0.78 of its own | tails of unequal length: the fan ends in a row of points, not one straight edge |
| Shape | full width for 55 % of a band's life, then narrowing to a point; the oldest live point is pulled back to where the life ends | each tail ends in a point exactly at its life |
| Colour | white to 4 % of the life, the body colour from 14 %, the tail colour (the same hue, darker) at the end; transparency 0.06 at birth, 0.12 at half life, 0.3 at the end | one hue family with a white-hot edge (section 3c) |
| Light | `LightEmission` 0.45, `Brightness` 1.25 | 1 burnt the fan white; 0.6 with 1.4 turned the crimson pale pink on a night floor |
| Core | the outer half of the blade, white, `LightEmission` 1, `Brightness` 2, for `coreLife` | the white-hot line right behind the edge |
| Gates | a band draws only for points cut inside a swing window and only where the tip crosses the blade's line faster than `minSpeed` (full at `fullSpeed`); within `near` studs of the camera it fades, gone at half of it | wind-ups, counterweight moves and holds leave nothing; a blade sliding along itself drew planks |
| Tip light | a `PointLight`, range 5, brightness 0.9 x the gate | the floor answers the cut |

**Times and the sweep.** The core scales with the sweep; the trail life does not.

| Cut | Sweep time | Trail life (tip band) | Core life |
|---|---|---|---|
| Greatsword, another game of ours | 0.16 s | 0.2 s | 0.05 s |
| Dual-blade cuts (the defaults) | 0.035-0.05 s | 0.15 s | 0.014 s |

Copied unchanged onto the fast cuts, the greatsword's numbers turned the whole fan white (a 0.05 s core covers a 0.04 s sweep), and at 0.2 s the bands piled into solid discs. Set `coreLife` to about a third of your sweep time and keep `life` near 0.15-0.2 s.

**Beams that curve without waves** (Studio 0.748, 2026-11-20):

| Fact | Consequence |
|---|---|
| Each beam spans 1/150 s, up to 30 degrees of a fast sweep; drawn with `Segments` 3 it showed as corners on the fan's edge (a judge named faceted edges) | `Segments` 10 |
| Straight beams showed a corner at every joint | curve each beam through its joints: `CurveSize0 = CurveSize1 = -length / 3`, each attachment's X pointing to the newer end (P1 sits along +X of `Attachment0`, P2 along -X of `Attachment1`, docs); the other sign drew S-curves |
| With X forced square to the blade every segment bulged into a wave, whether all bands shared one direction or each had its own: the hand moves, so the blade also slides along itself, and X sat up to 45 degrees off the band's path | X is each band's own path direction at that point (its two neighbours, the closer one weighted more); the width axis Y is the blade made square to X |
| Where the path runs almost along the blade (just before a cut) the width turned with it and twisted the ribbon; letting X tilt 35 degrees out of the blade's square plane left hatched teeth at the tails | cap the tilt at 20 degrees |

**From the blade's frames** (the module). It records the guard and tip every drawn frame and reads that record back on the 1/150 s grid. Measured against the demo's exact poses over the fast parts of all its cuts, error of the interpolated tip:

| Between two drawn frames | Mean at 60 fps | Mean at 30 fps |
|---|---|---|
| The grip frame's rotation (`CFrame:Lerp`) | 0.38 studs | 1.35 |
| Blade direction on the shortest arc, guard on a straight line | 0.35 | 1.27 |
| Blade direction on the shortest arc, guard turned with it about the point that move implies (served) | 0.29 | 1.25 |

- The blade turned up to 132 degrees between two frames at 60 fps and up to 231 at 30 (worst frame phase). Past 180 degrees the shortest arc runs the wrong way: a turn of more than 115 degrees whose next frame turns clearly the other way is redrawn the long way round from that next frame on. The next frame decides because a follow-through keeps the cut's sense; the frame before a cut is often the wind-up, which turns the other way (judgment).
- Cuts this fast keep their shape at 60 fps and lose it at 30, where most fans came out smaller. Give the fast part of a cut 3-4 frames of the frame rate it must hold: about 0.05 s at 60 fps, 0.1 s at 30.
- Hit-stop: `setSpeed(0)` stops the fan's clock. A hit lands between two frames, so the first held frame still shows the blade moved; the module counts that frame at full speed. Without it, that motion aged 0 s and the held frames showed a mostly white fan (white 10-12 % of the frame against 6-7 % on the approved render; 4-5 % after the fix).

**Feel around it** (the demo; chosen by eye, checked by the judges):

- The finisher holds 0.083 s (5 frames at 60 fps) on the second blade's landing, with a camera kick over 0.24 s: a 0.9-stud push, a 0.2-0.3 stud shake and the view 6 degrees narrower, decaying with the square. A 0.05 s hold with a 0.18 s kick went unnoticed by a judge. The demo shook the camera by position; a game uses the shake model of section 3b.
- A spin keeps its bands at 0.6 of their life (`fan:swing(0.25, 0.6)`): at full life the turns piled into one blob.
- One trail per blade. The demo's contact star at the end of each cut used a texture and stays out of the module: build impact flashes from sections 3c and 3d.

**Cost** (measured: Studio 0.748 Play on a desktop, the client at 15 fps, both blades, `os.clock` around the update of frames with a trail on screen):

| Setting | Instances per blade | Drawn at once, both blades | Update per frame, both blades |
|---|---|---|---|
| defaults | 172 beams, 181 attachments, 1 light | up to 204 beams | 1.11 ms mean, 2.27 ms max |
| `bands = 4, grid = 1 / 90` | 63 beams, 69 attachments, 1 light | up to 72 beams | 0.51 ms mean, 1.17 ms max |

An idle fan draws nothing and only records two positions a frame. Use the defaults for the player's own blades and the lighter setting with `light = false` for other players. Not measured on a phone.

**Known limits.** Two frames carry no bulge: a cut whose sheet curves out of its plane, seen nearly edge-on, drew a thinner sheet from 60 fps frames than from the exact poses. The judges still named these on the approved demo, and the owner kept the look: on overhead cuts and the finisher the fans are large and opaque enough to hide the head and torso for a few frames, and thin rings show between bands for 4-6 frames as the tails part. Judged on a dark stage only. No sound, no phone, no published game.
