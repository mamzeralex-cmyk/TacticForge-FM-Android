#!/usr/bin/env python3
"""Regression checks for distance-tiered footballer animation and skinning."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
MONITOR = ROOT / "Unity3D/Assets/Scripts/Runtime/TF3DPerformanceMonitor.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


source = CONTROLLER.read_text(encoding="utf-8")
monitor = MONITOR.read_text(encoding="utf-8")

require(
    "private const float MobileFullDetailAnimationRadius = 30f;" in source,
    "mobile animation LOD uses a bounded 30m broadcast-view full-detail action radius",
)

require(
    "internal const float MobileFullDetailAnimationRadiusSquared =" in source,
    "animation LOD radius is visible to the footballer agent within the Unity assembly",
)
require(
    "ConfigureMobilePlayerAnimationLod();" in source and
    "private void ConfigureMobilePlayerAnimationLod()" in source and
    "player.ConfigureMobileAnimationLod(ball);" in source,
    "all generated match and bench players receive the live match-ball reference",
)
require(
    "private bool ShouldUseReducedMobileAnimation()" in source and
    "MobileFullDetailAnimationRadiusSquared" in source,
    "distant players select reduced visual animation by squared ball distance",
)
require(
    "if (ShouldUseReducedMobileAnimation())" in source and
    "UpdateReducedDetailLocomotion(deltaTime);" in source and
    "return;" in source,
    "the reduced visual path exits before full procedural gait and two-leg IK",
)
require(
    "private void UpdateReducedDetailLocomotion(float deltaTime)" in source and
    "locomotionAnimator.SetFloat(" in source and
    "Quaternion.RotateTowards(" in source and
    "previousMovementVelocity = movementVelocity;" in source,
    "distant players retain speed-blended Humanoid locomotion and correct travel facing",
)
require(
    "public bool RequiresFullDetailAnimation" in source and
    "HasActiveBallContactAnimation" in source and
    "goalkeeperDiveActive" in source and
    "throwInPoseActive" in source and
    "turnPivotActive" in source,
    "ball contacts, goalkeeper actions, throw-ins and turn pivots bypass reduced animation",
)
require(
    "reducedMobileAnimationActive = false;" in source and
    "leftFootPlanted = false;" in source and
    "rightFootPlanted = false;" in source and
    "leftPreviousFootPhase = -1f;" in source and
    "hasLastGaitWorldPosition = false;" in source,
    "re-entering full IK resets stale planted-foot state from reduced animation frames",
)
require(
    "SkinQuality desiredSkinQuality = needsFullDetail" in source and
    "SkinQuality.Bone1" in source and
    "SkinQuality.Bone2" in source,
    "distant skinned players use one-bone deformation while active players keep two-bone deformation",
)
require(
    "cpu_main_ms=" in monitor and "gpu_ms=" in monitor and
    "player_late_ms=" in monitor and "hudText = \"FPS \"" in monitor,
    "on-device diagnostics expose CPU, GPU and aggregate player LateUpdate cost",
)

print("Unity 3D off-ball animation LOD checks passed.")
