# TacticForge FM — 3D Match Prototype

This is a separate Unity project in the `unity3d-prototype` branch. It does not replace, import into, or modify the Android WebView/2D game on `main`.

## Toolchain

- Unity **6000.7.1f1** (Unity 6.7 LTS patch).
- Android target: ARM64, landscape.
- Android graphics API: explicitly locked to OpenGL ES 3 for the current Mali-G76 compatibility investigation; Vulkan is not enabled for this prototype build.
- Rendering pass: the match uses a dedicated unlit shader packaged under `Assets/Resources`, a locked landscape long-lens sideline broadcast camera, striped pitch, high-contrast kits, a clear near sideline and procedural stadium geometry.
- Runtime diagnostics log the actual graphics API, GPU name and driver string with the `[TF3D]` prefix.
- First milestone: elevated television-broadcast camera, full-size pitch, markings, goals, simplified stands, two 11-player teams, and a moving ball with passing sequences.

## Open in Unity

Open the `Unity3D` folder from Unity Hub. Install the Android Build Support module, including Android SDK & NDK Tools and OpenJDK.

Use the menu **TacticForge > 3D Prototype > Generate Match Scene** to create the initial scene.

## Standalone Android APK

A separate GameCI build workflow is enabled at `.github/workflows/build-unity3d-apk.yml`. It creates a standalone Unity APK from the `unity3d-prototype` branch; keep builds sequential so only one Unity APK build runs at a time.

Before the first cloud build, a Unity Personal license must be activated and added to the repository's GitHub Actions secrets. GameCI's documented flow uses `UNITY_LICENSE`, `UNITY_EMAIL`, and `UNITY_PASSWORD`. Add these only in GitHub **Settings → Secrets and variables → Actions**; do not put license data or account credentials into source files, commits, or chat.

The workflow uses these secrets on the `unity3d-prototype` branch and runs separately from the 2D APK workflow. The artifact name is `TacticForge-3D-Prototype-APK`.

## Prototype scope

This is a first technical/visual milestone, not a finished football game:
1. Android landscape lock at PlayerSettings and generated manifest level, with a tighter side-line broadcast frame and an unobstructed near sideline.
2. Correct pitch proportions, markings, and goals.
3. Two visually distinct teams with 11 players each.
4. Player movement with basic leg-cycle animation, seven varied non-repeating attack patterns, forward-carrying passes, and a soft-follow broadcast camera.
5. Shot attempts, goalkeeper reactions, saves, misses, live score, and centre restarts after goals.
6. Lightweight procedural geometry with shadows disabled for predictable mobile rendering; static batching is intentionally not used for runtime-created objects.

This remains a prototype: player motion is procedural rather than skeletal animation; there are no referees, substitutions, full match rules, crowd animation, or advanced tactical AI yet. The standalone Unity APK is not yet integrated into the 2D manager app.

No assets from third-party football games are included. Player and stadium geometry is generated from Unity primitives.


## FIFA 13-inspired movement foundation

The current procedural footballer controller now uses:
- acceleration and braking distance rather than constant-speed snapping to a target;
- a capped turn rate that decreases as running speed increases, preserving momentum through direction changes;
- an independent facing direction, allowing a player to move laterally while keeping their body oriented toward the ball or attacking direction;
- speed- and direction-driven leg and arm cycles, including lateral steps and subtle run bounce;
- ball-carrier facing toward the attacking direction, while the ball position remains anchored in front of the body.

This is a gameplay/movement foundation, not a FIFA animation or motion-capture reproduction. The current players are still procedural primitive models. A later visual-quality phase requires Humanoid rigged player models and authored/licensed football animation clips for starts, stops, turns, sprinting, receiving, tackling, shielding and shooting. Unity Animation Rigging can then layer foot/limb IK over the base animation.

The current controller still uses the existing pass/shot prototype logic. Full FIFA-style first-touch variation, push/pull physical duels and a fully integrated tactical decision engine are not yet implemented.

## 22-player rendering validation

The controller creates and checks 11 players per team, but object-count validation alone does not prove that all players produce visible pixels on a phone. The current Android compatibility pass therefore:
- forces OpenGL ES 3 instead of allowing an automatic Vulkan selection;
- loads `TacticForge/UnlitColor` from `Resources` so the shader asset is included in the player build;
- logs the runtime API/GPU/driver and existing on-screen/frustum diagnostics;
- calibrates one shared visual scale once from the player nearest the pitch centre, targeting **6.0% of screen height**; the same scale is applied to all 22 footballers and is not recalculated during movement. The minimum readable on-screen height is **5.0% of screen height**. This removes the per-player `UpdateScreenSpaceVisualScale` loop that was changing model size every 0.20 seconds.
- uses a lower diagonal sideline camera with a tight profile of **158m / 96m** and a wide profile of **180m / 110m**. The horizontal field of view transitions from **44° to 49°** as play moves away from or toward the attacking goal.
- keeps scale only on each visual child. The 22 gameplay roots, physical CapsuleColliders, Rigidbody masses, player positions, field dimensions, tactical AI and ball physics remain unchanged. During close attacks the far end of the pitch can be cropped deliberately; this does not remove or deactivate any of the 22 players.

A successful Unity APK build only confirms that Unity packaged the project. Final confirmation still requires launching the APK on the target Huawei device and checking the live match view for all 22 players.


## Out-of-play physics sampling

The ball uses Rigidbody interpolation for smooth rendering, but match-law boundary checks sample `Rigidbody.position` during `FixedUpdate`, never the interpolated Transform. Scripted kinematic touches, kick animations and restart placements go through one setter that synchronizes the Rigidbody, visible Transform and previous crossing-segment origin. The detector treats the ball as out only after its full physical radius crosses the touchline or goal line and calculates the earliest crossed boundary from the sampled physical segment.


## Smooth ball-follow broadcast camera

The TV camera uses a lower diagonal sideline angle and follows the authoritative ball Rigidbody with a short velocity lead. Its focus is weighted toward the current attacking goal, so the ball and the goal being attacked stay in the frame. The camera smoothly widens in midfield and tightens as play enters the final third; horizontal FOV transitions from 49° to 44°. When play is far from goal, the wide view keeps the complete pitch and both goals visible. In a close attack, the opposite end may leave the frame intentionally, while the active goal and net remain visible. Camera direction changes are smoothed when the attacking side changes. Only the camera and visual player children are affected: field dimensions, all 22 player objects, movement roots, collision bodies and ball physics remain unchanged. CI projection checks cover both attacking directions, the ball, active goal/net corners and the wide full-pitch view.


## Mobile visual realism pass

- Replaced the flat unlit material used by players, stands and pitch equipment with a compact Built-in Render Pipeline Standard surface shader. The project remains on its current Built-in pipeline; this avoids an in-place URP migration while existing runtime geometry and shaders are still procedural.
- Added a dedicated procedural turf shader with alternating 8.75m mowing bands, low-amplitude world-space grain and real diffuse lighting. The 105 x 68 metre pitch mesh, collider and field markings are unchanged.
- Added a restrained ambient sky/equator/ground gradient and one directional hard-shadow light. Four main renderers per footballer (torso, head and both lower legs) cast shadows; other player parts and static stand meshes do not. This bounds the additional mobile shadow cost.
- The match ball visual can cast a shadow, while its 0.22m physics collider and ball dynamics remain unchanged. The distant crowd keeps its dedicated low-cost unlit shader.
- This is a material, lighting and surface-detail pass, not yet a full asset replacement. The repository currently has no imported FBX/GLB player models or authored turf texture maps; the existing anatomical procedural players, 910 crowd impostors, formations, match AI, player scales and camera remain in place. A later model/animation pass will require licensed skinned footballer assets.
- Android continues to use the Unity 6000.7-supported Gradle 9.3.1 / Android Gradle Plugin 9.1.1 toolchain. Do not pin older plugin versions to work around transient Maven resolution errors.


## Offscreen footballer animation budget

The generated Humanoid prefab and runtime footballers use Animator `CullCompletely` together with `SkinnedMeshRenderer.updateWhenOffscreen = false`. Unity stops evaluating Mecanim when a footballer has no visible renderer. Player translation, tactics, ball interactions and match physics remain driven by the runtime match simulation; root motion remains disabled. Visible players continue to use the normal Humanoid locomotion blend and post-Animator two-bone contact IK.

## Mobile physics and idle simulation budget

The mobile match keeps the validated 0.02-second fixed physics step (50 Hz), within the ball/player calibration limit of 0.015–0.025 seconds, and caps the maximum allowed catch-up timestep at 0.10 seconds. Render pacing remains targeted at 30 FPS independently of physics frequency. The controller stores and restores the project's original global timing settings when the match scene closes. Player Rigidbody interpolation remains enabled; the match ball retains its interpolated visual motion, `ContinuousDynamic` collision detection and 10/4 solver budget. The player capsules retain their 4/1 solver budget.

Both goal nets use spring/Verlet deformation only after an actual ball impact. Untouched panels remain asleep; impacted panels simulate until their movement settles, then stop uploading mesh vertices and recalculating bounds. This removes continuous idle net simulation from the match loop without changing player models, locomotion, ball control or ball physics.

These settings reduce avoidable work but do not guarantee 30 FPS on a specific device. Runtime performance must still be measured on the target phone under a full 22-player match and after sustained play.

## GLES3 mobile render scaling and runtime profiling

The Android builder intentionally keeps the Mali-compatible OpenGL ES 3 graphics API. Unity's Android dynamic-resolution path is Vulkan-only, so GLES3 devices use a manual 0.70-scale RenderTexture for the 3D match camera. The texture is upscaled with bilinear filtering through the existing IMGUI pass; the score, clock, touch speed controls, commentary and other HUD elements remain at native display resolution. If the device cannot create the render target, the camera safely falls back to native-resolution rendering. The target is recreated after display-size changes or Android render-context loss and released when the match scene is destroyed.

The [TF3D][PERF][15S] log now includes CPU/GPU frame time, draw calls, SetPass calls, GC allocation, player visual-scale update cost, camera-image presentation cost and the existing per-subsystem timings. Some GPU counters are not exposed by every Android graphics driver; those values are reported as n/a. A clean APK build does not prove a specific FPS on a phone: confirm the result from these runtime logs on the target device.
