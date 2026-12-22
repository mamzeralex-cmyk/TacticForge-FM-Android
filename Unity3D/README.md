# TacticForge FM — 3D Match Prototype

This is a separate Unity project in the `unity3d-prototype` branch. It does not replace, import into, or modify the Android WebView/2D game on `main`.

## Toolchain

- Unity **6000.7.1f1** (Unity 6.7 LTS patch).
- Android target: ARM64, landscape.
- Android graphics API: explicitly locked to OpenGL ES 3 for the current Mali-G76 compatibility investigation; Vulkan is not enabled for this prototype build.
- Rendering pass: the match uses a dedicated unlit shader packaged under `Assets/Resources`, a locked landscape side-line broadcast camera, striped pitch, high-contrast kits, a clear near sideline and procedural stadium geometry.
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
- targets a **40-pixel projected player height** (up from 37 pixels) and permits a visual-only scale cap of 10.0. The previous 5.5 cap could leave distant players below the target; this raises only the visual child scale, not gameplay roots, pitch, player positions or camera framing. Gameplay transforms, player positions and camera framing are unchanged.

A successful Unity APK build only confirms that Unity packaged the project. Final confirmation still requires launching the APK on the target Huawei device and checking the live match view for all 22 players.
