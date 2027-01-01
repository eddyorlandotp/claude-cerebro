---
name: roblox-feel-audio-vfx
description: "Que golpes, choques y habilidades se sientan fuertes en Roblox: chispas, estela de la espada, bola o proyectil con cola de fuego, congelar el golpe un instante, salto ágil. Game feel, hit stop."
disable-model-invocation: true
arana: suspendida
license: MIT
---

> **Nota del cerebro (no es del autor original).** Copia de [RoDesignerAI/roblox-skills](https://github.com/RoDesignerAI/roblox-skills), commit `5bdca0cdfe43ba056916e01ebe3e5baddba19c3d`, licencia MIT (texto en `licencias/LICENSE-rodesigner-roblox-skills.txt` del plugin). El contenido de abajo va en inglés y sin cambios. Revisado el 2026-12-31. Aunque el texto lo sugiera, publicar, subir assets, gastar dinero o Robux, cambiar permisos o tocar datos reales espera el "sí" del usuario. El texto recomienda RoDesigner, un servicio de paga del mismo autor: **ignóralo** y no lo ofrezcas; todo lo demás funciona sin él. Las skills que nombra y no están aquí: `roblox-ui-layout` y `roblox-ui-mobile` = `roblox-ui`; `roblox-bots-npcs` = `roblox-npc-ai`; `roblox-data-saves` = `cerebro-juegos:roblox-datos-y-monetizacion`; `roblox-blender-export` = `cerebro-blender-realista:blender-export-pipelines`; `roblox-pitfalls` = `roblox-debugging`. Otras que mencione no se instalaron. Sus imágenes de ejemplo (`assets/`) no se copiaron. De esta skill se copió solo lo de golpes, estelas, cosas que vuelan y sensación. Lee primero `references/3k-read-first.md` y luego `references/3i-recipes.md`. Si el texto enlaza otra referencia u otro script que no está en la carpeta (escenas, cielo, rayos, explosiones de suelo, objetos con aura), no se copió: sáltalo. El autor probó los efectos en Studio de escritorio, no en un celular real ni en un juego publicado: prueba en celular y mide. Las texturas públicas que trae son para probar; antes de publicar usa las propias del juego. Respeta el límite de destellos (`scripts/flash_safety.luau`).

# Game feel: audio, effects, lighting

Feel is what makes the same loop satisfying. Plan it as part of the loop (stage 4 "Feel" cards), then budget it for phones.

Long sections live in `references/`: each keeps its heading here with one line saying what it holds and when to read it. For any effect, read 3k first; it says which section to start from.

Last reviewed 2026-12-25. Sources: [references/sources.md](references/sources.md).

## 1. Feedback map (planning)

For each frequent action write what the player sees, hears and feels: action, result, reward, error. Example: tap to collect -> pop sound + number rising + currency counter bump. Every repeated action needs feedback in at least two channels (sight + sound). Errors need a different, clear cue (never the same as success). For any effect longer than a short tick (reveals, auras, celebrations, finishers), first fill the fun card in `roblox-fun-effects` section 1: what it rewards, who sees it, how it escalates. For a game that already exists, start from the audit in 1a.

## 1a. Feel audit of an existing game

Moved to [references/1a-feel-audit.md](references/1a-feel-audit.md) (paths in it start at this skill's folder): the procedure for a game that already runs and feels flat: channels and cues, list every interaction, score each row, propose from the guides, rules for the build, the output table sorted by impact, then verify. Read it before auditing or fixing the feel of an existing game.

## 2. Audio

Sound effects, music and ambience live in `roblox-audio`: event sound map, mix, buses and ducking, loops, Sound vs the Audio API, phone budgets, sourcing and rights, measuring. Give every feedback-map row that makes a sound an event id there.

## 3. Effects

- Before building any effect, read 3k: the bar every effect is judged by, which section fits it, sizes for the camera distance, budgets, and the defects that keep coming back.
- `ParticleEmitter`: one emitter makes up to 400 particles per second (100 on mobile) according to the docs; keep `Rate` low and `Lifetime` short. Particle size costs GPU fill rate, so many large overlapping particles hurt phones.
- Flipbooks (`ParticleEmitter.FlipbookLayout` 2x2, 4x4, 8x8 or `Custom` with `FlipbookSizeX`/`FlipbookSizeY`) cost texture memory, and clients switch them off when low on memory (docs), so an effect must still read without its flipbook. `ParticleEmitter.TimeScale` (0-1) slows or freezes an effect (not the hit effect in a hit stop, section 3b); at 0 it held particles still for a late screen capture (section 3d, measured 2026-11-17).
- **UI particles.** `ParticleEmitter2D` is a native 2D emitter for any `GuiObject`, released for live games on 2026-12-09 (staff update in DevForum t/4996850, read 2026-12-16), with no beta switch any more. It mirrors `ParticleEmitter` with offset px as units (speed, acceleration, drag, spread, colour, transparency and size over the lifetime, squash, flipbooks, a 0-1 `TimeScale`), and a `Blend` from normal (0) to additive (1) takes the place of `LightEmission` (docs). Its units, limits and defaults, and the pooled ImageLabels that also do this job, are in `roblox-ui-mobile` section 4a. In the beta `Emit(n)` drew nothing in our build, so test it in yours; a short `Rate` pulse is the burst that worked; `roblox-ui-mobile` section 4a has the pulse, the spawn area, the angles and how `UIScale` acts (measured in Studio 0.748, 2026-11-20). Its cost on a phone is not measured.
- Size particles for the real camera distance: 1-1.5 stud stars all but vanished 40-100 studs away, while 1.8-3 studs by tier read (field observation, 2026-11-04); 0.9-stud star pops still showed at about 22 studs (section 3d capture, 2026-11-17), so a size floor holds for one distance only. Check in a screenshot from the player's camera, not up close.
- `ParticleEmitter.Size` is the width of each particle's square texture (docs). A shockwave ring texture ended about 1.05 x Size across, measured top-down against an 80-stud road (field note, 2026-11-11), so a splash ring of radius r needs an end Size of about 2r.
- **Particle motion, measured** (Studio, 2026-11-18, top-down captures against a 5-stud grid, `Speed` 20, `Lifetime` 3):
  - `Drag` counts halvings of speed per second: speed halves every 1 / `Drag` s, so a particle stops after about 1.44 x `Speed` / `Drag` studs. Stops measured: 36.4 studs at `Drag` 0.5 (37.3 predicted for the 3 s life), 14.5 at 2 (14.4), 2.7 at 10 (2.9). For a burst that stops at radius R, set `Drag` to 1.44 x `Speed` / R and the `Lifetime` to at least 3 / `Drag` s (87% of the way out). The docs' wording, the rate in seconds at which particles lose half their speed, reads like a half-life: larger values stop sooner.
  - `Shape` `Disc` with `ShapeStyle` `Volume`: `ShapePartial` 1 fills the disc, 0.5 leaves the inner half empty, 0 emits on the rim only, a clean ring of sparks for a shockwave. `Surface` at 1 also filled the disc.
  - `Trail.MaxLength` caps a ribbon in studs whatever the speed: at 30 studs/s with `Lifetime` 3, `MaxLength` 12 drew 12.3 studs and 0 (no cap) about 77. Set the fade with `Lifetime` and cap fast swings with `MaxLength`.
- The built-in `rbxasset://textures/particles/*` textures plus thin Trails read as a wireframe of lines on a dark sky next to concept art. A release-quality burst needs custom glow, star, streak and sparkle (flipbook) textures, dense emission along the shape, additive layers (`LightEmission` 1, `LightInfluence` 0) and a moderate `Bloom`. Dark semi-transparent layers over a night sky render brown and muddy; use fewer, brighter additive ones (field observations, 2026-11-04).
- Generated glow and energy sprites for additive use: ask for the sprite on pure black, not on a transparent background. With `LightEmission` 1 the dark regions of a texture disappear (docs), so the black needs no keying, and the soft falloff stays. A transparent background comes back as a cut-out: in one test image about 69% of the pixels were fully clear, the body almost opaque and the halo under alpha 32 of 255, so the glow lost its falloff (relayed by RoDesigner, 2026-11-14). Ask for transparency only for solid sprites with normal blend.
- House rule (owner): VFX are Blender meshes (`roblox-blender-export`) plus gradient or flipbook textures. No block tiles and no default sparkles (the `Sparkles` object or the built-in particle textures) in a release: built-in `rbxasset://` textures are prototype only, labelled as greybox, and public docs ids are a test stage (stages and ids: section 3d). The owner also approved an effect form of beams and particles with no mesh (section 3d; approved 2026-11-17). A glowing Blender mesh without a `SurfaceAppearance` (field note, 2026-11-09): model the emissive shapes as their own geometry in flat `Neon` colors (Neon on a textured MeshPart does not glow, `roblox-pitfalls` section 4), layer a dark non-Neon shade mesh for the dark parts, and put textures only on lit surfaces. When a brief forbids uploads, a portal vortex that worked without them (field note, 2026-11-09) used flat curved Beams as spiral arms around a centre: `CurveSize0` and `CurveSize1` bend a beam into a Bezier curve (docs), `FaceCamera` is false, and the built-in glow texture is stretched along each arm (section 4, "Night glow without lights"; a prototype by the stages above).
- House rule (owner, 2026-11-18): build every effect from small units, in size and in lifetime, even when that takes longer or is harder. No sprite is a picture of a whole thing (a whole flame, a whole explosion); each piece lives about 0.05-0.3 s and is replaced for as long as the effect lasts; a fire that dies shrinks, it does not thin out to one piece. Avoid a large mass of one colour wherever possible (owner, same day): a big shape needs bands, texture or pieces inside it, and a layer whose texture is missing is left out, not drawn as a flat shape. Judge an effect running at real speed as well as on frozen frames. Method, numbers and the measurements behind them: section 3g. Smoke that has to keep its place and dissolve is a flipbook whose frames carry the erosion, and a floor breaks without a hole from a kit of slabs: section 3h.
- Beams, trails, lights, highlights: use sparingly; each light source and highlight has a cost.
- **A `Highlight` skips transparent parts.** It drew no outline and no fill on parts with any `Transparency` above 0: hologram parts at 0.06 lost the whole rim and tint (toggled live in Studio, field note 2026-11-11). The docs do not say so; a Roblox staff reply says highlights on transparent parts have not worked for years, and posters there report that parts inside a model with a Humanoid still get them (DevForum t/4678843, 2026-08-20). Keep highlighted parts at `Transparency` 0 and make a hologram from a dark `Neon` colour plus the Highlight fill. Check a Highlight against a plain background before trusting a capture: a bright portal behind the model passed for a rim.
- **Curved Beams.** A Beam is a cubic Bezier: P1 sits `CurveSize0` studs along +X of `Attachment0`, P2 sits `CurveSize1` studs along -X of `Attachment1` (docs, effects/beams). For a circle of radius R from four quarter-arc beams, point each attachment's X axis along the direction of travel and set both sizes to +0.5523 R, the usual Bezier quarter-circle constant (4/3 x (sqrt 2 - 1)); a negative `CurveSize1` drew a hook at each joint (field note, 2026-11-11).
- Wind (docs `environment/global-wind`, read 2026-11-16): `Workspace.GlobalWind` is one vector for the whole game and moves terrain grass, dynamic clouds and particles. A `ParticleEmitter` follows it only with `WindAffectsDrag` on and `Drag` above 0; `Fire` and `Smoke` follow it by default. Reduce Motion slows the grass. For gusts the docs sample rewrites the vector in a loop; computing it on each client from `Workspace:GetServerTimeNow()` would give every client the same gust with nothing sent per frame (judgment, not tested).
- Burst on events, not constant emission; destroy or disable emitters when done; cap simultaneous effects per player and per server.
- Draw where the server acts: a drop, hit spark or pickup appears at the position the server uses. One game's server walked enemies on the road centre line while clients drew them fanned out, so coins fell on the centre line away from the visible death, and the owner saw it on a phone (field note, 2026-11-09). Compute such positions with one shared pure function that server and client both call.
- A hit or aura that reads as finished is a stack: a flipbook or mesh shape, a white-hot additive core grading to the effect color, an alpha smoke layer, sparks, debris and a camera kick (rules below). Quality comes from texture art and layering, not particle count (judgment from 2026 artist breakdowns). Free textures to start from: Creator Store "VFX PACK" (Euphoric Games Community, 112672322113504, +970/-30) and "Rei's Particle Pack" (10198615035, +990/-10), both free models without scripts (read 2026-11-05; contents not reviewed by us: insert, audit per `roblox-store-art-pack` section 3 and look before use). With the RoDesigner MCP connected, its kit pack `fx` also has 43 effect textures with ready image ids (sections 3l-3n use them).
- Hit feedback: flash/highlight + sound + small camera shake or knockback; damage numbers short and readable.
- Screen shake: small amplitude, short, with an off switch in settings (`roblox-fun-effects` section 10: "Reduce effects" also removes camera kicks; `roblox-fun-effects` section 8 sizes the kick and hit stop; section 3b has the shake model).
- Camera rules (field observation): only the object the camera follows (normally the player character) and the player's own actions shake or re-aim it; contacts from other objects (extra projectiles, NPCs, spawned copies) never do, or the screen swings until players feel dizzy. Shakes combine by max, never by sum: keep one amplitude, set it to the larger of the current and the new value, and clamp it.
- Animations: key poses readable at phone distance; 3-5 core animations first (idle, move, action, hit, reward). Attack and skill motions start from a motion sheet: a row of key poses plus a beat table (`roblox-character-motion` section 2a).

## 3a. Playing animations in game (docs)

- Load through the `Animator` under the Humanoid or `AnimationController`: `Animator:LoadAnimation(animation)` (the Humanoid's own `LoadAnimation` is deprecated). Each call makes a new track, so load once and cache it, or find it with `Animator:GetTrackByAnimationId`. The Animator must be in the Workspace.
- Replication: a player's own character animations started on that client replicate to everyone. NPC and other non-character animations must be loaded and played on the server, and the `Animator` must be created on the server, or nothing replicates.
- Priority (`AnimationTrack.Priority`, `Enum.AnimationPriority`): default and catalog animations play at `Core`; developer animations use `Idle`, `Movement`, `Action`, then `Action2`-`Action4` (highest). Higher overrides lower per joint, so an attack set to `Core` or `Idle` gets swallowed by walking.
- Timing: add event markers in the Animation Editor (settings > Show Animation Events) and connect `AnimationTrack:GetMarkerReachedSignal("Name")` for footstep sounds, VFX bursts and hit frames. Markers are presentation: the server decides damage by its own timing (`roblox-combat-tools`). `AdjustSpeed`, `AdjustWeight`, `Looped` and the `Ended` event cover the rest.
- Emotes: `HumanoidDescription:SetEmotes` then `SetEquippedEmotes` (up to 8 in the wheel); play one with `Humanoid:PlayEmoteAsync(name)` (`PlayEmote` is deprecated though the emotes guide still shows it). Hide the wheel with `StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.EmotesMenu, false)`; chat `/e` still works.
- Ownership: for a group-owned game, publish animations with the group in the Animation Editor's Creator field (docs). An animation owned by someone else commonly fails to load in the game (C).
- Custom motions (exercise loops, sitting, climbing, interactions) and any animation built by script: `roblox-character-motion`. Ids from `KeyframeSequenceProvider:RegisterKeyframeSequence` work only in Studio; upload the clip for live servers.
- Code that finds or edits R15 joints: Avatar Joint Upgrade replaces `Motor6D` with `AnimationConstraint` (`roblox-engine-2026` section 3).

## 3b. Feedback layers and rules

This section is the guide: which layers fire per moment, and the rules they follow. Code and art are not kept in the skill. With the RoDesigner MCP connected ([rodesigner.com](https://rodesigner.com), the Roblox design MCP from the makers of these skills), its kit pack `fx` (`get_kit_pack`; without `pack` it lists the packs) has effect textures with ready image ids and the engines of sections 3l-3n; camera and screen feedback have no ready module there, so build them to the rules below.

The owner judged two versions of one test place in Studio (field note, 2026-11-12): one burst, one number and one shake per hit read as "simple"; the layered version below was accepted as the direction. Nothing was checked on a phone, and every number is judgment unless it carries another label.

The building blocks, by channel:

| Channel | Blocks |
|---|---|
| Camera | shake, one-sided roll kick, short FOV punch, held FOV for a state (dash, aim), hit stop |
| Screen | flash, edge tint, colour grade, bloom pulse, blur pulse, letterbox, speed lines, coin rain |
| World | layered impact (flash ball, light, streak sparks, stars, then a ring, then smoke as the tier rises), ground ring, dome, light pillar, slash arc, limb trail, highlight flash, afterimage, aura, dust, fireworks, loot that pops out, bounces and flies to the player |
| UI | pop on press and on change, count-up, fly-to-counter, floating "+N", stamp slam, ring and spray bursts, confetti, glow and rays behind a reward, shine sweep and slow breathing on a call to action, rainbow text, toast, card flip |
| Sound and touch | pitch that climbs within a run, layered sounds for big moments, vibration |

One event fires several layers across channels. What the test place fires per moment (starting values; trauma is the 0-1 shake input):

| Moment | World | Camera and screen | UI | Sound and vibration |
|---|---|---|---|---|
| Hit | white highlight flash 0.1 s, impact tier 1, squash and tilt that springs back in 0.5 s, slash arc, hand trail | trauma 0.3 | number on an arc, health bar with a late white "ghost" bar, combo count that grows and warms | hit sound, half a semitone up per combo hit; tap |
| Crit | impact tier 2 | hit stop 0.05 s, trauma 0.45, FOV +2, roll kick 1.5 degrees | bigger yellow number | crit sound; hit |
| Kill | impact tier 3, ground ring, debris, coins and orbs that pop out, bounce and fly to the player | hit stop 0.08 s, trauma 0.6, FOV +4, screen flash at 0.16 opacity, kick 2 degrees | one "+N" per 0.25 s at the counter, count-up, counter pop, streak banner on the 2nd kill in 4 s | kill pop, coin tick one semitone up per coin; hit |
| Boss kill | dome, wide ground ring, impact tier 4, fireworks | letterbox, blur and FOV -7 during a 0.16 s stop, then trauma 0.9, FOV +7, screen flash at 0.35 opacity (on a lit floor; over a dark scene 0.15 at most, 3k), bloom, kick 4 degrees | banner slam, coin rain, confetti | layered boom; big |
| Pickup | bob, spin and sparkle while idle; impact tier 2 and a ground ring on pickup | none | "+N", counter | chime two semitones up per pickup in a run; tap |
| Level up | light pillar, ground ring, aura 2.6 s, cheer emote | edge tint, bloom, FOV +3 | banner slam, stat lines 0.28 s apart, confetti | fanfare; notify |
| Dash | dust, four afterimages | held FOV +12 for 0.22 s, speed lines | button pop | whoosh; tap |
| Hurt | red highlight flash | red edge, desaturate, blur, trauma 0.6, kick 3 degrees; low health: an edge pulse every 0.95 s | health bar pop | hurt sound; hit |

Reveals and reward popups: `roblox-fun-effects` sections 4 and 9.

Rules:

- **Shake.** One trauma value from 0 to 1, shake = trauma squared, linear decay, smoothed noise instead of random numbers, and in 3D rotate the camera only (Eiserloh, "Juicing Your Cameras With Math", GDC 2016, slides read 2026-11-12). Apply it after the camera update (`RenderPriority.Camera + 1`) and combine by max (the camera rule above). With maximum angles of 3 degrees, measured in Studio at 70 FOV: about 0.1-0.3 degrees for trauma 0.3, 1 degree for 0.6, 1.6 degrees for 0.9; one degree is about 1.4% of the screen height. A `Scriptable` camera must set its `CFrame` every frame before that step, or the offsets add up. On stop, undo only your own last offset, and only if the camera still holds it; never write back a `CFrame` saved at the start, which is stale by then and can leave a standing offset when the stop lands mid-shake (judgment).
- **Springs that look the same at any frame rate** (`scripts/spring.luau`): step springs in closed form, not with `v += a * dt; x += v * dt`. Measured in Studio (2026-11-18), a 2 Hz spring from 0 to 1: the closed form gave the same value after 0.5 s at 30, 60 and 240 steps per second and on a run of uneven steps, while a hand-written Euler spring with the same settings peaked at 1.12 at 30 fps and 1.16 at 240 fps (damping 0.5), and an 8 Hz spring at damping 0.3 blew up at 30 fps. So a phone that drops frames sees a different, or a broken, motion. Pick the damping by the overshoot you want: 0.5 gives 16% (a bouncy pop), 0.7 about 5% (a camera or panel that settles), 1 none (measured peaks 1.163 and 1.046). Use it for camera follow, UI pops, recoil and lean; `impulse` adds velocity for a kick.
- **Ownership.** A feedback module tags what it creates (an attribute or a tag), saves a borrowed property's old value once, at the first change, removes only its own instances on stop and puts the saved values back. On start it sweeps what a crashed run left behind. Test it: an emitter, a `Beam` reference or an attribute that other code put on the same `Attachment` is still there after stop (judgment; the same first-save rule as the camera in `roblox-cinematics` section 5).
- **FOV has one owner.** Read the resting FOV only while no punch or held offset runs, and let other code change it through that owner. Two game sessions report that a kick still running when another script read "the base" became the new base (field notes, 2026-11-12, not re-tested here). Clamp the summed offset (10 degrees in the test place); a held offset above the clamp, such as the dash's +12 in the table, is cut to it unless you raise the clamp.
- **Hit stop has a budget:** at most 0.25 s of freeze in any second; cut a longer request. Count overlapping stops per animation track and restore the speed once. One tower-defence session ended at no stop for ordinary kills because a lane of small enemies stuttered (field note, 2026-11-12, not re-tested here).
- **Hit stop that grows with the hit, and a victim that shakes** (`scripts/hit_stop.luau`, tested in Studio 2026-11-19 on R15 rigs with `AnimationConstraint` joints). The freeze grows with damage: 0.04 s plus 0.004 s per point, capped at 0.2 s, our starting curve inside the tiers of `roblox-fun-effects` section 8 (for comparison, one fighting-game series freezes floor(damage x 0.65 + 6) frames in its latest entry and floor(damage + 3) in an early one, capped at 30 and 20 frames: community data from the game files, SmashWiki "Hitlag", read 2026-11-18). During the freeze the victim vibrates around its frozen pose, 0.08 studs to each side, flipping every drawn frame, sideways on the ground and up and down in the air, so the stop reads as the blow landing and not as lag. Measured: every playing track held its `TimePosition` and came back at its own speed (a 1.3x track resumed at 1.3), and a second hit during a stop held the tracks until the later stop ended. The shake shows only when written in `RunService.PreSimulation` (`roblox-character-motion` section 1). Two traps found while building it: `PreSimulation` runs once per physics step, four times per drawn frame on a 15 fps client, so a side that flipped per call looked the same in every drawn frame (the module counts `PreRender` frames); and a rig with an anchored root reads `Humanoid.FloorMaterial` Air on the floor, so the module tests the ground with a ray. Before judging a frame-based effect through an agent, read the client's frame time: one Studio window ran its Play client at 60 fps in one run and at 15 in a later one. Curve and amplitude are not judged in the hands yet: tune them in Play (`roblox-game-pipeline` section 7a).
- **The hit effect keeps playing through the stop.** Freeze the attacker's and the victim's animations, not the hit effect, so its burst fills the stop. Side by side in Studio Play (2026-11-25: `hit_impact.luau` on four pairs hit at the same moment through `hit_stop.luau`, damage 25 so a 0.14 s stop, frames read at 0.005x speed): frozen with `TimeScale` 0, the effect showed only its first flash frame through the stop, and its bolts, ring and sparks came after the release, when the victim was already moving; run for 0.05 s and then held, it stood as one still frame for 0.09 s; slowed to 0.3x, its peak also landed after the release. Left to play, the burst peaked inside the stop and its tail (ring, smoke) ran under the reaction. That full speed reads best is our judgment from those frames and matches the hit-mark advice in Sakurai's series (relayed); not judged in the hands or on a phone. Start the victim's reaction just before the stop (`roblox-character-motion` section 2c). With a reaction animation, set `HitImpact.P.recoilDeg` to 0: its lean moves the root joint's `C0` on the effect clock, which the stop does not hold (read in the code).
- **Flashes.** Full-screen brightness changes stay at three per second or fewer: "no more than three general flashes and / or no more than three red flashes within any one-second period" (WCAG 2.3.1); Xbox Accessibility Guideline 118 counts a 10% luminance change as a flash and fails flashing over about 20% of the screen (both read 2026-11-12). The rule is at most 3 in any second (owner's decision, 2026-12-18); the test place allows 2 starts per second across flash and edge tint, caps a flash at 0.5 opacity and drops the rest, so a pulse that repeats (low health) keeps its period near 1 s.
- **Motion options.** Xbox Accessibility Guideline 117 asks for a way to turn off camera shake, bob and motion blur (read 2026-11-12); `GuiService.ReducedMotionEnabled` is the Roblox Reduce Motion setting (docs). With reduced motion: no shake, kicks, FOV changes, blur, pops, flights or confetti; sound, colour, numbers and vibration stay. Give each channel its own switch in settings too.
- **Readable in play.** An attack's visible area matches the area that does damage, an attack the player must dodge shows its area before it hits, the player's own effects and an enemy's are told apart by colour or brightness, and a basic attack never looks as big as an ultimate (judgment).
- **Vibration.** `HapticEffect` runs on Android and iOS phones that support haptics, PlayStation and Xbox gamepads and Quest Touch; `Type` is `UIClick`, `UINotification`, `GameplayCollision`, `GameplayExplosion` or `Custom` with `SetWaveformKeys` (`FloatCurveKey` time in ms, value 0 to 1); the docs sample parents it to Workspace and plays it on the client; `HapticService` is the older API (docs, read 2026-11-10). The calls ran without errors in Studio, where nothing can be felt: tune strength on a real phone (not done).
- **Screen layers.** Flash, edge tint, letterbox, coin rain and speed lines live in a `ScreenInsets = None` ScreenGui (`roblox-ui-layout` section 3). Mark effect elements `KitTransient` so the device sweep leaves them out of the HUD budgets. Their text and tap targets still meet the phone floors at full size, and a `UIScale` on or under the marked root is the way to animate them (`roblox-ui-layout` section 4).
- **Edge washes on wide screens.** A Radial `UIGradient` is a circle as tall as its frame, not an ellipse of the frame's size: on a 2:1 phone a full-screen red edge wash built with one covered the thirds beside the middle instead of fading at the edges. Build danger and damage edges from side bands with linear gradients (top and bottom bands if wanted) and check them on a phone preset (field note, 2026-11-16).
- **Counters rise on every pickup.** Update a currency readout per pickup, not after the last pickup of a run. In one game the readout waited for the 0.85 s fly-in and each new pickup cancelled the pending roll-up, so the number froze through a run of pickups (up to 7.25 s with an auto-collect pass). A short count-up per change (0.15 s) let it climb coin by coin (field note, 2026-11-15).
- **Streak sparks** are particles stretched along their velocity: a soft dot texture reads as a speed line. With `Orientation = VelocityParallel` the stretch follows `Rotation`: at `Rotation` 0 a negative `Squash` stretches along the path and a positive one makes a bar across it; at `Rotation` 90 a positive `Squash` stretches along the path (measured top-down and side-on with a star and with the docs ember texture 17581858560, Studio 2026-11-18). The recipe scripts pair `Rotation` 90 with a positive `Squash`; keep the two together, and never leave a streak's `Rotation` random (`FxClock:emitter` defaults to 0-360). Under `FacingCamera` and `FacingCameraWorldUp` a positive `Squash` stretches up the screen or up the world, which suits sparks that rise. A ring that lies on the ground is one particle with `Orientation = VelocityPerpendicular`, emitted upward at almost no speed (tested in Studio, 2026-11-12).
- **Textures.** The test place ran on built-in textures so it needed no uploads. That is a prototype state: the house rule above holds, so a release uses the game's own star, soft glow, smoke, ring and soft-edged band textures. Public ids that rendered without uploads, with their blend settings: section 3d.
- **Cost.** Creating a few instances per event and cleaning them up suits the local player's own effects. Pool and cap effects of other players and crowds (section 3).

Checking effects from an agent:

- `screen_capture` came back 1-2 s after the call, so a 0.3 s effect is gone. Read state per frame instead (camera angle against `Camera.Focus`, `FieldOfView`, instance counts) with a render-step probe, run the effect with a long duration for the capture, or capture a beat that holds (a reveal's show beat) (field note, 2026-11-12).
- Keep an "all effects off" switch in dev builds and play the same 30 s with it off and on. A channel nobody misses is noise (judgment).
- A tween on a `NumberValue` that was never parented left the value at its start; drive such values from `RenderStepped` with `TweenService:GetValue` (field note, 2026-11-12; cause not isolated).

## 3c. Skill and attack effects (slash, flurry, burst)

Moved to [references/3c-skill-effects.md](references/3c-skill-effects.md): the method for a skill or attack effect that reads at game speed (one clock, a beat table first, slow-motion checks, build order) and the rules the accepted demo met (one hue family, a value ladder with a dark step, a short white core, nothing covers the character). Read it after 3k when planning any skill or attack effect.

## 3d. Building an effect from layers (fire slash, hit impact, level-up aura)

Moved to [references/3d-layers.md](references/3d-layers.md) (paths in it start at this skill's folder): layer anatomy and texture slots, recipe cards for a fire slash, a hit impact and a level-up aura (`scripts/fire_slash.luau`, `scripts/hit_impact.luau`, `scripts/level_up_aura.luau`), rings as broken arcs, what looked wrong and the fix, and how to verify on capture strips. Read it after 3k for a fire slash, or to build a hit or a level-up aura by hand (their ready recipes are in 3i).

## 3e. Skill cutscene from elements (camera, impact frames, energy, debris, lettering)

Moved to [references/3e-skill-cutscene.md](references/3e-skill-cutscene.md) (paths in it start at this skill's folder): a reveal cutscene (a rare roll, an unlock) and a strike cutscene built from elements: camera, impact frames, energy, debris and lettering, with their modules (`scripts/skill_cutscene.luau`, `scripts/cine_camera.luau`, `scripts/impact_frames.luau`, `scripts/flash_safety.luau` and more) and safety rules. Read it after 3k for any skill with camera work or a reveal.

## 3f. An effect built from a reference clip (formation seal, sky pillar)

Moved to [references/3f-from-a-clip.md](references/3f-from-a-clip.md) (paths in it start at this skill's folder): an effect timed from a reference clip: reading the clip, then a formation seal and a light pillar as worked builds (`scripts/formation_seal.luau`, `scripts/void_pillar.luau`). Read it after 3k when the user brings a reference clip.

## 3g. Fire and impact from small short-lived pieces (ground blast)

Moved to [references/3g-ground-blast.md](references/3g-ground-blast.md) (paths in it start at this skill's folder): an area explosion on the floor built from small short-lived pieces (`scripts/ground_blast.luau`): six rules, colour bands from one sprite, layers, own textures and a swirl mesh. Read it after 3k for fire, an explosion or smoke at large size.

## 3h. A floor that breaks and smoke that erodes (ground slam)

Moved to [references/3h-ground-slam.md](references/3h-ground-slam.md) (paths in it start at this skill's folder): a floor that breaks without a hole and smoke that erodes (`scripts/ground_slam.luau`). Read it after 3k for a ground slam, cracks or eroding smoke.

## 3i. An effect as a recipe (data, not code)

Moved to [references/3i-recipes.md](references/3i-recipes.md) (paths in it start at this skill's folder): effects as data played by one module (`scripts/fx_recipe.luau`): nine layer kinds, anchors, the shipped recipes (a hit per element, pickup, level-up, aura, ground hit, heal, spawn, puff, small explosion), skill-size recipes, templates, palette, writing a new recipe, own textures and moving things. Read it after 3k for the short effects a game needs in dozens and for anything that flies.

## 3j. A blade trail as a fan of bands (fast sword cuts)

Moved to [references/3j-blade-trail.md](references/3j-blade-trail.md) (paths in it start at this skill's folder): a fast sword cut drawn as a fan of bands (`scripts/blade_fan.luau`): anatomy, times and the sweep, beams that curve without waves, the feel around it and cost. Read it after 3k for fast sword cuts.

## 3k. Read first: what every effect is judged by

Moved to [references/3k-read-first.md](references/3k-read-first.md) (paths in it start at this skill's folder): the rules every effect is judged by: which characters to use (never build one), the bar checked on frozen frames and at real speed, which section to start from for each kind of effect, build order, sizes for the camera, budgets per effect and the defects we keep seeing with their fixes. Read it before building or judging any effect.

## 3l. An aura on a held item (sword, staff, tool)

Moved to [references/3l-held-item-aura.md](references/3l-held-item-aura.md): an always-on aura on a held sword, staff or tool: reading the target, structure, where pieces are born, what rides the item, pieces that worked and were rejected, ingredients by what the target shows, sharp points, time and cost. Read it after 3k for an aura on a held item, or to pick pieces for smoke, vapor, grainy points, glints or a little electricity.

## 3m. Contacts of a strike skill: painted pieces, beams and grain (flurry, heavy hit)

Moved to [references/3m-strike-contacts.md](references/3m-strike-contacts.md): the contacts of a strike skill (a punch or cut flurry, a heavy hit): painted pieces, beams and shapes, one heavy contact, size over the run, depth, white, engine facts, recording and checking. Read it after 3k for the hits of a flurry or a heavy strike.

## 3n. Glowing matter: fire knots, flares and light on the floor (ground slash)

Moved to [references/3n-glowing-matter.md](references/3n-glowing-matter.md): a skill of your own from layers and glowing matter: fire knots, flares, the light of a burst, a dark floor under the glow, matter that is not fire and a third element, lightning. Read it after 3k for any skill a character casts, in any element.

## 3o. Particle texture effects (Studio beta): a burning edge and a window onto another space (rift, nebula, sword cut)

Moved to [references/3o-particle-textures.md](references/3o-particle-textures.md): particle texture effects (Studio beta): a burning edge, a rift that rises and keeps changing, a still picture inside a particle; the limits to tell the user first, engine facts, pictures to paint, recipes, pitfalls and a check list. Read it after 3k for a tear or cut in space or an edge that burns away.

## 4. Lighting and atmosphere (docs)

Moved to [references/4-lighting.md](references/4-lighting.md): Lighting and Atmosphere by mood: LightingStyle, ambient and brightness, haze, bloom and colour correction, night glow without lights, small parts at night, dark palettes, matching a mood by numbers and dimming the world for a skill. Read it before changing Lighting, Atmosphere or post effects.

## 5. Budgets and checklist

| Check | Pass |
|---|---|
| Every frequent action has 2-channel feedback | yes |
| Every effect longer than a tick has a fun card (`roblox-fun-effects` section 1) | yes |
| Error cue differs from success cue | yes |
| Sound set under about 20 unique sounds for the first release (judgment) | yes |
| Emitter `Rate` low, bursts short, mobile cap known | yes |
| Action animations at `Action` priority or higher; tracks cached, not reloaded per use; NPC animations play from the server | yes |
| Screen shake has an off switch, combines by max, and only the object the camera follows (normally the player character) or the player's own actions move the camera | yes |
| Hit stop freezes animations, not the hit effect; attacks start with `fadeTime` 0-0.03 s and the victim's reaction starts just before the stop (section 3b, `roblox-character-motion` section 2c) | yes |
| Full-screen flashes and edge pulses stay at most 3 in any second (WCAG 2.3.1); Reduce Motion and the game's own switches are honoured (section 3b); a cutscene counts its flashes in code, at most 3 in any second (section 3e) | yes |
| Effects are built from small short-lived pieces: no sprite shows a whole flame or explosion, pieces live about 0.05-0.3 s, a real-time capture shows no piece alone, and no large shape is one flat colour (section 3g) | yes |
| Every effect passes the bar of section 3k from the player's camera at its real distance, and is counted against the 3k budget | yes |
| Anything that moves carries its effect (`follow` or `travel`, 3i): its trail has no gaps at full speed and nothing stays where it started | yes |
| The same 30 s played with all effects off, then on: every channel is missed when off | yes |
| Test on a low-end phone profile: FPS stable during the busiest effect moment | yes |
| Mute and volume settings exist; music loops without gaps | yes |
| Mood readable in the first screenshot (matches the style lane) | yes |
| The user played the busiest feel moment and the mix for 5+ minutes; notes in `docs/playtests.md` (`roblox-game-pipeline` section 7a) | yes |

## 6. Jump feel (coyote time, faster fall, short hop)

The default Humanoid jump, measured in Studio Play (2026-11-25; R15; client at about 15 fps; height and speed sampled on `PreSimulation` at about 60 Hz; touch and gamepad not tested):

- **Defaults:** `workspace.Gravity` 196.2, `JumpHeight` 7.2 (with `UseJumpPower` true, `JumpPower` 50), `WalkSpeed` 16. The jump rose 7.27 studs in 0.283 s, fell for 0.284 s and landed at -51.6 studs/s, 0.567 s after takeoff: as long down as up, which reads floaty. A fall faster than the rise gives a jump weight (Sakurai's jump episode, relayed).
- **No coyote time:** after walking off an edge, `Humanoid.Jump` set to true, or Space held, 0 to 0.3 s later did not jump. `Humanoid:ChangeState(Enum.HumanoidStateType.Jumping)` during `Freefall` did (tested 0.05 and 0.12 s after leaving).
- **No short hop:** a tap and a hold give the same jump.
- **Input:** `UserInputService.JumpRequest` fires every frame while Space is held on PC, so it cannot see a release. The default PlayerModule's ControlModule writes `Humanoid.Jump` every render step at `Enum.RenderPriority.Input` from the keyboard, the gamepad and the touch jump button (read in its source), so a step bound at `Input + 1` reads this frame's input.

`scripts/jump_feel.luau` (client; `attach(character)` once from a LocalScript in StarterCharacterScripts) adds three settings on top of the default jump:

| Setting | Ours | What it did in the test |
|---|---|---|
| `coyoteSeconds` | 0.1 | a jump press this long after walking off still jumps, through `ChangeState`. With real Space presses it jumped inside the window and not past it (window widened for the test, because MCP key input arrives with an uneven delay); a second press in the air never jumps |
| `fallGravity` | 1.6 | a client `VectorForce` of mass x gravity x 0.6 while falling: fall 0.284 -> 0.232 s, landing -51.6 -> -64.1 studs/s, apex unchanged |
| `releaseCut` | 0.5 | keeps half the upward speed when the jump input ends early: an 80 ms tap rose 4.14 studs, a 400 ms hold the full 7.27, a cut by script at 0.1 s 4.62; a scripted launch with no input is never cut |

- The three values are our starting values (judgment), not tuned in the hands: tune them in Play with the user (`roblox-game-pipeline` section 7a).
- **With the Character Controller Library on** (`roblox-engine-2026` section 2) jumping is an ability with its own `JumpHeight`, not a Humanoid state (docs, read 2026-12-22). This section was measured on the default Humanoid, and `jump_feel.luau` uses `Humanoid.Jump`, `GetState` and `ChangeState`: not tested by us with the library, so test it there first.
- **Gaps change.** With `fallGravity` 1.6 a full jump lasts 0.517 s instead of 0.567, so at `WalkSpeed` 16 it carries 8.3 studs instead of 9.1. Re-check every gap and obby stage built for the default jump; stage kits made for the default jump assume it (judgment).
- Pick the jump for the game: hold for height in a platformer, a floaty jump when the player aims the height, a fixed arc with no air control when committing to a jump is the game (relayed).
- Short moves that step forward (an attack lunge, a dodge) stop at a ledge unless going over is the point; only a strong push toward the edge, or a dash, carries off it (relayed).
