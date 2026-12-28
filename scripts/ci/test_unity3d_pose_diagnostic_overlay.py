#!/usr/bin/env python3
"""Always-visible pose diagnostic HUD line (build commit, clip, joint angles).

TF3DPerformanceMonitor draws the line as its own label directly under the FPS
chip in every build: no editor-only gate may hide it from the player. The
commit text comes from Resources/TF3D/BuildInfo.txt, stamped by
UnityPrototypeBuilder at build time. Display is read-only: it samples animated
bones and must never alter animation, pose, physics or simulation speed.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MONITOR = ROOT / "Unity3D/Assets/Scripts/Runtime/TF3DPerformanceMonitor.cs"
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
BUILDER = ROOT / "Unity3D/Assets/Editor/UnityPrototypeBuilder.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


monitor = MONITOR.read_text(encoding="utf-8")
controller = CONTROLLER.read_text(encoding="utf-8")
builder = BUILDER.read_text(encoding="utf-8")

require('Resources.Load<TextAsset>("TF3D/BuildInfo")' in monitor,
        "diagnostic line reads the builder-stamped commit from Resources/TF3D/BuildInfo")
require("public void SetPoseDiagnostic(" in monitor,
        "monitor exposes the pose diagnostic feed")
for label in ("Idle_relaxed", "Walk_forwards", "Run_jog_forwards", "Run_sprint"):
    require('"' + label + '"' in monitor,
            "diagnostic clip label present: " + label)
require("moveSpeed01 < 0.11f" in monitor and
        "moveSpeed01 < 0.42f" in monitor and
        "moveSpeed01 < 0.81f" in monitor,
        "clip label bands follow the importer blend thresholds 0.00/0.22/0.62/1.00")
draw = monitor[monitor.index("public void DrawHudOverlay()"):]
require("diagnosticContent" in draw and "56f" in draw,
        "diagnostic line is drawn as a separate label under the FPS chip, not clipped by its rect")
require("UNITY_EDITOR" not in monitor and "UNITY_EDITOR" not in controller,
        "diagnostic overlay is never compiled out of player builds")

require("WriteSceneBuildInfo();" in builder and
        "rev-parse --short=7 HEAD" in builder and
        "BuildInfo.txt" in builder,
        "builder stamps the running commit into Resources/TF3D/BuildInfo.txt")
require("Scene build-info write skipped" in builder,
        "build-info stamping is best-effort and never fails the APK build")

require("TryGetLocomotionDiagnostic" in controller and
        "HumanBodyBones.LeftLowerArm" in controller and
        "HumanBodyBones.RightLowerLeg" in controller,
        "agent reports elbow/knee angles from animated bones read-only")
require("UpdatePoseDiagnosticOverlay();" in controller and
        "SetPoseDiagnostic(" in controller and
        "nextPoseDiagnosticTime = Time.unscaledTime + 1f" in controller,
        "match controller feeds the diagnostic line at HUD refresh cadence (1 Hz)")
require("locomotionAnimator.SetFloat" in controller,
        "existing locomotion driving untouched by diagnostics")
require("GetBoneTransform" in controller and
        "SetBone" not in controller,
        "diagnostic sampling reads bone transforms without writing pose state")
