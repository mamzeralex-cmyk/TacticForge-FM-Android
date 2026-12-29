# TacticForge FM 3D: Android Performance Agent Brief

## Mission
Make the Unity 3D match run smoothly on real Android hardware. This is a performance task, not a visual downgrade task. Preserve the current footballer model quality, anatomical proportions, kit, boots, player scale, pitch markings, ball physics and broadcast camera.

## Branch and scope
- Repository: mamzeralex-cmyk/TacticForge-FM-Android
- Work only on branch: unity3d-prototype
- Unity project: Unity3D/
- Main runtime: Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs
- Footballer runtime: PrototypeFootballerAgent in the runtime scripts
- Grass shader: Unity3D/Assets/Resources/TF3D_Grass.shader
- APK workflow: .github/workflows/build-unity3d-apk.yml

## First task: profile before changing
1. Reproduce the current Android APK on a physical phone, landscape orientation.
2. Capture Unity Profiler data for at least 60 seconds: CPU Usage (Main Thread, Render Thread), GPU frame time if supported, Physics, Animation, Rendering, GC Alloc, memory, draw calls, batches, SetPass calls, skinned mesh count and active rigidbodies/colliders.
3. Record median, p95 and worst frame time, not just average FPS. Target a stable 30 FPS (33.3 ms frame budget) on the reference Android device.
4. Identify the top three measured bottlenecks and attach profiler screenshots/recordings or exported profiler data to the PR. Do not guess.

## Required optimization priorities
- CPU: inspect per-frame work in PrototypeMatchController.Update/FixedUpdate/LateUpdate and all 22 PrototypeFootballerAgent instances. Remove repeated searches, allocations, LINQ, string formatting, GetComponent calls and redundant calculations from hot paths. Cache references and reuse buffers. Do not reduce tactical decision frequency without measuring gameplay effects.
- Physics: profile active colliders, contacts, solver cost and fixed timestep. Keep accurate ball/goal/net physics. Reduce unnecessary player-player collisions or expensive continuous collision checks only where tests show no gameplay regression. Do not simply lower all physics quality.
- Animation/skinning: preserve the full Humanoid model and Bone4 quality (Bone2 truncation tore the mesh at shoulders/hips and is not an acceptable shortcut). Profile Animator cost and off-screen behavior. Keep ball-contact IK correct. Never disable knee/ankle deformation or shrink player models as a performance shortcut.
- Rendering: profile draw calls, SetPass, overdraw, skinned meshes and GPU time. Keep the broadcast camera and player readability. Use shared materials/meshes, batching/instancing where compatible, and mobile-appropriate shader math. Do not remove the stadium or flatten the player models.
- Shadows: retain a small nearest-player shadow budget if it is proven beneficial; measure the cost and avoid per-frame full-team sorting.
- GC: aim for zero managed allocations in steady-state gameplay hot paths.
- Quality tiers: if needed, add explicit device-quality tiers that preserve model geometry and animation while adjusting expensive optional effects, not core football presentation.

## Known issues from build #235
- Unity Android APK build #235 succeeded and uploaded artifact TacticForge-3D-Prototype-APK.
- Its log reports GLES3 shader compile errors in TacticForge/Grass at Assets/Resources/TF3D_Grass.shader around lines 51-55: unexpected token 'point' and cascading frac errors.
- A follow-up change renamed/simplified the grass shader to remove per-pixel hash/value-noise/sine work. Validate this with an actual GLES3 Android build and on-device visual test; do not assume success from Editor compilation.
- The previous imported animation pack emitted Humanoid Avatar hierarchy mismatch warnings. The runtime now has a procedural locomotion fallback; do not claim the external clips are active unless verified in the built player.

## Acceptance criteria
- Stable 30 FPS target on the reference phone with 22 active players, stadium, ball and broadcast camera.
- Report p50/p95/worst frame time and CPU/GPU/GC breakdown.
- No sustained GC allocations in steady-state match loop.
- No visual regression to footballer anatomy, kit, boot, player scale, pitch, ball or camera.
- Ball control, passing, shooting, goalkeeper and collision behavior remain functional.
- GLES3 grass shader compiles without errors and renders correctly on device.
- Include before/after profiler evidence and list every quality tradeoff.
- Run automated validators and exactly one Android APK build after the changes are ready. Never overlap GitHub Actions builds.

## Working rules
- Do not refactor unrelated systems.
- Make small, reviewable commits.
- Do not claim performance gains without device measurements.
- If hardware access is unavailable, state that clearly and provide profiling instrumentation plus a reproducible test plan instead of inventing FPS numbers.
