#!/usr/bin/env python3
"""Regression checks for human-like gait layering and visible runtime FPS."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
MONITOR = ROOT / "Unity3D/Assets/Scripts/Runtime/TF3DPerformanceMonitor.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


controller = CONTROLLER.read_text(encoding="utf-8")
monitor = MONITOR.read_text(encoding="utf-8")

# Wide broadcast framing keeps most off-ball players outside the active 18m
# bubble. They were therefore left on generic Mecanim motion with no planted-foot
# IK or body balance. Keep the procedural football gait active across 30m.
require("private const float MobileFullDetailAnimationRadius = 30f;" in controller,
        "broadcast-view players within 30m receive procedural football gait and foot planting")

# The Animator supplies the authored body motion, but the measured two-bone
# leg solver must run after Mecanim so the boots plant on the pitch and knees
# keep a visible bend. It must not be disabled merely because an Animator exists.
require("MoveSpeedParameter, normalizedSpeed, 0.12f, deltaTime" in controller,
        "Humanoid locomotion still blends from measured player speed")
compact_controller = " ".join(controller.split())
primary_gait_gate = (
    "if (!kickPoseActive && !controlledFallActive && !goalkeeperDiveActive && "
    "!dribbleTouchAnimationActive && "
    "(normalizedSpeed > 0.035f || turnPivotPending || turnPivotActive) && "
    "visualRoot != null)"
)
require(primary_gait_gate in compact_controller,
        "post-Animator foot IK runs during normal gait without a Humanoid-Animator exclusion")
require("else if (!hybridLocomotionEnabled && !kickPoseActive && !controlledFallActive)" in controller,
        "authored Humanoid idle pose is preserved when the player is not moving")
require("private void LateUpdateInternal()" in controller and
        "UpdateGaitDistance(strideLengthWorld);" in controller and
        "UpdateProceduralLeg(leftLegPivot" in controller and
        "UpdateProceduralLeg(rightLegPivot" in controller,
        "distance-driven left/right two-bone IK runs in the post-Animator LateUpdate")
require("SolveTwoBoneLeg(hip, knee, ankle, ankleTargetLocal, footPitch);" in controller and
        "GetKneeBendDirection(targetDirectionWorld)" in compact_controller and
        "Vector3.ProjectOnPlane(visualRoot.forward, targetDirectionWorld)" in compact_controller and
        "float upperLength = Vector3.Distance(hip.position, knee.position);" in controller and
        "float lowerLength = Vector3.Distance(knee.position, ankle.position);" in controller,
        "IK bends knees using real Humanoid segment lengths and the anatomical knee-pole resolver")

# A forward-swinging lower leg can align the hip-to-ankle vector with the
# character's forward axis. Projecting forward onto that plane collapses to
# zero; falling back to character-right bends the knee sideways. The pole
# must prefer projected character-up, then forward for a vertical planted leg.
require("bendDirection = GetKneeBendDirection(targetDirectionWorld);" in compact_controller,
        "two-bone solver delegates knee orientation to the dedicated pole resolver")
knee_pole = controller.split("private Vector3 GetKneeBendDirection", 1)
require(len(knee_pole) == 2,
        "dedicated knee bend pole resolver exists")
if len(knee_pole) == 2:
    knee_pole_body = knee_pole[1].split("private void UpdateGaitDistance", 1)[0]
    up_index = knee_pole_body.find("Vector3.ProjectOnPlane(visualRoot.up, targetDirectionWorld)")
    forward_index = knee_pole_body.find("Vector3.ProjectOnPlane(visualRoot.forward, targetDirectionWorld)")
    right_index = knee_pole_body.find("Vector3.ProjectOnPlane(visualRoot.right, targetDirectionWorld)")
    require(0 <= up_index < forward_index < right_index,
            "knee pole prefers vertical bend for forward swing and uses right only as final fallback")
    require("return bendDirection.normalized;" in knee_pole_body,
            "knee pole always returns a normalized direction")

require("!kickPoseActive && !controlledFallActive && !goalkeeperDiveActive" in controller and
        "!dribbleTouchAnimationActive" in controller,
        "kicks, falls, goalkeeper dives and live dribble touches retain ownership of their contact poses")

# FPS must be drawn after the match camera RenderTexture and all match HUD
# elements. A separate OnGUI callback can be painted underneath the camera.
on_gui = controller.split("private void OnGUI()", 1)[1].split(
    "private Vector3 SelectDribbleFaceUpDirection", 1)[0]
require("TF3DPerformanceMonitor performanceMonitor;" in controller and
        "performanceMonitor = GetComponent<TF3DPerformanceMonitor>();" in controller,
        "the match controller caches its performance overlay once at startup")
require("public void DrawHudOverlay()" in monitor and
        "private void OnGUI()" not in monitor,
        "the performance monitor exposes one explicit draw call instead of a competing OnGUI pass")
require("hudText = \"FPS \" + fps.ToString(\"0\")" in monitor,
        "the overlay displays a clearly labelled live FPS value")
require("frame_p50_ms=" in monitor and
        "frame_p95_ms=" in monitor and
        "frame_worst_ms=" in monitor and
        "gpu_ms=" in monitor and
        "gc_alloc_bytes_last_frame=" in monitor,
        "the FPS chip shows p95 frame time and device logs retain CPU/GPU/GC diagnostics")
require("mobileMatchRenderTexture" in on_gui and
        "performanceMonitor.DrawHudOverlay();" in on_gui and
        on_gui.rfind("performanceMonitor.DrawHudOverlay();") >
        on_gui.rfind("if (!string.IsNullOrEmpty(startupError))"),
        "FPS overlay is drawn last, above the 3D render texture and every match HUD element")

print("Unity 3D gait/FPS regression checks passed.")
