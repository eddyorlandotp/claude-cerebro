# Building the picture

Three things hold for most scenes: near, middle and far should be three different brightnesses; one main colour and one accent; every lamp
has a job. This file is how to get there in Roblox. Sources: `sources.md`.

## Order of work

1. **Save the old light.** `LookIO.backup("approved")`, and `LookIO.source(LookIO.capture())` into the notes. Save camera shots.
2. **Grey first.** Judge on plain shapes: sun direction, sky, haze, exposure. Then do not touch exposure again.
3. **Key.** The one light the place is about: low sun, a sign, a shop front.
4. **Fill and bounce.** Only where shape gets lost. Sky fill first, small lights second.
5. **Way on.** Exits, stairs, doors, people who matter. The main way brighter than side ways.
6. **Glow.** Signs, windows, screens, far lights.
7. **Bloom and colour correction last.** If the picture needs them to work, go back to step 3.
8. **Check** (below). Then switch each lamp off once: if nothing is missed, it goes.

## Ratios and sizes to start from

| Thing | Start |
|---|---|
| Key to fill | 3:1. Calm 2:1, drama 4:1, threat 8:1, film noir up to 20:1 |
| Street with dark between lamps | Pool as wide as the lamp is high (spot of 53 degrees), lamps 2.5-3 heights apart |
| Evenly lit street | Pool as wide as the lamps stand apart: at 2.5 heights a spot of 103 degrees |
| Emissive strength | Signs about 2, lit windows about 1.2 (kit starts, unseen) |
| Wet asphalt | Roughness .12-.2 in puddles, .55-.7 between, metalness 0 (kit starts, unseen) |
| Range of a spot | Distance to the rim of its pool x 1.35 (`LightMath.rangeFor`) |
| Bounce light | A quarter of the lamp's brightness, in the lit surface's colour, just off that surface |
| Colour | One warm, one cool, one accent used once |
| Bloom | Threshold 1.3-2, Intensity below 0.5 |
| Bright rooms, dark rooms | Never pure black: navy or brown, with one lit thing in view |

## Set pieces

- **Sign alley:** big sign as key; its colour spilling on wall and ground (`Rigs.neon`); something bright behind the player's way so the
  near things stand as dark shapes; two dim accents; the rest dark. Haze above 0 or the sign has no halo.
- **Textured sign on a wall:** emissive letters, and `Rigs.aim` from its lower edge to the pavement in the colour of the letters.
- **Neon tube:** Neon part in a deep colour, plus one light in the same colour. One larger light, not a chain of small ones.
- **Advert lit by a lamp on an arm:** `Rigs.aim`. Reads richer than a glowing board and costs less brightness budget.
- **Windows:** emissive mask in the facade sheet, a third to a half lit, in groups. A real `Rigs.spill` only at walking height.
- **Interior seen from the street:** put the room's brightest thing opposite the door.
- **Shaft of light:** `Rigs.shaft`, faint (0.08-0.15), wide end fading out, plus a real spot for the floor.
- **Wet street:** low-roughness MaterialVariant, `EnvironmentSpecularScale` 1, and lights standing **behind** the puddle as seen by the
  player. For long streaks under signs: thin see-through strips on the ground. No screen-space reflections exist.
- **Gobo (patterned light):** a part with holes in front of a shadowed spot, or a decal with see-through areas. One per place.
- **Lightning:** `WorldClock.strike()` on the server and nothing else; a running `Director` shows it. Thunder a second or two later, by ear.
- **Broken lamp:** attribute Flicker "faulty" on one lamp in thirty at most.
- **Dusk switching on:** `Lamps.Level` in each look, moved by `Director`.
- **Interiors:** a `LightZone` part with a look holding only what differs. Walls 6 studs thick, or a hidden dark shell of Parts, stop sky
  light leaking in (see `troubleshooting.md`).

## Looks in the kit

`Looks.from` tells where each came from. Roblox's own and other makers' numbers were seen working by them, in their places.
`neonDusk`, `neonNight`, `blueHour`, `wetOvercast`, `underground`, `cleanLab` were reasoned out for this kit and **have never been
seen on a screen**: nobody has published a full recipe for neon night, blue hour or a clean lab. Say so when offering them.

Two choices that exclude each other: halos in fog need Haze; visible stars need Haze and Glare near 0.

## Checking

1. Same shots each time (`Shots.go`), then wait two seconds: Studio draws local lights only once the camera rests. **Judge in a
   playtest:** edit mode shows every lamp burning, the budget works only in play.
2. `Shots.values(true)`: near, middle and far must be three different greys, and the way on the brightest patch.
3. Shrink to a thumbnail. Is there still a shape?
4. Noon, dusk, night, rain from the same shot, if the place has them.
5. Weakest graphics level (Test > Device Simulator > Performance): does it still read with bloom, shadows and far lamps gone?
6. Walk it. A still picture hides popping shadows, dark stairs and lamps that switch on late.
7. `Audit.report()`, then `Measure.ab` for anything that looks dear.
