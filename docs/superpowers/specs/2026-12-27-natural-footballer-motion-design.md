# Natural Footballer Motion Design

## Intent
Make the 3D footballers move and interact with the ball more like human players while retaining the current Android performance target and the physics-driven match simulation.

## Goals
- Synchronize the Humanoid locomotion animation playback rate with the actual horizontal speed of each player's physics body and the currently blended clips' measured root-motion speed.
- Distribute locomotion and contact body motion across the pelvis, spine and upper chest instead of applying the whole procedural lean at one upper-torso pivot.
- Preserve the existing two-bone knee/ankle solver, support-foot planting, and measured boot-to-ball contact gates.
- Keep the Rigidbody as the only source of player translation; Animator root motion remains disabled.
- Preserve the current mobile animation LOD policy so distant off-ball players do not receive expensive full IK.

## Non-goals
- Do not replace the player mesh, rig, animation assets, tactical movement, camera, field, or ball physics model.
- Do not turn on full-detail IK for all 22 players.
- Do not attach the ball magnetically or move it unless a validated foot/body contact event occurs.
- Do not alter the current 30 FPS render-scale and performance-monitor work.

## Constraints
- Android target remains the Mali-G76-class device used for recent profiling.
- Maintain one APK build at a time; do not overlap GitHub Actions APK jobs.
- Keep changes isolated from main and from the last known-good `perf/unity3d-30fps-phase1` branch.
- Humanoid animation root motion stays disabled.

## Approaches
1. Replace the animation and player controller wholesale. Rejected because it risks the working physics, tactical system, and frame budget.
2. Keep the physics/IK controller and add measured playback-rate synchronization plus a distributed torso rig. Selected because it addresses the identified phase mismatch and stiff upper-body motion while preserving tested ball-contact gates and mobile LOD.
3. Increase global animation speed and exaggerate limb angles. Rejected because a constant multiplier cannot match walking, running, acceleration and different clips; exaggerated angles hide rather than fix contact timing.

## Design
- Read the active layer's blended Animator clips using a cached list. Compute a weight-averaged horizontal reference speed from each clip's `AnimationClip.averageSpeed`; derive a bounded, smoothed `Animator.speed` ratio from actual Rigidbody horizontal speed. At idle or when clips expose no usable root-speed metadata, use a neutral playback rate rather than inventing a speed.
- Apply the same rate synchronizer to the normal-detail and reduced-mobile animation paths. Do not apply a locomotion-rate correction while a dedicated kick, dribble, first-touch, challenge, aerial, fall or goalkeeper action owns the rig.
- Add wrappers at the Humanoid Hips and, when separate from the existing chest control bone, Spine. Retain the current chest wrapper. Split procedural torso rotation over pelvis, spine and chest; route the existing body bounce/side-shift displacement to the pelvis wrapper.
- Keep the existing per-foot IK and the current measured ball-contact tolerances and impulse timing. Extend regression checks to protect these contracts and the new playback/torso behavior.

## Validation
- Run the locomotion/animation regression scripts, the mobile render/performance validation workflow and Unity Android build.
- Confirm build logs report a valid Humanoid model, locomotion controller, mesh budget and successful APK upload.
- Device-side footage is still required to confirm the visible gait and actual 30 FPS after installation; CI alone cannot prove visual quality.
