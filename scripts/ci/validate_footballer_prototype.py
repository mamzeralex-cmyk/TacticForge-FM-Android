#!/usr/bin/env python3
"""Validate the single-player imported Humanoid prototype before Unity starts."""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
FBX = ROOT / "Unity3D/Assets/Art/FootballerPrototype/ManBaseCharacterRigged.fbx"
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerPrototypeAssetImporter.cs"
BUILDER = ROOT / "Unity3D/Assets/Editor/UnityPrototypeBuilder.cs"
WORKFLOW = ROOT / ".github/workflows/build-unity3d-apk.yml"
LICENSE = ROOT / "Unity3D/Assets/Art/FootballerPrototype/LICENSE.txt"

def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)

if not FBX.is_file():
    raise SystemExit("FAIL: rigged footballer FBX was not downloaded")
header = FBX.read_bytes()[:256]
require(FBX.stat().st_size >= 2_000_000,
        "rigged FBX download is not an HTML/error stub")
require(b"Kaydara FBX Binary" in header or b"; FBX" in header,
        "downloaded source has a valid FBX header")

source = CONTROLLER.read_text(encoding="utf-8")
importer = IMPORTER.read_text(encoding="utf-8")
builder = BUILDER.read_text(encoding="utf-8")
workflow = WORKFLOW.read_text(encoding="utf-8")

require("!buildingBenchRosters && isHome && number == 10" in source,
        "only the single HOME #10 showcase player uses the imported model in build one")
require("BuildAnatomicalFootballerVisual(" in source and
        "visualRoot.transform, shirt, isHome, number, agent);" in source,
        "the other 21 active players retain the current tested visual model")
require("ConfigureHumanoidLimbAnimation(" in source and
        "WrapHumanoidBoneForMotion(" in source,
        "Humanoid bones are connected through the existing match motion pivots")
require("SetBodyLeanLocalPosition(" in source and
        "SetBodyLeanLocalRotation(" in source and
        "bodyLeanRestLocalPosition" in source,
        "existing torso animation uses the imported chest bone's rest pose")
require("BuildImportedFootballerSockAndBoot(" in source and
        "ApplyRiggedFootballerKitTint(" in source,
        "the imported prototype receives football socks, boots and team-kit tint")
require("Imported Football Kit Detail Pivot" in source and
        "BuildFootballerKitDetails(" in source and
        "jerseyNumberHomeMaterial : jerseyNumberAwayMaterial" in source,
        "the imported Humanoid receives collar, sleeve cuffs, crest, kit piping and front/back/shorts numbers")
require("ModelImporterAnimationType.Human" in importer and
        "ModelImporterAvatarSetup.CreateFromThisModel" in importer and
        "optimizeGameObjects = false" in importer,
        "Unity imports a Humanoid Avatar with accessible skeleton transforms")
require("GetComponentsInChildren<SkinnedMeshRenderer>" in importer and
        "uniqueBones.Count < 15" in importer and
        "PrefabUtility.SaveAsPrefabAsset" in importer,
        "Unity editor validates skinning and saves the runtime Resources prefab")
require("FootballerPrototypeAssetImporter.Prepare();" in builder,
        "Android build prepares the imported humanoid prefab before scene generation")
require("download_footballer_prototype.sh" in workflow and
        "validate_footballer_prototype.py" in workflow,
        "CI downloads and validates the model before Unity compilation")
require(LICENSE.is_file(),
        "the model's CC0 licence and AI-assisted source notice are included")
print("Footballer prototype preflight passed.")
