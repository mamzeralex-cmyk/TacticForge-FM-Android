#!/usr/bin/env python3
"""Always-visible pose diagnostic HUD line + on-phone inspection toggles.

TF3DPerformanceMonitor draws the line as its own label directly under the FPS
chip in every build: no editor-only gate may hide it from the player. The line
shows the running commit (Resources/TF3D/BuildInfo.txt stamped by the builder),
the dominant blend clip, and current(source-clip) elbow/knee/spine/shoulder
angles for the ball owner. HUD buttons toggle leg IK, body lean, all other
post-Animator bone writes, and match pause. Defaults reproduce stock behavior;
display/sampling is read-only and must never alter pose or simulation.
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
require("public void SetPoseDiagnostic(PrototypeFootballerAgent.PoseDiagnosticData" in monitor,
        "monitor consumes the structured pose diagnostic snapshot")
require("ClipLabelForSpeed" not in monitor,
        "clip label comes from the Animator dominant weight, not speed-band mapping")
draw = monitor[monitor.index("public void DrawHudOverlay()"):]
require("diagnosticContent" in draw and "56f" in draw and "680f" in draw,
        "diagnostic line is a separate wide label under the FPS chip, not clipped by its rect")
require("UNITY_EDITOR" not in monitor and "UNITY_EDITOR" not in controller,
        "diagnostic overlay is never compiled out of player builds")

require("WriteSceneBuildInfo();" in builder and
        "BuildInfo.txt" in builder and
        "ReadHeadShortSha" in builder and
        "packed-refs" in builder,
        "builder stamps the running commit by parsing .git directly")
require("rev-parse --short=7 HEAD" in builder,
        "external git remains only as a fallback stamp source")
require("scene build-info sha=" in builder and
        "Scene build-info write skipped" in builder,
        "stamp result is logged and stamping never fails the APK build")

for toggle in ("LegIkEnabled", "BodyLeanEnabled", "PostAnimatorEnabled"):
    require("public static bool " + toggle + " = true;" in controller,
            "inspection toggle defaults to stock behavior: " + toggle)
require("if (!LegIkEnabled || !PostAnimatorEnabled)" in controller,
        "leg IK solver is gated by the IK and post-anim toggles")
require(controller.count("if (!BodyLeanEnabled || !PostAnimatorEnabled)") >= 2,
        "both body-lean setters are gated by the lean and post-anim toggles")
require("SampleSourcePoseDiagnostic();" in controller,
        "pure-Animator source angles are sampled before post-animation writes")
require("GetCurrentAnimatorClipInfo" in controller and
        "PoseDiagnosticData" in controller,
        "agent reports dominant clip and structured current/source angles")
require("HumanBodyBones.LeftLowerArm" in controller and
        "HumanBodyBones.RightLowerLeg" in controller,
        "angles sampled from animated arm/leg bones read-only")
for label in ('"LEG IK: "', '"BODY LEAN: "', '"POST-ANIM: "', '"PAUSE"', '"RESUME"'):
    require(label in controller,
            "large HUD inspection button present: " + label)
require("SetMatchPaused(!matchPaused)" in controller and
        "matchPaused && Time.timeScale != 0f" in controller,
        "pause toggle freezes the match and survives speed-button presses")
require("TryGetLocomotionDiagnostic" not in controller,
        "superseded speed-based diagnostic feed removed")
require("locomotionAnimator.SetFloat" in controller,
        "existing locomotion driving untouched by diagnostics")
require("GetBoneTransform" in controller and
        "SetBone" not in controller,
        "diagnostic sampling reads bone transforms without writing pose state")
