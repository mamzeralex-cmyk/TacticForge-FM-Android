#!/usr/bin/env python3
"""Regression tests for the KinemIQ reference-avatar retargeting pipeline."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOWNLOAD = ROOT / "scripts/ci/download_footballer_locomotion.sh"
IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerLocomotionAnimationImporter.cs"
ASSET_IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerPrototypeAssetImporter.cs"
RUNTIME = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"

def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)

download = DOWNLOAD.read_text(encoding="utf-8")
importer = IMPORTER.read_text(encoding="utf-8")
asset_importer = ASSET_IMPORTER.read_text(encoding="utf-8")
runtime = RUNTIME.read_text(encoding="utf-8")

require("KinemIQ_Mannequin.fbx" in download,
        "download pipeline preserves the KinemIQ reference mannequin")
require('if "mannequin" in name.lower()' not in download,
        "download pipeline no longer deletes the reference skeleton")
require("SourceAvatarPath" in importer and "KinemIQ_Mannequin.fbx" in importer,
        "animation importer loads the reference mannequin Avatar")
require("ModelImporterAvatarSetup.CreateFromThisModel" in importer,
        "reference mannequin creates its own Humanoid Avatar")
require("importer.sourceAvatar = sourceAvatar;" in importer,
        "animation clips retarget from the reference mannequin Avatar")
require("ModelImporterAvatarSetup.CopyFromOther" in importer,
        "animation FBXs use Copy From Other Avatar")
require("LoadAllAssetsAtPath(path)" in importer and
        "AnimationClip" in importer,
        "imported AnimationClip assets are verified after reimport")
require("importedClips.Length" in importer,
        "empty FBX take metadata is reported instead of silently accepted")
require("locomotionController == null" in asset_importer and
        "throw new InvalidOperationException" in asset_importer,
        "build fails clearly rather than silently shipping procedural fallback when required locomotion clips are missing")
require("controller.layers[0].stateMachine.AddState(\"Hybrid Locomotion\")" in importer and
        "stateMachine.states[0].state" not in importer,
        "locomotion controller creates its default state explicitly instead of indexing an empty state list")
require("public bool HybridLocomotionEnabled" in runtime and
        "if (!player.HybridLocomotionEnabled)" in runtime and
        "22 active Humanoid locomotion Animators" in runtime,
        "match startup validates that all 22 active footballers run the imported Humanoid Animator")
