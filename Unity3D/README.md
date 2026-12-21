# TacticForge FM — 3D Match Prototype

This is a separate Unity project in the `unity3d-prototype` branch. It does not replace, import into, or modify the Android WebView/2D game on `main`.

## Toolchain

- Unity **6000.7.1f1** (Unity 6.7 LTS patch).
- Android target: ARM64, landscape.
- First rendering pass: lightweight 3D materials and procedural geometry.
- First milestone: elevated television-broadcast camera, full-size pitch, markings, goals, simplified stands, two 11-player teams, and a moving ball with passing sequences.

## Open in Unity

Open the `Unity3D` folder from Unity Hub. Install the Android Build Support module, including Android SDK & NDK Tools and OpenJDK.

Use the menu **TacticForge > 3D Prototype > Generate Match Scene** to create the initial scene.

## Standalone Android APK

A separate GameCI build workflow is staged at `.github/workflows/build-unity3d-apk.yml`. It is intentionally not triggered yet.

Before the first cloud build, a Unity Personal license must be activated and added to the repository's GitHub Actions secrets. GameCI's documented flow uses `UNITY_LICENSE`, `UNITY_EMAIL`, and `UNITY_PASSWORD`. Add these only in GitHub **Settings → Secrets and variables → Actions**; do not put license data or account credentials into source files, commits, or chat.

After the secrets are configured, the Unity workflow can be enabled for the `unity3d-prototype` branch and run separately from the 2D APK workflow. The expected artifact name is `TacticForge-3D-Prototype-APK`.

## Prototype scope

This is a first technical/visual milestone, not a finished football game:
1. Landscape camera with a broadcast-style elevated angle.
2. Correct pitch proportions, markings, and goals.
3. Two visually distinct teams with 11 players each.
4. Simple player movement, possession sequences, and passing patterns to test scale and camera readability.
5. Android performance baseline before adding detailed player models, crowd animation, advanced lighting, and full tactical AI.

No assets from third-party football games are included. Player and stadium geometry is generated from Unity primitives.
