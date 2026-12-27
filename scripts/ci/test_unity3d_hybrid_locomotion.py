#!/usr/bin/env python3
"""Regression checks for human-like Humanoid gait, torso motion and ball contact."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
MONITOR = ROOT / "Unity3D/Assets/Scripts/Runtime/TF3DPerformanceMonitor.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


def method_body(source: str, method_name: str) -> str:
    signature = re.search(
        rf"\b(?:private|public|protected)\s+(?:static\s+)?[\w<>]+\s+{re.escape(method_name)}\s*\(",
        source,
    )
    if signature is None:
        return ""
    opening = source.find("{", signature.end())
    if opening < 0:
        return ""
    depth = 0
    for index in range(opening, len(source)):
        if source[index] == "{":
            depth += 1
        elif source[index] == "}":
            depth -= 1
            if depth == 0:
                return source[opening + 1:index]
    return ""


controller = CONTROLLER.read_text(encoding="utf-8")
monitor = MONITOR.read_text(encoding="utf-8")
compact = " ".join(controller.split())

# Keep the already working two-bone contact solver as the final leg writer.
require("private void LateUpdateInternal()" in controller and
        "UpdateGaitDistance(strideLengthWorld);" in controller and
        "UpdateProceduralLeg(leftLegPivot" in controller and
        "UpdateProceduralLeg(rightLegPivot" in controller,
        "distance-driven two-bone gait IK still runs after Mecanim")
require("float upperLength = Vector3.Distance(hip.position, knee.position);" in controller and
        "float lowerLength = Vector3.Distance(knee.position, ankle.position);" in controller and
        "Vector3.ProjectOnPlane( visualRoot.forward, targetDirectionWorld)" in compact,
        "knee flex continues to use measured Humanoid segment lengths and a forward-facing pole")

# Animation rate must use the exact same full-cycle distance as UpdateGaitDistance:
# gaitCycleProgress += travelledDistance / (2 * strideLengthWorld).
clip_duration = method_body(controller, "GetBlendedLocomotionClipDuration")
playback_rate = method_body(controller, "UpdateLocomotionPlaybackRate")
require("List<AnimatorClipInfo> locomotionClipInfo = new List<AnimatorClipInfo>(4)" in controller,
        "blend-tree clip metadata is cached once without per-frame array allocation")
require("GetCurrentAnimatorClipInfo(0, locomotionClipInfo)" in clip_duration and
        "clipInfo.clip.length * clipInfo.weight" in clip_duration and
        "totalWeight" in clip_duration,
        "blend-tree cycle duration is weighted from the active clips")
require("2f * strideLengthWorld" in playback_rate and
        "clipDuration / expectedCycleDuration" in playback_rate and
        "Mathf.Clamp" in playback_rate and
        "locomotionAnimator.speed" in playback_rate,
        "Animator playback rate is bounded and derived from the same world-distance gait cycle")
require("actualSpeed < 0.15f" in playback_rate and
        "targetPlaybackRate = 1f" in playback_rate,
        "idle and missing clip metadata use neutral playback speed")
require("kickActive" in playback_rate and
        "dribbleTouchAnimationActive" in playback_rate and
        "firstTouchAnimationActive" in playback_rate and
        "challengeAnimationActive" in playback_rate and
        "aerialAnimationActive" in playback_rate and
        "controlledFallActive" in playback_rate and
        "goalkeeperDiveActive" in playback_rate,
        "dedicated ball-contact, duel and goalkeeper poses are not time-scaled as locomotion")
reduced = method_body(controller, "UpdateReducedDetailLocomotion")
full_detail = method_body(controller, "LateUpdateInternal")
require("CalculateStrideLengthWorld(normalizedSpeed)" in reduced and
        "UpdateLocomotionPlaybackRate(movementVelocity.magnitude, strideLengthWorld, deltaTime)" in reduced,
        "off-ball mobile LOD synchronizes animation to physical travel")
require("CalculateStrideLengthWorld(normalizedSpeed)" in full_detail and
        "UpdateLocomotionPlaybackRate(movementVelocity.magnitude, strideLengthWorld, deltaTime)" in full_detail,
        "near-ball full-detail locomotion uses the same playback-rate synchronizer")
require("UpdateReducedDetailBodyMotion" in reduced and
        "UpdateGaitDistance(strideLengthWorld)" in reduced,
        "reduced mobile LOD keeps distance-driven gait phase and low-cost body balance")

# The new torso chain must preserve the Humanoid rest pose and not wrap the same
# Spine/Chest transform twice when an Avatar exposes Spine as its chest fallback.
builder = method_body(controller, "BuildRiggedFootballerPrototype")
torso_config = method_body(controller, "ConfigureHumanoidTorsoMotion")
body_position = method_body(controller, "SetBodyLeanLocalPosition")
body_rotation = method_body(controller, "SetBodyLeanLocalRotation")
require('RequireHumanoidBone(animator, HumanBodyBones.Hips, "Hips")' in builder and
        '"TF Pelvis Motion Pivot"' in builder and
        'spine != null && spine != torsoBone' in builder and
        '"TF Spine Motion Pivot"' in builder,
        "Humanoid hips and separate spine receive motion pivots without duplicate wrapping")
require("ConfigureHumanoidTorsoMotion(pelvisPivot, spinePivot)" in builder and
        "pelvisRestLocalPosition" in torso_config and
        "spineRestLocalRotation" in torso_config,
        "pelvis and spine rest transforms are captured after pivot setup")
require("reducedMobileAnimationActive" in body_position and
        "pelvisMotionPivot.localPosition" in body_position and
        "spineMotionPivot.localPosition" in body_position and
        "spineRestLocalPosition" in torso_config,
        "full-detail torso displacement stays above planted hips while distant players can shift the pelvis")
require("reducedMobileAnimationActive" in body_rotation and
        "pelvisMotionPivot.localRotation" in body_rotation and
        "spineMotionPivot.localRotation" in body_rotation and
        "bodyLeanPivot.localRotation" in body_rotation,
        "body acceleration and balance are distributed through pelvis, spine and chest without rotating IK legs after foot placement")
require("UpdateReducedDetailBodyMotion" in controller and
        "SetBodyLeanLocalRotation" in method_body(controller, "UpdateReducedDetailBodyMotion"),
        "players outside the active episode still receive inexpensive torso lean and weight transfer")

# Ball movement remains behind measured contact, never a visual/magnetic catch.
dribble = method_body(controller, "UpdatePhysicalDribbleTouches")
kick = method_body(controller, "UpdateKickAnimation")
require("TryConsumeDribbleTouchContact" in dribble and
        "AddForceAtPosition" in dribble and
        dribble.find("TryConsumeDribbleTouchContact") < dribble.find("AddForceAtPosition"),
        "dribble impulse is applied only after the animated boot reports physical contact")
require("kickContactPositionError <= KickToeContactDistance" in kick and
        "kickContactTriggered = true" in kick and
        "ball position left unchanged" in kick,
        "a missed shot/pass boot contact leaves the ball physics untouched")
require("animator.applyRootMotion = false" in builder and
        "locomotionAnimator.applyRootMotion = false" in controller,
        "Rigidbody remains the only player translation authority")

# FPS HUD remains above the 3D presentation and its diagnostics stay intact.
on_gui = controller.split("private void OnGUI()", 1)[1].split(
    "private Vector3 SelectDribbleFaceUpDirection", 1)[0]
require("public void DrawHudOverlay()" in monitor and
        "hudText = \"FPS \" + fps.ToString(\"0\")" in monitor,
        "the live FPS overlay remains available")
require("frame_p95_ms=" in monitor and
        "gpu_ms=" in monitor and
        "gc_alloc_bytes_last_frame=" in monitor,
        "frame-time and GPU/GC diagnostics remain available")
require("performanceMonitor.DrawHudOverlay();" in on_gui,
        "FPS overlay remains drawn over the 3D match HUD")

print("Unity 3D natural footballer motion regression checks passed.")
