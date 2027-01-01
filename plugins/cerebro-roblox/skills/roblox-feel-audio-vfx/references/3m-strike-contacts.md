## 3m. Contacts of a strike skill: painted pieces, beams and grain (flurry, heavy hit)

What a fist, a blade or a bolt throws up where it lands, when the skill is a run of contacts a few frames apart and each one must read as a drawn shape, not as a cloud. Read 3k first, and 3c for the clock and the beat table; this section is the pieces of one contact and how they were checked.

Evidence (2026-11-25, Studio Play on a desktop, a lab stage: two block figures, a camera about 19 studs from the contact at a field of view of 60, bloom on; a punch flurry of 3.6 s with a start, light taps every 0.075 s, heavy contacts every 0.066 s, a wind-up, an impact frame of 0.1 s and a last hit). It was built by hand three times against a public showcase clip of a similar skill, read frame by frame (numbers and method only; our own moves and pieces). The owner called the first build, particles and stretched sprites only, far below the target; of the second, whose heavy contact was one painted splat with a single outline, he said that scene was very poor and asked for a finer read of the frames; the third, this section, he called much better. That verdict is for the heavy contact; the other phases are our own reading. Nothing ran on a phone or in a published game.

**Ready parts.** The RoDesigner kit pack `fx` (`get_kit_pack`; without `pack` it lists the packs) has the painter (`FxPaint`), the piece engine (`SkillFx`: a sprite pool, needles and arcs from beams, emitters as data, a timeline), the flurry as a worked example to start from (`SkillFxExamples`), and the rules with every number (`docs/SKILL-FX.md`). Without the pack, build to what follows.

**Read the target first.** In a flurry every frame differs, so four frames of a phase tell little: read every frame of each phase, two at a time, at 4 times the clip's size or more, and write per frame which pieces are there (shape, edge soft or hard, colour steps inside, how far each reaches against a body). Then compare your build at the target's full frame, beat for beat, and at one crop of the contact cut the same way from both. Two mistakes cost us a build each: comparing against zoomed crops of the target made every size half or less, and a list of "what still differs" was taken for a pass.

**Three kinds of piece**, each new on every contact:

| The target shows | Piece | What failed in its place |
|---|---|---|
| A shape with points, lobes, a dark inside: a splash, a burst, thrown shards | a picture painted in code into an `EditableImage` and shown on a `BillboardGui` for 0.05-0.13 s | particle sprites from a texture pack: confetti and cloud at any rate; several flat pieces of one colour at 5 studs: one mass |
| Anything long and thin with a point at each end: needles, speed lines, crescents | Beams: a needle is two Beams back to back sharing a middle attachment (width 0 to w, w to 0); an arc is one curved Beam | a particle stretched along its velocity keeps square ends; a painted picture of spikes stretched over 13-19 studs showed stair steps (256 px) |
| Grain: specks, dots, mist, short dashes | particle emitters, emitted by count | |

A published game needs "Allow Mesh / Image APIs" on in its settings for `EditableImage`. Painted pieces are one-shot contact flashes, the case 3k's "No picture pieces" row allows: they live 3 to 8 frames, a new picture and a new turn on every contact, never in a loop or an always-on effect.

**Painting a shape.** Build it as a union of primitives, not as one outline round a centre: a shard (a base point, a direction, a length, a half-width that narrows to a point by a power, a sideways bend) and a blob (a circle whose radius wobbles by noise). One outline gave a symmetric leaf with lobes of one length (the second build); a union gives groups of shards with a long and a short side, a fan thrown one way, drips with round ends and loose chips, in one picture. Colour comes from three things:

- The distance to the edge (two chamfer passes over the mask): a dark line 1-3 px wide all round. A shard thinner than the line comes out dark all through, so thin tips and long thin spikes go dark by themselves, as drawn splashes do.
- A second, smaller shape inside: the burn (near black, a darker band of the body colour round it) and thin veins along some shards. Off-centre.
- Noise: the body colour turns toward a deeper tone in patches and toward the burn.

Paint 4-5 pictures per kind once at start (256 px each, one a frame; about 0.13 s each in a plain Luau runner, not timed in Studio) and pick one at random with a random turn per contact. Kinds that made the heavy contact: a crown (shards all round a small body), a fan (everything thrown to one side from a root a quarter of the picture off the middle, so the root sits on the contact and the fan points where you turn it), a spear (a pointed lens with a barb, flown point first), a handful of torn chips (mostly dark), a white flare (a lumpy body with thick rays). Write colours for the brightness the billboard is shown at: at `Brightness` 1.7 a stored 255 red clips flat, and we stored the dark tones at 1 / 1.7 of what the screen should show (set by eye, the brightness curve was not measured). A palette table (body, deep tone, band, burn, line, mark) makes the same shapes another element.

**One heavy contact** (sizes in studs on avatar-sized block figures, lives in seconds):

| Piece | Count | Size | Life | Notes |
|---|---|---|---|---|
| Crown | 1 | 8.5-12 | 0.085 | on the contact, `Brightness` 1.7 |
| Fan | 1-2 | 6.5-11.5 | 0.075-0.08 | root on the contact, each pointing its own way |
| A darker crown | every other contact | 4.5-7 | 0.07 | `Brightness` 1: a crimson piece on the red |
| Spears | 3 | 3-5.5 | 0.09-0.13 | start 4-7.5 from the contact, move out at 18-40 a second |
| Chips | 2 handfuls | 3-5 | 0.1 | start 3.5-7 out, 8-18 a second |
| White flares | 2 | 5-8 and 2.4-4 | 0.06-0.065 | `Brightness` 3.4 |
| Thin dark lines | 5 | 12-30 long, 0.07-0.15 wide | 0.06-0.1 | Beams through the contact, any direction in the picture plane |
| Thin white arcs | 4 | radius 1.8-5.5, width 0.12-0.5 | 0.08 | parts of rings on random planes |
| Needles | 2 white, 3 body colour, 2 stray, 5 dark dashes | 10-22 long; white 0.3-0.62 wide, body colour 0.55-1.15 | 0.1-0.19 | a flat fan to one side of the frame; they stay near their start and stretch |
| Grain | 10 sparkles, 6 dots | under 0.35 | 0.1-0.55 | plus 1-2 clusters of chip specks of 2-3.5 studs |

Pieces grow from 0.78 to 1.12 of their size over their life and are cut off, not faded. Most point up and to the struck body's side (two in three between 55 and 200 degrees on screen with the striker on the right of the frame, one in seven downward), so the floor stays clear. A light tap is a white dot of 1.1 studs for 0.05 s, a soft colour dot and 5 specks, on a steady cloud of chips and specks (about 300 pieces a second) that thins to almost nothing under the heavy flurry. The bodies must read through that cloud: its pieces run 30-66% transparent; at 0-10% the same stream was one opaque ball over the struck body.

**Size over the run: no step.** Of a build whose light taps were a 1.1-stud dot and whose heavy contacts were 8.5-12-stud splashes from the first one, an owner said the skill is small at first and then suddenly too big, and that it should be big from the start or grow naturally (the effect itself he called good, and said the short lives hide the hard edges of the pieces). What replaced it (seen on one recording, not judged yet): each tap is given how far the run has come (0 to 1) and from the second one also throws a small painted splash of 1.8 studs growing to 5.4, a small flare, then a spear and one short needle; the heavy contacts start at 0.55 of their size and reach full size over the first 40% of them, with sizes, distances and needle lengths scaled together and the counts thinned. Before building a run of contacts, write the largest piece of each contact in studs and let no neighbour be more than about 1.5 times the one before, except on the one beat meant as a break (the last hit, after a pause).

**Depth.** The painted pieces sit 0.45-0.75 studs toward the camera from the contact (the white flares 1.3): in front of the struck body, behind the striker, each kind at its own offset so that they sort the same way every time. Left on the contact they stood behind both bodies and read as a backdrop. The offset belongs to one camera and one pair of bodies: at 0.9-1.3 the splash covered the striker's arms and chest on the same stage. Set it on a recording, looking at the striker's arms.

**White.** The flare is a hard white picture with a separate soft additive dot behind it. (An earlier version of this section said a billboard never blooms; measured later, a billboard blooms once its `Brightness` is high enough: 3n, engine facts.) Three traps, all seen: a soft edge 14 px wide (of 256) left the flare half see-through over most of its body and it read pink on the red (5 px keeps it white); a glow dot at `Brightness` 4.5-7 read as a solid ball 3 studs across (now one dot of 1.8-2.3 studs at transparency 0.66; widened to 2.4-3.2 it was a pink disc on the red again); a wide pale glow disc behind a white star read as a sticker on a plate.

**Engine facts** (measured in Studio Play while building):

- `Emit` after moving one attachment twice in a frame puts both bursts at the second place: keep 3 attachment copies per emitter and use them in turn.
- A `BillboardGui` under an `Attachment` drew nothing until its `Adornee` was set to that attachment.
- A `Rate` written from a script every frame emitted nothing: emit by count from an accumulator (`Emit(n)`).
- A `Highlight` fill (`DepthMode` Occluded) is also drawn over billboards that stand in front of its model: a hit pulse on the struck body painted that body's outline on the splash and tinted the white flares. Keep such a pulse to moments with no billboard in front, or use the outline only.
- Painted pictures did not show in Edit-mode screenshots, only in Play.
- At a low frame rate one step is longer than a short life: at 15 frames a second a piece that lives 0.065 s was never drawn. Draw every piece once at age 0 before it starts to age.
- A frozen skill clock shows no painted piece: a piece is drawn when the clock crosses its event with a step above 0, so a paused frame or a jump to a time is empty. Check on slow recordings.

**Recording and checking.** A Studio window in the background ran at 15 frames a second, and at 7.5 while a capture ran, so a "real time" clip of a flurry misses most contacts. Run the skill clock at 0.25 (3c) and play the recording back 4 times as fast: 30 distinct frames per second of skill time. A capture stopped at 30 s with no warning, so one loop at 0.25 fits and one at 0.125 does not. Find the loop start by a value only the start sets (ours: the start beat's blue tint); the contrast alone also rose on the wind-up. Cut frames of the heavy flurry at the crop used for the target, set them side by side, and read: is the splash lopsided, does it have a line and a dark inside, are loose pieces thrown clear, is the white white, does it cover the struck body. Judge new shapes before Studio is touched: the painter is plain Luau and renders offline in a few seconds with any Luau runner when the engine calls are stubbed.

**Another element is its own shapes, not a palette.** The same flurry painted and tinted blue was the same explosion in blue (seen). A second builder, working only from this section and the kit, made a frost skill of the same structure by keeping the piece engine and writing a shape table first: what the body is cut like (faceted crystals in three tones with a pale cut core, where the red had lobed splashes), what replaces the burn (zigzag cracks), how the loose pieces move (splinters that fall and turn), what the impact frame does to the struck body (frozen pale, not lit). It kept the dark line, the sizes, lives and counts above, the white flares and the needle fan. Where the element's colours are the stage's (blue on a navy floor), the thin pieces go first: move them to the pale end and keep the line (seen, not judged by an owner).

**Still different from the target** (fourth build): ours is hard-edged where the target is soft and blooms; our crowns have more and thinner spikes than the target's broad lobes; the light flurry's cloud is thinner than the target's haze. Not measured: cost on a phone, the piece counts under several players' skills at once.
