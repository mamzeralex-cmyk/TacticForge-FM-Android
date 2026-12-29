#!/usr/bin/env python3
"""Validate training mode: measured KayKit clips, pose fix, cycle, UI, wiring.

Run: python3 scripts/ci/test_training_mode.py --help
Exits non-zero on the first failing check and prints every failure found.

Measurement basis (diagnostics/locomotion-comparison/comparison.csv,
Sports_Male_02 retarget): KayKit Running_A matched speed 5.38 m/s with
57.7 deg mean arm abduction, Running_B matched 7.39 m/s with 54.3 deg.
The training controller puts those clips at 5.38/1.39 = 3.87 and
7.39/1.39 = 5.32 in the directional blend; TrainingRunPoseFix then applies
the same constants as the match RUN FIX (arms keep 40%, peak cap 20 deg,
torso lean toward 8/15 deg) plus a 15 deg thigh-abduction cap.
"""
import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
failures = []


def check(label, ok, detail=""):
    status = "PASS" if ok else "FAIL"
    print(f"[{status}] {label}" + (f" - {detail}" if detail and not ok else ""))
    if not ok:
        failures.append(label)


def read(rel):
    p = ROOT / rel
    return p.read_text(encoding="utf-8", errors="ignore") if p.exists() else ""


# ------------------------------------------------------- measurement basis --
csv_path = ROOT / "diagnostics/locomotion-comparison/comparison.csv"
check("locomotion comparison measurements present", csv_path.exists(), str(csv_path))
if csv_path.exists():
    rows = list(csv.DictReader(csv_path.read_text(encoding="utf-8").splitlines()))
    by_clip = {
        (r["source"], r["clip"], r["setup"]): r
        for r in rows
        if r.get("source") == "KayKit" and r.get("setup") == "SportsMale02"
    }
    run_a = by_clip.get(("KayKit", "Running_A", "SportsMale02"))
    run_b = by_clip.get(("KayKit", "Running_B", "SportsMale02"))
    check("Running_A measured on SportsMale02", run_a is not None)
    check("Running_B measured on SportsMale02", run_b is not None)
    if run_a is not None:
        check("Running_A matched speed is 5.38 m/s",
              abs(float(run_a["matchedSpeed_mps"]) - 5.38) < 0.01,
              run_a["matchedSpeed_mps"])
        check("Running_A arm abduction mean is 57.7 deg (fix needed)",
              abs(float(run_a["armAbductionMean"]) - 57.7) < 0.01,
              run_a["armAbductionMean"])
    if run_b is not None:
        check("Running_B matched speed is 7.39 m/s",
              abs(float(run_b["matchedSpeed_mps"]) - 7.39) < 0.01,
              run_b["matchedSpeed_mps"])
        check("Running_B arm abduction mean is 54.3 deg (fix needed)",
              abs(float(run_b["armAbductionMean"]) - 54.3) < 0.01,
              run_b["armAbductionMean"])

# ------------------------------------------------------------------ clips --
importer = read("Unity3D/Assets/Editor/FootballerPrototypeAssetImporter.cs")
for token in [
    "ReferenceTrainingControllerPath",
    "FootballerReferenceTraining.controller",
    "BuildReferencePlayableController(",
    "useKayKitRunClips",
    '"Running_A"',
    '"Running_B"',
    "Rig_Medium_MovementBasic.fbx",
    "new Vector2(0f, 3.87f)",
    "new Vector2(0f, 5.32f)",
]:
    check(f"training controller builder implements {token}", token in importer)
check("match playable controller keeps Ara run at 3.6",
      "new Vector2(0f, 3.6f)" in importer)

playable = read("Unity3D/Assets/Scripts/Runtime/PlayableFootballerController.cs")
check("measured-clip retime switch exists (default off = legacy)",
      "public float MeasuredSprintClipSpeed;" in playable
      and "MeasuredSprintClipSpeed > 0f" in playable)
for token in [
    "public bool StepLockedDribbleEnabled;",
    "TryTrainingStepTouch",
    "TryGetFootContactPoints",
    "HumanBodyBones.LeftFoot",
    "HumanBodyBones.RightFoot",
    "MeanTouchFootBallDistance",
    "MaxTouchFootBallDistance",
    "MaxFootBallDistanceDuringDribble",
    "TrainingRecoveryCount",
    "PredictInterceptPoint(1.8f)",
]:
    check(f"step-locked dribble implements {token}", token in playable)
check("legacy timer touch is skipped in step-locked training branch",
      "if (StepLockedDribbleEnabled)" in playable
      and "No distance-timer touches in training" in playable)

# --------------------------------------------------------------- pose fix --
pose = read("Unity3D/Assets/Scripts/Runtime/TrainingRunPoseFix.cs")
for token in [
    "lateralNow * (1f - 0.6f * amount)",
    "Mathf.Lerp(90f, 20f, amount)",
    "Mathf.Lerp(8f, 15f, sprintAmount)",
    "Mathf.Lerp(90f, 15f, amount)",
    "Quaternion.AngleAxis(-excessLean, side)",
    "Quaternion.FromToRotation(",
    "HumanBodyBones.LeftUpperLeg",
    "HumanBodyBones.RightUpperLeg",
    "Player.IsActionActive",
]:
    check(f"pose fix implements {token}", token in pose)
check("pose fix never writes elbows (elbow flex untouched)",
      "elbow.rotation" not in pose)

# ------------------------------------------------------------ cycle + UI ---
mode = read("Unity3D/Assets/Scripts/Runtime/TrainingModeController.cs")
for token in [
    "MeasurementMode", "TF_TRAINING_MEASURE", "results.json",
    "CommandMoveTo", "CommandReceive", "CommandDribbleTo", "CommandShootAt",
    "CommandStop", "PlayableSpeedMode.Sprint", "PlayableSpeedMode.Run",
    '"PAUSE"', '"СНАЧАЛА"', "Time.timeScale",
    "DribbleStraightEnd", "DribbleTurnEnd", "ShootTarget",
]:
    check(f"training cycle/UI implements {token}", token in mode)
check("CMU straight mode replaces the legacy cycle in training",
      "CmuStraightMode" in mode and "Phase.CmuDribbleStraight" in mode
      and "CmuMeasureDribbleSeconds" in mode
      and "ResetCmuLaneRun" in mode)
check("CMU measurement records lean/slip/root travel",
      all(token in mode for token in [
          "LeanMean", "LeanMax", "SlipMeanMps", "SlipMaxMps", "RootTravel"]))
check("CMU measurement captures side stills",
      "CaptureCmuStill" in mode and '"stills"' in mode)
check("training UI has exactly two buttons",
      mode.count("GUI.Button(") == 2,
      f"found {mode.count('GUI.Button(')}")

# ------------------------------------------------------------- scene/APK ---
scene_builder = read("Unity3D/Assets/Editor/TrainingSceneBuilder.cs")
for token in [
    "BuildTrainingScene",
    "Assets/Scenes/Training.unity",
    "BuildReferencePlayableController(",
    "ReferenceTrainingControllerPath",
    "PrepareKayKit(animator.avatar)",
    "MeasuredSprintClipSpeed = 0f",
    "StepLockedDribbleEnabled = false",
    "CmuRootMotionDribbleEnabled = true",
    "CmuNativeSpeed = 3.606f",
    "CmuRunClipBuilder.PrepareCmuRunClip()",
    "CmuRunMotionDriver",
    "animator.applyRootMotion = true",
    "mode.CmuStraightMode = true",
    "RunTrainingMeasurement",
    "diagnostics/training-mode/results.json",
    "TrainingModeController",
]:
    check(f"training scene builder implements {token}", token in scene_builder)

# ------------------------------------------------------------- CMU mocap --
for token in [
    "public bool CmuRootMotionDribbleEnabled;",
    "public float CmuNativeSpeed = 3.606f;",
    "OnCmuStepContact",
    "OnCmuAnimatorMove",
    "TryCmuContact",
    "CmuRightContactNormalized = 0.0941f",
    "CmuLeftContactNormalized = 0.6000f",
    "CmuTorsoLeanMean",
    "CmuStanceSlipMeanMps",
    "CMU training dribble: touches come only from the clip's",
]:
    check(f"CMU dribble implements {token}", token in playable)
check("legacy/step-locked touches stay (disabled in training scene)",
      "TryTrainingStepTouch" in playable
      and "StepLockedDribbleEnabled = false" in scene_builder)
check("training pose fix not added (mocap pose measured as captured)",
      "AddComponent<TrainingRunPoseFix>" not in scene_builder)

driver = read("Unity3D/Assets/Scripts/Runtime/CmuRunMotionDriver.cs")
for token in ["OnAnimatorMove", "OnCmuStepContact", "GetComponent<Animator>()"]:
    check(f"CMU motion driver forwards {token}", token in driver)

clip_builder = read("Unity3D/Assets/Editor/CmuRunClipBuilder.cs")
for token in [
    "CmuRunStraight.fbx",
    "RightContactTime = 8f / 120f",
    "LeftContactTime = 51f / 120f",
    "OnCmuStepContact",
    "keepOriginalPositionXZ = false",
    "keepOriginalPositionY = false",
    "loopBlend = true",
]:
    check(f"CMU clip builder implements {token}", token in clip_builder)

fbx_path = ROOT / "Unity3D/Assets/Art/CmuRun/CmuRunStraight.fbx"
check("CMU FBX segment present (Unity has no BVH importer)",
      fbx_path.exists() and fbx_path.stat().st_size > 10000, str(fbx_path))
bvh_path = ROOT / "scripts/mocap/CmuRunStraight.bvh"
check("CMU BVH provenance segment present outside Assets",
      bvh_path.exists(), str(bvh_path))
if bvh_path.exists():
    bvh = bvh_path.read_text(encoding="utf-8", errors="ignore")
    check("CMU BVH is the 86-frame straight segment",
          "Frames: 86" in bvh and "ROOT Hips" in bvh and "LeftUpLeg" in bvh)
converter = read("scripts/mocap/bvh_to_fbx.py")
check("BVH->FBX conversion script recorded",
      "import_anim.bvh" in converter and "export_scene.fbx" in converter)
source_txt = read("Unity3D/Assets/Art/CmuRun/SOURCE.txt")
check("CMU license/citation recorded",
      "mocap.cs.cmu.edu" in source_txt and "NSF EIA-0196217" in source_txt)
analysis_path = ROOT / "Unity3D/Assets/Art/CmuRun/analysis.json"
check("CMU segment analysis present", analysis_path.exists(), str(analysis_path))
if analysis_path.exists():
    import json as _json
    analysis = _json.loads(analysis_path.read_text(encoding="utf-8"))
    check("CMU native speed is 3.606 m/s",
          abs(float(analysis["native_speed_mps"]) - 3.606) < 0.01,
          str(analysis.get("native_speed_mps")))
    contacts = analysis.get("contacts", [])
    check("CMU contact frames recorded (R8/L51)",
          [(c["foot"], c["segment_frame"]) for c in contacts] ==
          [("Right", 8), ("Left", 51)], str(contacts))

builder = read("Unity3D/Assets/Editor/UnityPrototypeBuilder.cs")
check("APK builds training scene first, match scene second",
      "scenes = new[] { TrainingSceneBuilder.ScenePath, ScenePath }" in builder)
check("BuildAndroid builds the training scene",
      "TrainingSceneBuilder.BuildTrainingScene();" in builder)

workflow = read(".github/workflows/build-unity3d-apk.yml")
check("CI validates training mode", "test_training_mode.py" in workflow)
check("CI measures training dribble in the same single run",
      "RunTrainingMeasurement" in workflow and "TF_TRAINING_MEASURE" not in workflow)
check("CI surfaces CMU lean/slip and uploads training evidence",
      "LeanMean" in workflow and "SlipMeanMps" in workflow
      and "TrainingMode-CmuDribble" in workflow)
runner = read("Unity3D/Assets/Scripts/Runtime/PlayableFootballerScenarioRunner.cs")
check("scenario detail surfaces foot-ball touch metrics (legacy before)",
      "MeanTouchFootBallDistance" in runner and "MaxFootBallDistanceDuringDribble" in runner)
check("exactly one APK-producing step remains",
      workflow.count("androidExportType") == 1
      and workflow.count("UnityPrototypeBuilder.BuildAndroid") == 1)

print()
if failures:
    print(f"FAIL: {len(failures)} check(s) failed")
    sys.exit(1)
print("PASS: training mode validation")
