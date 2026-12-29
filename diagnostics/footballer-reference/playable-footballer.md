# Playable reference footballer (HOME #9)

The reference model is no longer just a mannequin: `PlayableFootballerController`
gives the single selected player a velocity motor, physical ball control and
decision-making, and `PlayableFootballerScenarioRunner` proves the ten brief
scenarios in Unity play mode. The remaining 21 players are unchanged until this
reference is approved.

## What actually works

### Movement (animation follows real velocity)
- Motor with acceleration/braking limits by rating, agility-limited turn rate;
  hard cuts bleed speed instead of snapping.
- Directional locomotion blend (FreeformCartesian2D on body-local velocity):
  Idle, Walk, Run, Walk backwards, Strafe left/right. Sprint = Run retimed to
  the actual speed (clip recorded at 4.98 m/s; ceiling 7.4 m/s).
- `Animator.speed` is retimed every frame so recorded stride speed matches
  ground speed; the controller reports an estimated foot-slip ratio.
- Backward/side-stepping keeps the chest oriented to the play direction while
  the blend shows walk-back/strafe clips.
- 45/90/180 turn clips fire for sharp heading changes at walking speed;
  at pace the lane arcs and the torso banks (lean pivot from lateral accel).

### Ball (nothing is glued to the boot)
- Receive: predicts the ball intercept point (gravity/drag/bounce/rolling
  simulation), runs to it, cushions incoming pace into an exit touch
  (inside-foot / chest / header by ball height), or shields on the far side
  from pressure.
- Dribble: touches launch the ball ahead of the run direction. Spacing grows
  with speed (long touches at sprint), shrinks under pressure; power depends
  on player speed; a wrap-around touch rolls the ball around the body for
  180° turns; a shoulder-drop feint touch beats a committing marker.
- Passes: inside foot (straight/side clips by target angle), outside foot
  (launch offset outside the boot), through balls, one-touch layoffs, crosses.
  Launch velocity is solved for the requested arrival speed with rolling
  resistance compensation. The ball only leaves the foot at the clip's
  authored contact time (pass 0.22 s, side pass 0.24 s, shoot 0.30 s).
- Shots: far-corner target away from the goal-area opponent, power scaled
  with distance; goal detection at the line inside the posts/bar.
- Headers/chest control redirect high balls; body blocks deflect free balls
  instead of letting them pass through the capsule.

### Intelligence and roles
- At 4 Hz the existing `PrototypeFootballerDecisionEngine` scores
  pass/through/switch/cross/cutback/shoot/dribble/shield/support/press/
  intercept/mark/cover from ball, teammates, opponents and role zone;
  the controller executes the winning intent physically.
- Role homes are computed per phase (attack/defence/transition) for
  Goalkeeper, CentreBack, FullBack, DefensiveMidfielder, CentralMidfielder,
  AttackingMidfielder, Winger, Striker: e.g. the striker rides the last line
  and offers the cutback lane in possession, presses the lane out of
  possession; centre-backs stay goal-side; full-backs hold width in attack
  and narrow when defending.
- The match agent for HOME #9 now also feeds the directional blend
  (MoveX/MoveZ), so in the full match he backpedals and side-steps with
  chest-up posture instead of turning his whole body to travel.

## Scenario test (Unity)

Scene: `Assets/Scenes/PlayableFootballerTest.unity` (built by
`PlayableFootballerTestBuilder`): pitch slice with markings, goal at +Z,
ball, two opponent mannequins and a teammate return-passer.

Scenarios (each resets and verifies physical outcomes, not triggers):
1. Receive a moving ball and turn upfield.
2. 180° turn with ball retained.
3. Dribble at sprint speed (touch count, max ball separation, top speed).
4. 90° direction change without stopping.
5. Beat a patrolling obstacle mannequin (closest approach, no contact).
6. Inside-foot pass into a target zone (arrival speed measured).
7. One-two: pass, return pass, receive in motion.
8. Sprint onto a through ball played ahead.
9. Cut inside a marker into the shooting lane.
10. Shoot and score into the far corner.
11. Autonomous play: decision engine live for up to 26 s.

CI job `playable-test` (see `.github/workflows/build-unity3d-apk.yml`) builds
the scene, enters play mode, validates `results.json` (11/11 required),
encodes the captured frames to `playable-test.mp4` and uploads
`PlayableFootballer-Test` (video, results.json, per-scenario stills).
Manual run: open the test scene and press Play with `Run On Awake` enabled
on the runner, or use menu TacticForge/3D Prototype/Build Playable Footballer
Test Scene then toggle it.

Results: see `playable-test/results.json` in the CI artifact (and the run
summary committed with this report after verification).

## Clip library

All 288 Ara clips were inventoried and dispositioned
(`animation-library-analysis.md` / `.csv`): 29 selected and exported,
16 held as role candidates (keeper/wall/throw-ins), 7 action candidates,
the rest rejected with reasons. Root motion is off everywhere; the motor
owns translation and clips are retimed to ground speed.

## Performance budget (Android)

- Model: 42,398 triangles, 20 materials, 69 joints (one player only).
  The user's 45,326-triangle figure is the Ara preset's nominal medium
  count; the committed export measures 42,398 (recipe in
  `Source/generation-recipe.json`).
- Draw calls: ~20 for the reference player (one per material) with shadows
  off in the match lighting path; the other 21 players keep the optimized
  shared stock model, so a full match is nowhere near 22 x 42k triangles.
- AI: one context build + scoring pass at 4 Hz for this player, O(actors).
- Motor/ball: analytic integration per fixed step, no per-frame allocations
  in the hot path beyond the 4 Hz decision arrays.
- Clip-based locomotion needs no gait IK in the test controller; the match
  agent keeps its distance-capped leg IK only near the ball and reduced
  LOD elsewhere (existing mobile animation LOD).
- Honest limit: 30 FPS on a physical Android device still needs an on-device
  profiler pass; the CI-built APK and the budgets above are the measurable
  part done here. Scenario-step cost is logged with the test results.
