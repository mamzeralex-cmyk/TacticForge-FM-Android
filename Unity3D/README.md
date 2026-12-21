# TacticForge FM — 3D Match Prototype

This is a separate Unity project. It does not replace, import into, or modify the Android WebView/2D game.

## Toolchain

- Unity **6000.7.1f1** (Unity 6.7 LTS patch).
- Android target: ARM64, landscape.
- Rendering target: lightweight built-in 3D materials and real-time geometry for the first prototype.
- Intended first test: an elevated television-broadcast camera, a full-size pitch, goals, two 11-player teams, and a moving ball with simple passing patterns.

## Open in Unity

Open the `Unity3D` folder from Unity Hub. Install the Android Build Support module, including Android SDK & NDK Tools and OpenJDK.

Use the menu **TacticForge > 3D Prototype > Generate Match Scene** to create the initial scene.

## Build the standalone APK

The repository contains a separate manual GitHub Actions workflow:
`.github/workflows/build-unity3d-apk.yml`.

A Unity Personal license must first be activated and supplied to GitHub Actions as the `UNITY_LICENSE` secret. The workflow also reads `UNITY_EMAIL` and `UNITY_PASSWORD` secrets as required by GameCI's documented activation flow. Do not put license data or credentials in the repository.

Run the workflow manually on branch `unity3d-prototype`. The output is uploaded as the `TacticForge-3D-Prototype-APK` artifact.

## Prototype scope

The first milestone is deliberately visual and technical, not a finished football game:
1. Landscape camera with broadcast-style elevated angle.
2. Correct pitch proportions, markings, goals, and simplified stands.
3. Two visually distinct teams with 11 players each.
4. Simple movement, possession changes, and passes to test scale and camera readability.
5. Android performance baseline before adding detailed player models, crowd animation, advanced lighting, and full tactical AI.

No assets from third-party football games are included. Player and stadium geometry is generated from Unity primitives.
