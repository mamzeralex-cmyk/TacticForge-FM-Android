#!/usr/bin/env python3
"""One-player Rocketbox Sports_Male_02 comparison model (MIT).

HOME #9 alone wears the Microsoft Rocketbox avatar (Assets/Art/RocketboxSports,
MIT - see its LICENSE.txt). The editor importer builds a Humanoid prefab with
the KayKit locomotion controller (Running_A/Running_B) inside a 10k-triangle
budget; the other 21 players keep the main KinemIQ controller. At runtime the
selected player is slightly larger, carries a bright ground marker ring,
keeps his own kit textures (no kit tint, no sock/boot overlays), always stays
in the full-detail gait path (no reduced-motion LOD), and receives the same
post-Animator corrections as everyone else (leg IK foot planting, body lean,
RUN FIX) so his KayKit stride is planted and cleaned up exactly like theirs.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "Unity3D/Assets/Art/RocketboxSports"
IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerPrototypeAssetImporter.cs"
BUILDER = ROOT / "Unity3D/Assets/Editor/UnityPrototypeBuilder.cs"
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


fbx = ASSET_DIR / "Sports_Male_02.fbx"
require(fbx.is_file() and fbx.stat().st_size > 100_000,
        "Rocketbox Sports_Male_02 FBX is committed in the repository")

license_text = (ASSET_DIR / "LICENSE.txt").read_text(encoding="utf-8")
require("MIT License" in license_text and "Microsoft" in license_text,
        "MIT license text with Microsoft copyright ships next to the model")

for name in ("m301_body_color", "m301_head_color", "m301_body_normal",
             "m301_head_normal", "m301_body_specular", "m301_head_specular"):
    tex = ASSET_DIR / "Textures" / (name + ".png")
    require(tex.is_file() and 0 < tex.stat().st_size < 5_000_000,
            "compressed texture present and downscaled: " + name + ".png")

importer = IMPORTER.read_text(encoding="utf-8")
require("public static void PrepareComparisonModel()" in importer,
        "editor importer prepares the comparison model prefab")
require("MaxComparisonModelTriangles = 10000L" in importer,
        "comparison model has a hard 10k triangle budget in the importer")
require("triangles > MaxComparisonModelTriangles" in importer,
        "importer fails the build if the Rocketbox mesh exceeds the budget")
require("Assets/Art/RocketboxSports/Sports_Male_02.fbx" in importer,
        "importer reads the committed Rocketbox FBX path")
require("RocketboxSportsComparison.prefab" in importer,
        "comparison prefab is saved into Resources/TF3D")
require("TextureImporterType.NormalMap" in importer,
        "normal maps are imported as NormalMap texture type")

builder = BUILDER.read_text(encoding="utf-8")
require("FootballerPrototypeAssetImporter.PrepareComparisonModel();" in builder,
        "Android builder prepares the comparison model before building")

controller = CONTROLLER.read_text(encoding="utf-8")
require("TF3D/RocketboxSportsComparison" in controller,
        "runtime loads the Rocketbox prefab for the comparison player")
require("bool comparisonModel = !buildingBenchRosters && isHome && shirtNumber == 9;" in controller,
        "exactly HOME #9 (match roster only) is the comparison player")
require("scale *= 1.12f;" in controller,
        "comparison player is scaled slightly larger")
require("BuildComparisonMarker(visualRoot);" in controller
        and "Comparison Marker Ring" in controller
        and "Destroy(markerCollider);" in controller,
        "bright ground marker ring is added without a physics collider")
require("agent.SetComparisonModel(true);" in controller,
        "comparison agent is flagged at build time")
require("if (!comparisonModel)" in controller
        and "ApplyRiggedFootballerKitTint(" in controller,
        "kit tint and sock/boot overlays are skipped for the comparison model")
require(controller.count("if (comparisonModel)") >= 2,
        "selected player still skips only the reduced-motion LOD and the "
        "builder-only scale/marker branches")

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
        "selected comparison prefab is bound to the KayKit locomotion "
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

require("AssetDatabase.ImportAsset(texturePaths[i], ImportAssetOptions.ForceUpdate);" in importer,
        "textures are imported before the FBX so its materials can resolve them")
require("TextureImporterFormat.ASTC_6x6" in importer,
        "Android texture settings compress the Rocketbox maps as ASTC 6x6")
require("FixRocketboxMaterials(instance);" in importer
        and '"_MainTex"' in importer and '"_BumpMap"' in importer,
        "FBX materials get explicit diffuse/normal assignments (no white model)")
require("RocketboxPostprocessor" in importer
        and "private void OnPostprocessModel" not in importer
        and "leftClavicle.rotation =" not in importer
        and "-0.7215106f" not in importer
        and "0.721365f" not in importer
        and ".parent = pelvis;" not in importer
        and ".parent = spine2;" not in importer,
        "model bones are not rotated/reparented at import (the b9a7cb9 "
        "Humanoid motion is restored; import-time bone edits spoil retargeting)")
require("material.color = Color.white;" in importer,
        "Rocketbox materials keep a white base color so the diffuse textures show")
require("LogHumanoidMapping(animator);" in importer,
        "humanoid bone mapping is logged during the build for verification")

print("ALL ROCKETBOX COMPARISON CHECKS PASSED")
