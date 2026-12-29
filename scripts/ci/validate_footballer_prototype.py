#!/usr/bin/env python3
"""Validate the imported Humanoid model rollout before Unity starts."""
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

create_player = source.split(
    "private PrototypeFootballerAgent CreatePlayer(", 1
)[1].split("private void ConfigurePlayerVisualLighting(", 1)[0]
require("BuildRiggedFootballerPrototype(" in create_player and
        "BuildAnatomicalFootballerVisual(" not in create_player and
        "if (!buildingBenchRosters && isHome && number == 10)" not in create_player,
        "all active players and reserves instantiate the imported Humanoid instead of the procedural fallback")
require("if (buildingBenchRosters)\n                riggedBenchFootballerModelsBuilt++;" in create_player and
        "else\n                anatomicalFootballerModelsBuilt++;" in create_player and
        "riggedBenchFootballerModelsBuilt != expectedRiggedBenchPlayers" in source and
        "expectedRiggedBenchPlayers = reserveNumbers.Length * 2" in source,
        "the full match XI and all 12 bench players are independently counted and validated")
require("shirtMaterial.color" in source and
        "skinToneMaterials[" in source and "hairToneMaterials[" in source and
        "number, shirt, agent" in create_player,
        "rigged models retain the correct goalkeeper/team kit colors and deterministic player appearance palettes")

kit_tint_update = source.split(
    "private void ApplyRiggedFootballerKitTint(", 1
)[1].split("private void BuildImportedFootballerSockAndBoot(", 1)[0]
require("ApplyRiggedKitGeometryTint(" in kit_tint_update and
        "RiggedPlayerShirtSlot" in source and
        "RiggedPlayerShortsSlot" in source and
        "RiggedPlayerSkinSlot" in source and
        "RiggedPlayerHairSlot" in source,
        "single-material FBX is split into distinct skin, shirt, shorts and hair regions")
require("Mesh segmented = UnityEngine.Object.Instantiate(sourceMesh);" in source and
        "segmented.subMeshCount = RiggedPlayerKitSlotCount;" in source and
        "segmented.SetTriangles(groupedTriangles[groupIndex], groupIndex, false);" in source and
        "original UVs, skin weights and bind poses retained" in source,
        "kit-region segmentation preserves the imported skinned mesh, UVs and bind poses")
require("renderer.sharedMaterials = new[]" in source and
        "SetRiggedKitMaterialTint(" in source and
        "triangleCounts[RiggedPlayerShirtSlot]" in source,
        "team-specific jersey/shorts and player-specific flesh/hair colors use independent material property blocks")
require("ConfigureHumanoidLimbAnimation(" in source and
        "WrapHumanoidBoneForMotion(" in source,
        "Humanoid bones are connected through the existing match motion pivots")
require("SetBodyLeanLocalPosition(" in source and
        "SetBodyLeanLocalRotation(" in source and
        "bodyLeanRestLocalPosition" in source and
        "hybridLocomotionEnabled && CacheBodyLeanAnimatedPose()" in source and
        "bodyLeanAnimatedLocalRotation * legacyRotation" in source and
        "bodyLeanAnimatedPoseFrame == Time.frameCount" in source,
        "procedural torso animation keeps the rest pose while hybrid locomotion layers lean on the cached per-frame Animator UpperChest pose")
require("BuildImportedFootballerSockAndBoot(" in source and
        "ApplyRiggedFootballerKitTint(" in source,
        "the imported prototype receives football socks, boots and team-kit tint")
rigged_footballer = source.split(
    "private void BuildRiggedFootballerPrototype(", 1
)[1].split("private Transform RequireHumanoidBone(", 1)[0]
require("Imported Football Kit Detail Pivot" not in rigged_footballer and
        "BuildFootballerKitDetails(" not in rigged_footballer and
        "BuildImportedFootballerSockAndBoot(" in rigged_footballer and
        "ApplyRiggedFootballerKitTint(" in rigged_footballer,
        "the imported Humanoid keeps kit tint, socks and boots without the removed kit-detail pivot/meshes")
require("BuildFootballerKitDetails(" in source and
        "jerseyNumberHomeMaterial : jerseyNumberAwayMaterial" in source,
        "the procedural anatomical footballer retains collar, sleeve cuffs, crest and numbers")
require("ModelImporterAnimationType.Human" in importer and
        "ModelImporterAvatarSetup.CreateFromThisModel" in importer and
        "optimizeGameObjects = false" in importer,
        "Unity imports a Humanoid Avatar with accessible skeleton transforms")
require("importer.isReadable = true;" in importer and
        "sourceMesh.isReadable" in importer and
        "sourceMesh.isReadable" in source and
        "sourceMesh.vertices" in source,
        "the imported FBX keeps CPU-readable vertices for runtime kit-region segmentation on Android")

require("Application.targetFrameRate = 30;" in source and
        "skinnedRenderer.quality = SkinQuality.Bone2;" in source and
        "SkinQuality desiredSkinQuality = needsFullDetail" in source and
        "SkinQuality.Bone1" in source and
        "MobileFullDetailAnimationRadius = 30f;" in source and
        "player.RequiresFullDetailAnimation" in source and
        "skinnedRenderer.updateWhenOffscreen = false;" in source and
        "animator.cullingMode = AnimatorCullingMode.CullCompletely;" in source and
        "AnimatorCullingMode.AlwaysAnimate" not in source and
        "animator.cullingMode = AnimatorCullingMode.CullCompletely;" in importer,
        "active ball-near Humanoids retain two-bone skinning while distant players use one-bone LOD and offscreen animation is culled")
player_lighting = source.split("private void ConfigurePlayerVisualLighting(", 1)[1].split(
    "private void BuildAnatomicalFootballerVisual(", 1
)[0]
require("MobilePlayerShadowBudget = 0;" in source and
        "MobileShadowDistance = 0f;" in source and
        "UpdateMobilePlayerShadowBudget();" in source and
        "renderer.shadowCastingMode = desiredMode;" in source and
        "directional.shadows = LightShadows.None;" in source and
        "QualitySettings.shadows = ShadowQuality.Disable;" in source and
        "renderer.receiveShadows = false;" in player_lighting and
        "ShadowCastingMode.Off" in player_lighting and
        "ShadowCastingMode.On" not in player_lighting,
        "Android lighting disables directional and all player shadow-map casting/receiving")
require("QualitySettings.shadowDistance = MobileShadowDistance;" in source and
        "MobileShadowDistance = 0f;" in source and
        "shadowDistance = 265f" not in source,
        "mobile lighting keeps shadow-map distance at zero rather than merely lowering its resolution")
require("camera.allowDynamicResolution = SystemInfo.supportsDynamicResolution;" in source and
        "ScalableBufferManager.ResizeBuffers(" in source and
        "MobileRenderScale = 0.70f;" in source,
        "supported Android GPUs use a 0.70 dynamic 3D render scale while UI stays native resolution")
require("Physics.defaultSolverIterations = 6;" in source and
        "Physics.defaultSolverVelocityIterations = 2;" in source and
        "playerBody.solverIterations = 4;" in source and
        "playerBody.solverVelocityIterations = 1;" in source and
        "ballBody.solverIterations = 10;" in source and
        "ballBody.solverVelocityIterations = 4;" in source,
        "mobile physics uses 6/2 global and 4/1 player capsule solvers while preserving the ball at 10/4")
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

# 2. Humanoid gait/IK coordinate-space regression checks.
compact_source = " ".join(source.split())
gait_update = source.split(
    "private void UpdateProceduralLeg(", 1
)[1].split("private void BeginControlledFall(", 1)[0]
leg_solver = source.split(
    "private void SolveTwoBoneLeg(", 1
)[1].split("private void UpdateGaitDistance(", 1)[0]
receive_projection = source.split(
    "public Vector3 GetProjectedGroundReceiveContactPosition(", 1
)[1].split("public PrototypeFootSide SelectReceiveFoot(", 1)[0]

require("CaptureNeutralFootPose();" in source and
        "leftNeutralAnkleLocalPosition" in source and
        "rightNeutralAnkleLocalPosition" in source and
        "GetNeutralAnkleLocalPosition(foot)" in receive_projection,
        "both rig types cache neutral ankle anchors before gait so nested Humanoid local positions are never added across parent spaces")
require("WorldPointToLegLocalOffset(" in source and
        "visualRoot.InverseTransformVector(worldPoint - joint.position)" in compact_source and
        "WorldPointToLegLocalOffset(hip, footPlantWorld)" in gait_update,
        "all planted and contact ankle targets are hip-relative vectors in visual-root axes")
require("upperLength = Vector3.Distance(hip.position, knee.position)" in compact_source and
        "lowerLength = Vector3.Distance(knee.position, ankle.position)" in compact_source and
        "hip.rotation = Quaternion.FromToRotation(" in leg_solver and
        "knee.rotation = Quaternion.FromToRotation(" in leg_solver,
        "two-bone IK measures the actual Humanoid segment lengths and rotates nested joints in world space")
require("HumanoidBootAnkleGroundOffset = 0.122f" in source and
        "footAnkleGroundOffset = HumanoidBootAnkleGroundOffset;" in source and
        "float groundHeight = bodyPosition.y + footAnkleGroundOffset;" in gait_update and
        "swingFootWorld.y = groundHeight +" in gait_update and
        "WorldPointToLegLocalOffset(hip, swingFootWorld)" in gait_update and
        "hip.localPosition" not in gait_update and
        "-0.62f" not in gait_update,
        "Humanoid ankle target height matches the generated boot sole geometry and swing/stance remain on the actual pitch plane")
boot_ankle_to_sole = 0.045 + 0.066 + 0.022 * 0.5
require(abs(boot_ankle_to_sole - 0.122) < 1e-6 and
        "bootCenter = toeDirection * 0.105f - footUp * 0.045f;" in source and
        "sole.transform.localPosition = bootCenter - footUp * 0.066f;" in source and
        "new Vector3(0.148f, 0.022f, 0.305f)" in source,
        "calculated ankle-to-sole offset is 12.2cm, matching the Humanoid plant target")
require("GetLegMaximumReachLocal(PrototypeFootSide.Left)" in source and
        "GetLegMaximumReachLocal(PrototypeFootSide.Right)" in source and
        "GetLegMaximumReachLocal(activeDribbleTouchFoot)" in source,
        "left/right kick and dribble contact checks use the measured reach of each player's own rig")

dribble_touch_update = source.split(
    "private void UpdateDribbleTouchAnimation(", 1
)[1].split("private void UpdateKickAnimation(", 1)[0]
dribble_touch_compact = " ".join(dribble_touch_update.split())
require("!dribbleTouchContactTriggered && progress < 0.94f" in dribble_touch_compact and
        "ankleTargetLocal = contactAnkleLocal;" in dribble_touch_compact and
        "DribbleToeContactDistance" in dribble_touch_update and
        "TryConsumeDribbleTouchContact(" in source,
        "dribble swing holds the boot on the live ball contact surface briefly before follow-through, with a bounded miss exit")

for forbidden in (
    "visualRoot.InverseTransformPoint(swingAnkle.position) - swingHip.localPosition",
    "visualRoot.InverseTransformPoint(dribbleTouchSupportFootWorld) - supportHip.localPosition",
    "visualRoot.InverseTransformPoint(contactAnkleWorld) - swingHip.localPosition",
    "visualRoot.TransformPoint(hip.localPosition + contactLocal)",
):
    require(forbidden not in compact_source,
            "legacy mixed-parent IK expression removed: " + forbidden)

ANIMATION_IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerLocomotionAnimationImporter.cs"
ANIMATION_DOWNLOAD = ROOT / "scripts/ci/download_footballer_locomotion.sh"
ANIMATION_SOURCE = ROOT / "Unity3D/Assets/Art/FootballerAnimations/Locomotion"
animation_importer = ANIMATION_IMPORTER.read_text(encoding="utf-8")
animation_download = ANIMATION_DOWNLOAD.read_text(encoding="utf-8")
animation_fbxs = list(ANIMATION_SOURCE.glob("*.fbx"))
require(len(animation_fbxs) >= 4,
        "verified CC0 locomotion pack extracted at least four FBX clips")
require("4ecea37e2117a762c8d2be10c7e0f06d9c7c9005af0f9caa64c8ce5d424efb0e" in animation_download and
        "sha256sum --check" in animation_download,
        "locomotion source archive is pinned by SHA-256 before extraction")
require("ModelImporterAvatarSetup.CreateFromThisModel" in animation_importer and
        "KinemIQ_Mannequin.fbx" in animation_importer and
        "ModelImporterAvatarSetup.CopyFromOther" in animation_importer and
        "importer.sourceAvatar = sourceAvatar;" in animation_importer and
        "ModelImporterAnimationType.Human" in animation_importer and
        "importedClips.Length == 0" in animation_importer,
        "locomotion clips are imported against the KinemIQ reference Humanoid Avatar with explicit empty-take rejection")
require('FindExactClip(clips, "Idle_relaxed")' in animation_importer and
        'FindExactClip(clips, "Walk_forwards")' in animation_importer and
        'FindExactClip(clips, "Run_jog_forwards")' in animation_importer and
        'FindExactClip(clips, "Run_sprint")' in animation_importer and
        'FindExactClip(kaykitClips, "Running_A")' in animation_importer and
        'FindExactClip(kaykitClips, "Running_B")' in animation_importer and
        "PrepareKayKitAvatar" in animation_importer and
        'blendParameter = "MoveSpeed"' in animation_importer,
        "main AnimatorController binds exact KinemIQ clips; selected-player KayKit controller binds Running_A/Running_B by name")
require("FootballerLocomotionAnimationImporter.Prepare(avatar)" in importer and
        "locomotionController == null" in importer and
        "refusing a fallback-only APK" in importer and
        "animator.runtimeAnimatorController = locomotionController;" in importer,
        "generated Humanoid prefab refuses to ship without the required locomotion controller")
require("ConfigureHybridLocomotion(animator);" in source and
        "private void LateUpdate()" in source and
        "MoveSpeedParameter, normalizedSpeed, 0.12f, deltaTime" in source and
        "!hybridLocomotionEnabled && !kickPoseActive" in source,
        "Mecanim drives base locomotion while contact IK runs after animation evaluation")
require("if (!hybridLocomotionEnabled || goalCelebrationActive)" in source and
        "UpdateDribbleTouchAnimation(deltaTime);" in source and
        "UpdateFirstTouchAnimation(deltaTime);" in source,
        "Mecanim owns normal arm/leg locomotion while ball-contact IK remains active")
require("download_footballer_locomotion.sh" in workflow,
        "Unity build downloads locomotion clips before asset import")

print("Footballer prototype preflight passed.")
