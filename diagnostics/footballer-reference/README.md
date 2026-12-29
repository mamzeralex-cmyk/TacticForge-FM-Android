# Reference footballer — measurements, checks, integration

One anatomical footballer for the selected player (HOME #9), generated with
**Ara 3D Gen** ("The Footballer" preset) from **MakeHuman CC0** data.
Full provenance: `Unity3D/Assets/Art/FootballerReference/Source/README.md`
and `generation-recipe.json`. The other 21 players are unchanged.

## Measured model data (exported asset)

| Detail   | Triangles | FBX size | GLB size |
|----------|-----------|----------|----------|
| low      | 26,330    | ~9.2 MB  | ~6.6 MB  |
| medium   | 42,398    | ~9.9 MB  | ~7.4 MB  |
| high     | 132,002   | ~14.0 MB | ~12.8 MB |

Medium is committed and used in game: height 1.841 m (real scale; runtime
normalizes everyone to the common 2.16 m calibration height), 69 joints
(full spine/neck/head chain, jaw, eyes, shoulder/arm/forearm/hand with all
finger joints, thigh/shin/foot/toe), 20 materials (skin, mouth, skin
details, eyes, eyebrows, eyelashes, teeth, tongue, shoes, shorts fabric /
waistband / stitching / drawstring, football shirt, collar+cuffs, jersey
number outline + number, sports socks + bands, hair).

Optimization path (before/after): medium 42.4k tris is the quality-first
choice for the single selected player; low (26.3k tris, same rig/materials/
clips) is the documented fallback if Android frame time needs it. No
quality was traded away for the benchmark numbers above.

## Embedded clips (21, root-motion off, in place)

Idle, Walk, Run, Turn left/right 90°, Turn left/right 180°, Jump start,
Jump (in air), Jump land, Shoot (football), Pass (straight), Side pass
left (inside foot), Receive ball (inside foot), Header, Jumping header,
Chest control, Slide tackle, Standing tackle, Bounce ball, Siu celebration.

Movement coverage vs the required 13: idle ✓, walk ✓, run ✓, sprint/tested
via Run retime + KayKit Running_B in game, sharp acceleration and braking
via Animator blending (walk↔run↔sprint), turn 90° ✓, turn 180° ✓, stop with
ball (receive/chest clips + decel to idle), dribble (run cycle with ball in
game logic), pass ✓, shot ✓, jump + landing ✓.

## Checks performed (local, on the exported GLB)

Software renders (`local-renders/`, Python linear-blend skinning of the
exported clips — deformation evidence; colours/alpha handled imperfectly
by the quick renderer, Unity stills below are authoritative):

- Bind pose front/side/back: correct anatomy and proportions, shirt with
  number 9 (front) / large 9 (back), mid-thigh white shorts, green socks,
  lace-up shoes, short hair, ears, fingers.
- Face close-up: eye geometry + iris, brows, lashes, nose, mouth, ears.
- Feet close-up: sock tube + top band over shin/ankle, shoe geometry.
- Run cycle (0.25 / 0.55): hip/knee/ankle flexion, arm swing, no stretching.
- Shoot, Pass, Receive, Header, Slide tackle, Jump land: joint bends and
  mesh stay coherent; no limb extension, inversion or tearing observed.

## Unity demo scene and stills (CI)

`FootballerReferenceDemoBuilder` builds `Assets/Scenes/FootballerReferenceDemo.unity`
and renders 18 studio stills (neutral front/side/back, face front/side,
boots front/side, walk, run contact/flight/front, turn 90°, jump landing,
header, shoot, pass, receive, slide tackle) into `unity-stills/` via the
`demo` workflow job. Screenshots are presented from that job's output.

## Integration

- `FootballerPrototypeAssetImporter.PrepareReferenceFootballer()` imports
  the FBX as Humanoid (CreateFromThisModel), validates the avatar and rig,
  binds the existing KayKit locomotion controller (Running_A/B) and saves
  `Resources/TF3D/FootballerReference.prefab` (≤60k-triangle guard).
- `UnityPrototypeBuilder.BuildAndroid()` prepares it instead of the old
  Rocketbox comparison model; runtime loads `TF3D/FootballerReference`
  for `comparisonModel` (HOME #9 only) at the common calibration height.
- All selected-player systems from earlier stages are kept: orange marker
  ring, kit-tint/sock/boot overlay skip, full-detail gait path, RUN FIX,
  leg-IK foot planting, body lean, and the biomechanics tuning
  (cadence stride, stance ramp, pelvis yaw/roll, foot roll, shoulder
  counter-rotation, gait-driven arms).
- The 21 stock footballers, their KinemIQ controller and all match logic
  are untouched.

## Update: playable footballer (supersedes the KayKit binding above)

The reference player now uses the **FootballerReferencePlayable** controller
(directional locomotion: idle/walk/run/walk-back/strafe + football action
states) built from the model's own 29 clips, and `PlayableFootballerController`
adds a velocity motor, physical dribble/receive/pass/shoot ball control and
decision-engine execution. The full-match agent feeds MoveX/MoveZ for the
same directional blend. See `playable-footballer.md` and
`animation-library-analysis.md`; the 10-scenario Unity test scene is built by
`PlayableFootballerTestBuilder` and run by the `playable-test` CI job.
The FBX was re-exported with walk-back/strafe/turn-45/jump-running/
side-pass-forward/right added (still 42,398 triangles, 20 materials, 69 joints).
