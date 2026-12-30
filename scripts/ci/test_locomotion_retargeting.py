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
        "2c1061e238c830825c13b0e02dba035feea076163fd08bb9aeff58156a9e896a" in download and
        "1ea517f1caacef07b9c822c8c02bb23bbc8e099a67f4378f059a9dcd31a6a7a1" in download and
        "e90156f01f888f16fb77e0a1ee8576e22d8243a76e05abd4eb923bd2e1e68b5f" in download,
        "committed locomotion clips are pinned by SHA-256 before Unity import")
require("KinemIQ" not in importer and "Kinemiq/free-game-animations" not in download,
        "legacy external reference-mannequin clip pipeline is gone")
require("TF_Locomotion_Idle.fbx" in importer and
        "TF_Locomotion_Walk.fbx" in importer and
        "TF_Locomotion_Run.fbx" in importer,
        "animation importer loads the three committed same-rig clips explicitly")
require("ModelImporterAvatarSetup.CreateFromThisModel" in importer and
        "ModelImporterAvatarSetup.CopyFromOther" not in importer,
        "each committed clip creates its own Humanoid Avatar from the same-named skeleton (no foreign reference avatar)")
require("WalkAuthoredStanceSpeed / LocomotionReferenceSpeed" in importer and
        "RunAuthoredStanceSpeed / LocomotionReferenceSpeed" in importer and
        "WalkAuthoredStanceSpeed = 1.236f" in importer and
        "RunAuthoredStanceSpeed = 3.642f" in importer,
        "blend thresholds derive from measured authored stance speeds")
require("LoadAllAssetsAtPath(path)" in importer and
        "AnimationClip" in importer,
        "imported AnimationClip assets are verified after reimport")
require("importedClips.Length" in importer and "clip.humanMotion" in importer,
        "empty FBX take metadata and non-Humanoid clips are reported instead of silently accepted")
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
require("c.lockRootHeightY = true" in importer and
        "c.lockRootPositionXZ = true" in importer and
        "c.lockRootRotation = true" in importer and
        "c.keepOriginalPositionY = true" in importer,
        "root axes bake into pose (lockRoot* = baked into bones per Unity API) so the authored hips-Y bob survives with root motion off; XZ/rotation/Y all baked, match code alone translates")
require("LocomotionReferenceSpeed = 5.5f" in runtime and
        "LocomotionRootMotionCompensation = 0.65f" in runtime and
        "Mathf.Clamp(playbackTarget, 0.6f, 1.6f)" in runtime and
        "hybridLocomotionEnabled ? 0.15f : 1f" in runtime,
        "cadence sync uses the baked-root effective stance speed with a tight playback clamp, and the procedural lean overlay stays a small cue under Mecanim")
require("locomotionAnimator.applyRootMotion = false" in runtime,
        "Animator root motion remains disabled; match physics is the only translator")
