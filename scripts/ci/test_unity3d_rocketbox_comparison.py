#!/usr/bin/env python3
"""One-player Rocketbox Sports_Male_02 comparison model (MIT).

HOME #9 alone wears the Microsoft Rocketbox avatar (Assets/Art/RocketboxSports,
MIT - see its LICENSE.txt). The editor importer builds a Humanoid prefab with
the same locomotion controller inside a 10k-triangle budget. At runtime the
comparison player is slightly larger, carries a bright ground marker ring,
keeps his own kit textures (no kit tint, no sock/boot overlays), and every
post-Animator bone correction (leg IK, body-lean setters, RUN FIX, reduced
motion fallback) is skipped for him. The other 21 players are unchanged.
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
require(controller.count("if (comparisonModel)") >= 5,
        "post-Animator corrections are gated off for the comparison player "
        "(lean setters x2, leg IK, RUN FIX, reduced-motion fallback)")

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
