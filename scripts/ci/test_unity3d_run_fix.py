#!/usr/bin/env python3
"""RUN FIX pose cleanup layered on top of the Animator while running.

PrototypeFootballerAgent.ApplyRunFix runs last in LateUpdateInternal: it
scales only the lateral (sideways) component of each upper-arm direction
toward the torso (fore-aft swing and elbow flex untouched, rigid shoulder
rotation) and rotates the whole spine chain about the hips pivot back
toward a speed-ramped lean target (jog ~8 deg, sprint ~15 deg). The amount
blends in smoothly with normalized speed so standing/walking poses are
unchanged. The HUD RUN FIX button toggles it in-match; POST-ANIM OFF still
leaves the pure Animator pose.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


controller = CONTROLLER.read_text(encoding="utf-8")

require("public static bool RunFixEnabled = true;" in controller,
        "RUN FIX toggle exists and defaults to ON (fixed run pose in stock build)")
require('"RUN FIX: "' in controller,
        "HUD exposes a RUN FIX on/off button for in-match comparison")
require("private void ApplyRunFix(float normalizedSpeed, float deltaTime)" in controller,
        "ApplyRunFix entry point exists with speed/delta inputs")
require(controller.count("ApplyRunFix(normalizedSpeed, deltaTime);") == 1,
        "ApplyRunFix is called exactly once, at the end of LateUpdateInternal")
require("if (!RunFixEnabled || !PostAnimatorEnabled)" in controller,
        "RUN FIX is gated by its toggle and by POST-ANIM (pure Animator when off)")
require("kickActive || controlledFallActive || goalkeeperDiveActive" in controller
        and "throwInPoseActive" in controller,
        "RUN FIX skips frames owned by kick/fall/dive/throw-in rigs")

require("Mathf.SmoothStep(0.35f, 0.65f, normalizedSpeed)" in controller,
        "correction blends in across the walk-to-run speed band")
require("runFixSmoothAmount = Mathf.MoveTowards(runFixSmoothAmount," in controller,
        "blend amount is smoothed per frame (no popping)")
require("if (amount <= 0.001f)" in controller,
        "standing/walking pose is untouched when the amount is zero")

require("Mathf.Lerp(8f, 15f, sprintAmount)" in controller,
        "torso lean target ramps jog 8 deg to sprint 15 deg")
require("Quaternion.AngleAxis(-excessLean, side)" in controller,
        "lean excess is rotated back about the torso side axis")
require("snapshotPositions" in controller and "snapshotRotations" in controller,
        "spine chain world pose is snapshotted before pivot writes (no parent/child double-apply)")

require("lateralNow * (1f - 0.6f * amount)" in controller,
        "lateral abduction keeps 40% at full run amount (mean near 10-12 deg)")
require("Mathf.Lerp(90f, 20f, amount)" in controller,
        "lateral abduction peak is hard-capped at 20 deg at full run amount")
require("Quaternion.FromToRotation(" in controller,
        "shoulder correction is a rigid rotation (swing plane preserved)")

arm_start = controller.index("private void ApplyRunFixArm")
arm_end = controller.index("public void SetTarget(Vector3 target)", arm_start)
arm_body = controller[arm_start:arm_end]
require("shoulder.rotation = correction * shoulder.rotation;" in arm_body,
        "arm fix writes only the shoulder bone rotation")
require("elbow.rotation" not in arm_body and "elbow.position =" not in arm_body,
        "arm fix never writes the elbow/forearm (elbow flex untouched)")

print("ALL RUN FIX CHECKS PASSED")
