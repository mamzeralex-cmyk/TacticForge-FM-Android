# Unity 3D Mobile Render Smoothness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (- [ ]) syntax for tracking.

**Goal:** Reduce GPU pixel workload for the GLES3 Android match while preserving full-resolution HUD, and expose enough runtime metrics to identify remaining CPU/GPU bottlenecks.

**Architecture:** Keep the existing OpenGL ES 3 compatibility profile. When Android dynamic resolution is unavailable, render the match camera to a bilinear-filtered 0.82-scale RenderTexture and present it through the existing IMGUI pass; keep HUD and input controls at native display resolution. Normalize camera-projected player pixel heights so existing visual calibration remains correct. Extend the existing on-device profiler counters rather than adding another camera or changing physics.

**Tech Stack:** Unity 6000.7.1f1, C#, Python CI validators, GitHub Actions.

**Spec:** User request and inspected capture SVID_20261227_131811_1.mp4; source review of the Unity 3D prototype at base commit e892adfedfb8d2edb178960cff2d39872dbf4d01.

## Global Constraints
- Android Graphics API remains OpenGLES3 only; do not switch to Vulkan in this change.
- Preserve the 30 FPS target and existing Rigidbody timestep, match speed, and physics settings.
- Render only the 3D camera output below native resolution; preserve IMGUI score, match clock, speed controls, and commentary at native resolution.
- Do not disable or skip active player simulation, ball-contact animation, or match rules.
- Keep GitHub Actions builds sequential; run one Unity APK build only after all source validators are committed.

## Review Focus
- Landscape orientation / screen-size changes must recreate the RenderTexture without stretching the camera's aspect ratio.
- RenderTexture creation failure or context loss must safely fall back to direct camera rendering.
- Player projected-height calibration and readability thresholds must remain measured in display pixels after upscaling.
- IMGUI controls must remain clickable and must render after the 3D image.
- GPU and rendering counters may be unavailable on some devices; unavailable counters must report n/a, not fail startup.
- Profiling instrumentation must not modify simulation speed, fixed timestep, or roster activation.

---

### Task 1: GLES3 render-scale fallback

**Files:**
- Modify: Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs
- Create: scripts/ci/test_unity3d_render_scale.py

**Interfaces:**
- The match camera remains broadcastCameraComponent.
- The fallback uses mobileMatchRenderTexture, scaled from Screen.width and Screen.height by MobileRenderScale.
- PrototypeFootballerAgent.GetProjectedHeightPixels(Camera) continues to return display-equivalent pixels.

- [x] Add failing structural checks for render-texture allocation, camera routing, IMGUI presentation, lifecycle release/recreation, screen-pixel normalization, and the 0.25s visual-scale refresh cadence.
- [x] Verify the checks fail against the current source, which has no GLES3 RenderTexture fallback (baseline assertions failed as expected).
- [x] Implement the minimal manual fallback; retain ScalableBufferManager only for platforms that actually report dynamic-resolution support.
- [x] Present the RenderTexture on EventType.Repaint before drawing the existing HUD.
- [x] Recreate on display-size/context changes, release on destroy, and fall back to direct rendering if allocation fails.
- [x] Normalize projected player height into display pixels and reduce far-player screen-space scale recalculation from 10Hz to 4Hz.
- [x] Run the render-scale validator and review the diff. The fast CI validation run passed.

### Task 2: On-device bottleneck telemetry

**Files:**
- Modify: Unity3D/Assets/Scripts/Runtime/TF3DPerformanceMonitor.cs
- Modify: scripts/ci/test_unity3d_performance_monitor.py
- Modify: .github/workflows/build-unity3d-apk.yml
- Modify: Unity3D/README.md

**Interfaces:**
- Keep the existing [TF3D][PERF][15S] log format and add GPU frame-time, draw-call, SetPass, visual-scale, and render-presentation measurements.
- Optional profiler counters must be guarded by ProfilerRecorder.Valid.

- [x] Add visual-scale and render-presentation ProfilerMarkers and record the GPU / rendering counters when the device exposes them.
- [x] Update telemetry regression assertions for all seven subsystem markers and optional counters.
- [x] Add the render-scale validator to the Unity APK preflight workflow.
- [x] Document that 0.82 scale is applied through a manual RenderTexture on GLES3; HUD remains native resolution.
- [ ] Run all Python preflight validators and the Unity Android build exactly once, with no overlapping Actions run.
- [ ] Inspect build logs and perform a separate code-review pass; report that real device FPS still requires an on-device log capture.
