# Ara animation library analysis (288 clips)

Source: Ara 3D Gen clip library (`CLIPS`, counted programmatically: **288** clips, 125 looping, 57 with authored/recorded root travel). Every clip is built for the same 69-joint Mixamo-named rig that Unity imports as a Humanoid Avatar, so skeleton compatibility is uniform; what differs is football semantics, root behaviour and whether a ball interaction exists. Full per-clip table: `animation-library-analysis.csv` (288 rows).

## Dispositions

- **SELECTED**: 29
- **CANDIDATE_ROLE**: 16
- **CANDIDATE_ACTION**: 7
- **CANDIDATE_VARIANT**: 9
- **REJECTED_STYLE**: 12
- **REJECTED**: 215

Category counts in the library: Actions 12, Aerial 4, Climbing 5, Combat 18, Emotes 12, Everyday 9, Fitness 11, Idle & stance 4, Interaction 10, Locomotion 19, Poses 6, Reactions 9, Shooter 30, Sitting & lying 10, Sports 29, Swimming 6, Turns 9, Vehicles 85.

Rejected bulk: Vehicles (85, fourteen vehicle rigs), Shooter (30, weapon holds over locomotion), Combat/Gunshot (weapon/death reactions), Swimming/Climbing/Aerial, Sitting & lying, Everyday/Emotes/Fitness/Poses presentation content. These share the skeleton but would ship dead weight and wrong semantics in a football game.

## Selected for the playable footballer (29 clips, exported in the FBX)

| Clip | Duration | Loop | Recorded speed | Game use |
|---|---|---|---|---|
| Idle (`idle`) | 3.20 s | yes | - | Idle stance; locomotion blend centre |
| Walk (`walk`) | 1.07 s | yes | 1.39 m/s | Forward walk (recorded 1.39 m/s) |
| Run (`run`) | 0.73 s | yes | 4.98 m/s | Forward run (recorded 4.98 m/s); sprint = retimed x1.3-1.5 |
| Walk backwards (`walk_back`) | 1.07 s | yes | -1.39 m/s | Backward walk (recorded walk reversed, -1.39 m/s) |
| Strafe left (`strafe_left`) | 0.99 s | yes | 0.38 m/s lateral | Side step left |
| Strafe right (`strafe_right`) | 0.99 s | yes | 0.38 m/s lateral | Side step right |
| Jump start (`jump_start`) | 0.45 s | no | - | Jump take-off (chain into jump_air) |
| Jump (in air) (`jump_air`) | 0.80 s | yes | - | Airborne loop (ballistic Y owned by game) |
| Jump land (`jump_land`) | 0.60 s | no | - | Landing absorption (chain end) |
| Running jump (`jump_running`) | 0.90 s | no | 4.00 m/s | Running jump / header leap |
| Turn left 45° (`turn_left_45`) | 0.95 s | no | - | 45 deg turn in place |
| Turn left 90° (`turn_left_90`) | 0.95 s | no | - | 90 deg turn in place |
| Turn right 45° (`turn_right_45`) | 0.95 s | no | - | 45 deg turn in place |
| Turn right 90° (`turn_right_90`) | 0.95 s | no | - | 90 deg turn in place |
| Turn left 180° (`turn_left_180`) | 1.80 s | no | - | 180 deg turn in place |
| Turn right 180° (`turn_right_180`) | 1.80 s | no | - | 180 deg turn in place |
| Shoot (football) (`soccer_shoot`) | 0.95 s | no | - | Instep shot; ball contact at 0.30 s |
| Pass (straight) (`soccer_pass`) | 0.70 s | no | - | Straight inside-foot pass; contact 0.22 s |
| Side pass left (inside foot) (`soccer_side_pass_left`) | 0.75 s | no | - | Inside-foot pass to the left; contact 0.24 s |
| Side pass forward (inside foot) (`soccer_side_pass_forward`) | 0.75 s | no | - | Inside-foot pass forward; contact 0.24 s |
| Side pass right (inside foot) (`soccer_side_pass_right`) | 0.75 s | no | - | Inside-foot pass to the right; contact 0.24 s |
| Slide tackle (`slide_tackle`) | 1.25 s | no | 2.08 m/s | Sliding tackle (authored 2.6 m travel; game owns translation) |
| Receive ball (inside foot) (`soccer_receive`) | 0.70 s | no | - | Inside-foot receive/cushion; contact ~0.16-0.24 s |
| Chest control (`soccer_chest_control`) | 0.90 s | no | - | Chest trap for high balls |
| Header (`soccer_header`) | 0.80 s | no | - | Standing header; contact ~0.32 s |
| Jumping header (`soccer_jump_header`) | 1.10 s | no | - | Jumping header; contact ~0.5 s |
| Standing tackle (`standing_tackle`) | 0.85 s | no | - | Standing tackle / interception poke |
| Bounce ball (`ball_bounce`) | 0.70 s | yes | - | Ball juggling presentation (non-match) |
| Siu celebration (`siu_celebration`) | 2.40 s | no | - | Goal celebration signature |

## Root motion and transitions (how they are used in Unity)

- **Root motion is OFF for every clip** (`applyRootMotion=false`, exporter `rootMotion:false`). Translation comes only from the character motor; locomotion clips are retimed (`Animator.speed`) so their recorded stride speed matches the motor velocity — this is what prevents foot skating. Measured speeds: Walk 1.39 m/s, Run 4.98 m/s, Walk backwards -1.39 m/s. Sprint has no dedicated take: Run retimed x1.3-x1.5 (7.4 m/s ceiling).
- Locomotion is one FreeformCartesian2D blend: idle centre, Walk/WalkBack on +/-Z, Strafe L/R on +/-X, Run at +3.6 (speed-scaled local velocity). Diagonal input blends walk+strafe, giving crossover steps when carrying across the pitch.
- Football actions are one-shots triggered by ball events, exiting at 88% clip time back to locomotion. Ball launch happens at the authored contact time, never at trigger: shoot 0.30 s, straight pass 0.22 s, side passes 0.24 s.
- Jump is a chain JumpStart -> JumpAir -> JumpLand. Turns (45/90/180) fire when the commanded heading change is >=62 deg at walking speed; at running speed the motor arcs the lane and the body banks instead.
- Slide tackle authors 2.6 m of travel; played in place while the motor performs the slide translation, so the boot meets the ball without a root-motion pop.

## Missing football actions and how they are implemented instead

- **Dribble**: no dribble take exists in the library. Implemented as locomotion plus timed ball touches: touch spacing grows with speed, shrinks under pressure, feint touches roll the ball around the body when a marker commits.
- **Stop / deceleration**: motor braking curve (agility-limited), not a clip.
- **Sprint**: Run clip retimed (see above); `run_lean_left/right` are procedural-gait variants kept as candidates for banked sprint cuts.
- **Outside-foot pass**: no dedicated take. The straight-pass clip is reused with the launch offset to the outside of the boot; the match agent additionally has a true procedural outside-foot strike.
- **One-touch pass**: pass clip at reduced wind-up via the same contact-time launch; the scenario suite verifies a one-two return.

## Candidates held for role modules (not exported yet)

- `keeper_ready` (Goalkeeper ready): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `keeper_catch` (Goalkeeper catch): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `keeper_dive_left` (Goalkeeper dive left): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `keeper_dive_right` (Goalkeeper dive right): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `keeper_low_dive_left` (Goalkeeper low dive left): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `keeper_low_dive_right` (Goalkeeper low dive right): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `keeper_punch` (Goalkeeper punch): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `wall_stance` (Defensive wall (stance)): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `wall_jump` (Defensive wall (jump)): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `ball_pick_up` (Pick up ball): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `throw_side_right` (Side throw (right hand)): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `throw_side_left` (Side throw (left hand)): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `throw_two_hands` (Two-hand throw forward): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `throw_in` (Throw-in (overhead)): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `throw_low_right` (Low throw (right hand)): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built
- `throw_low_left` (Low throw (left hand)): Role-specific (GK / wall / throw-in): same rig, verified contact/release times in Ara docs; export when that role module is built

Action candidates held back: `jump`, `fall`, `hit`, `roll_forward`, `dodge_left`, `dodge_right`, `stumble_recover` (contact reactions / feint dodges — same rig, event-driven).

Stylised walk variants (slouch/model/proud/cool/hip-sway/sultry/strut/relaxed/brisk/swagger/cross-step/hip-wiggle) are rejected for match locomotion: recorded speeds 0.3-0.9 m/s and presentation posture. `walk_cross_step` may suit a future skill-move.

