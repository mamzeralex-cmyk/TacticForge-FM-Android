#!/usr/bin/env python3
"""Regression tests for the committed same-rig CC0 locomotion pipeline.

Clips are the Quaternius Man_Idle/Man_Walk/Man_Run actions retargeted onto
the shipped footballer rig (identical bone names), imported CopyFromOther
against the model's own Humanoid Avatar. Blend thresholds derive from the
clips' measured authored stance speeds, and the runtime scales Animator
playback so cadence tracks ground speed (no skating).
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VERIFY = ROOT / "scripts/ci/download_footballer_locomotion.sh"
IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerLocomotionAnimationImporter.cs"
ASSET_IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerPrototypeAssetImporter.cs"
RUNTIME = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
CLIP_DIR = ROOT / "Unity3D/Assets/Art/FootballerAnimations/Locomotion"

def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)

download = VERIFY.read_text(encoding="utf-8")
importer = IMPORTER.read_text(encoding="utf-8")
asset_importer = ASSET_IMPORTER.read_text(encoding="utf-8")
runtime = RUNTIME.read_text(encoding="utf-8")

require({p.name for p in CLIP_DIR.glob("*.fbx")} ==
        {"TF_Locomotion_Idle.fbx", "TF_Locomotion_Walk.fbx", "TF_Locomotion_Run.fbx"},
        "committed locomotion folder holds exactly the Idle/Walk/Run CC0 clips")
require("sha256sum --check" in download and
        "c5e7fd224f203722d9a0ed60d0d1703b46dfe8df274731d7ddd4d1db81ec2e66" in download and
        "56c0794079b4f022301886b685c3a8627bda88ce42fa4df6c712f1bf8c3923e2" in download and
        "8248082af895f8127110885468223e0be450941cf3c09a63bb1ad18a37b5ba70" in download,
        "committed locomotion clips are pinned by SHA-256 before Unity import")
require("KinemIQ" not in importer and "Kinemiq/free-game-animations" not in download,
        "legacy external reference-mannequin clip pipeline is gone")
require("TF_Locomotion_Idle.fbx" in importer and
        "TF_Locomotion_Walk.fbx" in importer and
        "TF_Locomotion_Run.fbx" in importer,
        "animation importer loads the three committed same-rig clips explicitly")
require("ModelImporterAvatarSetup.CreateFromThisModel" not in importer,
        "locomotion importer no longer builds a foreign reference Avatar")
require("importer.sourceAvatar = sourceAvatar;" in importer,
        "animation clips retarget from the footballer model's own Humanoid Avatar")
require("ModelImporterAvatarSetup.CopyFromOther" in importer,
        "animation FBXs use Copy From Other Avatar")
require("WalkAuthoredStanceSpeed / LocomotionReferenceSpeed" in importer and
        "RunAuthoredStanceSpeed / LocomotionReferenceSpeed" in importer and
        "WalkAuthoredStanceSpeed = 1.236f" in importer and
        "RunAuthoredStanceSpeed = 3.642f" in importer,
        "blend thresholds derive from measured authored stance speeds")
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
require("movementVelocity.magnitude / LocomotionReferenceSpeed" in runtime and
        "GetLocomotionAuthoredSpeed" in runtime and
        "locomotionAnimator.speed = locomotionPlaybackRate" in runtime and
        "WalkAuthoredStanceSpeed = 1.236f" in runtime and
        "RunAuthoredStanceSpeed = 3.642f" in runtime,
        "runtime feeds absolute velocity to the blend tree and scales clip playback so stance feet track ground speed")
require("locomotionAnimator.applyRootMotion = false" in runtime,
        "Animator root motion remains disabled; match physics is the only translator")
