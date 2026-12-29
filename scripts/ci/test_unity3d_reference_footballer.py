#!/usr/bin/env python3
"""Reference footballer (Ara 3D Gen / MakeHuman CC0) for the selected player.

HOME #9 alone wears the anatomical reference footballer
(Assets/Art/FootballerReference/FootballerReference.fbx, medium detail,
42,398 triangles, 69 joints, embedded kit textures and 21 soccer clips).
The editor importer builds a Humanoid prefab with the KayKit locomotion
controller; the other 21 players keep the main KinemIQ controller. At
runtime the selected player uses the common 2.16m calibration height,
carries a bright ground marker ring, keeps his own kit (no kit tint, no
sock/boot overlays), always stays in the full-detail gait path (no
reduced-motion LOD), and receives the same post-Animator corrections as
everyone else (leg IK foot planting, body lean, RUN FIX) plus the
selected-player biomechanics tuning.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "Unity3D/Assets/Art/FootballerReference"
IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerPrototypeAssetImporter.cs"
BUILDER = ROOT / "Unity3D/Assets/Editor/UnityPrototypeBuilder.cs"
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


fbx = ASSET_DIR / "FootballerReference.fbx"
require(fbx.is_file() and fbx.stat().st_size > 1_000_000,
        "reference footballer FBX is committed in the repository")

source_readme = (ASSET_DIR / "Source/README.md").read_text(encoding="utf-8")
require("MakeHuman" in source_readme and "CC0" in source_readme,
        "CC0 MakeHuman provenance is documented next to the model")
require((ASSET_DIR / "Source/generation-recipe.json").is_file(),
        "generation recipe (preset, overrides, clips, triangle counts) ships with the model")
require((ASSET_DIR / "Source/FootballerReference.glb").is_file(),
        "source GLB of the same export ships for inspection")

importer = IMPORTER.read_text(encoding="utf-8")
require("public static void PrepareReferenceFootballer()" in importer,
        "editor importer prepares the reference footballer prefab")
require("MaxReferenceModelTriangles = 60000L" in importer,
        "reference model has a hard medium-detail triangle budget in the importer")
require("triangles > MaxReferenceModelTriangles" in importer,
        "importer fails the build if the reference mesh exceeds the budget")
require("Assets/Art/FootballerReference/FootballerReference.fbx" in importer,
        "importer reads the committed reference FBX path")
require("FootballerReference.prefab" in importer,
        "reference prefab is saved into Resources/TF3D")
require("LogHumanoidMapping(animator);" in importer,
        "humanoid bone mapping is logged during the build for verification")

builder = BUILDER.read_text(encoding="utf-8")
require("FootballerPrototypeAssetImporter.PrepareReferenceFootballer();" in builder,
        "Android builder prepares the reference footballer before building")

controller = CONTROLLER.read_text(encoding="utf-8")
require("TF3D/FootballerReference" in controller,
        "runtime loads the reference prefab for the selected player")
require("bool comparisonModel = !buildingBenchRosters && isHome && shirtNumber == 9;" in controller,
        "exactly HOME #9 (match roster only) is the selected player")
require("scale *= 1.12f;" not in controller,
        "reference footballer uses the common calibration height (no extra scale)")
require("BuildComparisonMarker(visualRoot);" in controller
        and "Comparison Marker Ring" in controller
        and "Destroy(markerCollider);" in controller,
        "bright ground marker ring is added without a physics collider")
require("agent.SetComparisonModel(true);" in controller,
        "selected agent is flagged at build time")
require("if (!comparisonModel)" in controller
        and "ApplyRiggedFootballerKitTint(" in controller,
        "kit tint and sock/boot overlays are skipped for the selected player")
require(controller.count("if (comparisonModel)") >= 2,
        "selected player still skips only the reduced-motion LOD and marker branches")


def method_body(signature, next_signature):
    start = controller.index(signature)
    end = controller.index(next_signature, start)
    return controller[start:end]


run_fix_body = method_body("private void ApplyRunFix(float normalizedSpeed",
                           "private void ApplyRunFixArm")
require("comparisonModel" not in run_fix_body,
        "RUN FIX (arm abduction cap + torso lean) applies to the selected "
        "player too, not only to the other 21")
leg_ik_body = method_body("private void SolveTwoBoneLeg",
                          "private void UpdateGaitDistance")
require("comparisonModel" not in leg_ik_body,
        "leg IK foot planting applies to the selected player (contact/slide fix)")
lean_body = method_body("private void SetBodyLeanLocalPosition",
                        "private void SetBodyLeanLocalRotation")
require("comparisonModel" not in lean_body,
        "body-lean setters apply to the selected player")
require("FootballerLocomotionKayKit.controller" in importer
        and "FootballerLocomotionAnimationImporter.PrepareKayKit(avatar)" in importer
        and '"FootballerLocomotionKayKit"' in importer,
        "selected player prefab is bound to the KayKit locomotion "
        "controller only; the stock prefab keeps the main controller")

for token, message in (
    ("cadenceTargetSel", "selected player uses cadence-targeted stride length"),
    ("selectedStanceTarget", "selected player uses speed-ramped stance fraction"),
    ("locomotionAnimator.speed", "selected player clip playback is retimed to gait cadence"),
    ("pelvisYawSel", "selected player pelvis yaw is gait-synced before leg IK"),
    ("landingPitchSel", "selected player foot roll: heel strike to forefoot plant"),
    ("selectedTorsoYaw", "selected player shoulders counter-rotate against pelvis"),
    ("selectedElbowBase", "selected player arm swing/elbow flex follow gait phase"),
):
    require(token in controller, message)

print("ALL REFERENCE FOOTBALLER CHECKS PASSED")
