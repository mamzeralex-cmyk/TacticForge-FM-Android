#!/usr/bin/env python3
"""Validate the playable reference footballer: model budget, required clips,
runtime controller systems, scenario test scene and CI wiring.

Run: python3 scripts/ci/test_playable_footballer.py
Exits non-zero on the first failing group and prints every failure found.
"""
import json
import struct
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


# ---------------------------------------------------------------- model ---
glb_path = ROOT / "Unity3D/Assets/Art/FootballerReference/Source/FootballerReference.glb"
check("GLB source present", glb_path.exists(), str(glb_path))
if glb_path.exists():
    data = glb_path.read_bytes()
    header_len = struct.unpack("<I", data[12:16])[0]
    gltf = json.loads(data[20:20 + header_len])
    anim_names = [a.get("name", "") for a in gltf.get("animations", [])]
    required = [
        "Idle", "Walk", "Run", "Walk backwards", "Strafe left", "Strafe right",
        "Shoot (football)", "Pass (straight)", "Receive ball (inside foot)",
        "Header", "Jumping header", "Chest control", "Slide tackle",
        "Standing tackle", "Jump start", "Jump land",
    ]
    missing = [n for n in required if n not in anim_names]
    check("required playable clips embedded", not missing, f"missing: {missing}")
    turns = [n for n in anim_names if n.startswith("Turn ")]
    check("turn clips embedded (45/90/180)", len(turns) >= 6, f"found: {turns}")
    joints = len(gltf.get("skins", [{}])[0].get("joints", []))
    check("69-joint Humanoid rig", joints == 69, f"joints={joints}")
    materials = len(gltf.get("materials", []))
    check("20 materials", materials == 20, f"materials={materials}")
    triangles = 0
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            triangles += gltf["accessors"][prim["indices"]]["count"] // 3
    check(
        "medium triangle budget (<=60000)",
        30000 <= triangles <= 60000,
        f"triangles={triangles}",
    )
    print(f"       model: triangles={triangles}, joints={joints}, "
          f"materials={materials}, clips={len(anim_names)}")

fbx_path = ROOT / "Unity3D/Assets/Art/FootballerReference/FootballerReference.fbx"
check("FBX game asset present", fbx_path.exists() and fbx_path.stat().st_size > 1_000_000,
      f"size={fbx_path.stat().st_size if fbx_path.exists() else 0}")

# ---------------------------------------------------------------- code ----
controller = read("Unity3D/Assets/Scripts/Runtime/PlayableFootballerController.cs")
for token in [
    "CommandPassTo", "CommandShootAt", "CommandReceive", "CommandDribbleTo",
    "ApplyDribbleTouch", "PredictInterceptPoint", "DecideAndExecute",
    "ComputeRoleHome", "LaunchGroundPass", "LaunchShot", "LaunchCross",
    "MoveX", "MoveZ", "EstimatedFootSlipRatio",
]:
    check(f"controller implements {token}", token in controller)

runner = read("Unity3D/Assets/Scripts/Runtime/PlayableFootballerScenarioRunner.cs")
for token in [
    "ScenarioReceiveAndTurn", "ScenarioTurnWithBall", "ScenarioDribbleAtSpeed",
    "ScenarioChangeDirection", "ScenarioBeatObstacle", "ScenarioPassToTarget",
    "ScenarioOneTwoReturn", "ScenarioSprintOntoBall", "ScenarioShootAtGoal",
    "results.json", "CaptureFrame",
]:
    check(f"scenario runner implements {token}", token in runner)

builder = read("Unity3D/Assets/Editor/PlayableFootballerTestBuilder.cs")
for token in ["RunPlayableScenarioTests", "PlayableFootballerTest.unity",
              "CalibrateModel", "EnterPlaymode"]:
    check(f"test builder implements {token}", token in builder)

importer = read("Unity3D/Assets/Editor/FootballerPrototypeAssetImporter.cs")
for token in ["ConfigureReferenceClipAnimations", "FootballerReferencePlayable",
              "FreeformCartesian2D", "BuildReferencePlayableController"]:
    check(f"importer implements {token}", token in importer)

match_controller = read("Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs")
check("match agent feeds directional blend",
      "MoveXParameter" in match_controller and "hasDirectionalBlend" in match_controller)

workflow = read(".github/workflows/build-unity3d-apk.yml")
check("CI playable check wired in the single build job (no separate APK builds)",
      "RunPlayableScenarioTests" in workflow
      and "RenderDemoStills" in workflow
      and workflow.count("androidExportType") == 1
      and workflow.count("UnityPrototypeBuilder.BuildAndroid") == 1)
check("CI validates playable systems", "test_playable_footballer.py" in workflow)

analysis = ROOT / "diagnostics/footballer-reference/animation-library-analysis.csv"
check("animation library analysis present", analysis.exists())
if analysis.exists():
    rows = analysis.read_text(encoding="utf-8").splitlines()
    check("all 288 clips analysed", len(rows) >= 289, f"rows={len(rows) - 1}")

print()
if failures:
    print(f"FAIL: {len(failures)} check(s) failed")
    sys.exit(1)
print("PASS: playable footballer validation")
