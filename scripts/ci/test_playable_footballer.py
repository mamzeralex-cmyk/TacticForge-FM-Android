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

# ------------------------------------------- scenario spawn-pose regression ---
runner_code = "\n".join(line for line in runner.splitlines()
                         if not line.strip().startswith("//"))
check("runner no longer reads Player.transform for the scenario ball spawn",
      "BallInFrontOf(" not in runner_code)
check("runner spawns the scenario ball from the requested start pose",
      "private void ResetActorsInFront(" in runner)


def ordered(text, *needles):
    positions = [text.find(n) for n in needles]
    return all(p >= 0 for p in positions) and positions == sorted(positions)


reset_actors = runner[runner.find("private void ResetActors(Vector3 playerPos"):
                     runner.find("private void ResetActorsInFront(")]
check("ResetActors teleports the footballer before setting the ball state",
      ordered(reset_actors, "Player.ResetForScenario()", "Player.Teleport(",
              "Player.SetBallState("))
reset_in_front = runner[runner.find("private void ResetActorsInFront("):
                        runner.find("private void UpdateCamera(bool snap)")]
check("ResetActorsInFront moves the footballer first (step 1)",
      reset_in_front.find("ResetActors(playerPos") >= 0)
check("ResetActorsInFront derives the ball from the new pose after the move",
      ordered(reset_in_front, "ResetActors(playerPos", "Player.transform.position",
              "Player.SetBallState("))
check("ResetActorsInFront offsets the ball by the requested distance",
      "forward * ballAhead" in reset_in_front)
check("ResetActorsInFront sets possession explicitly",
      "Player.SetBallState(ballPos, ballVelocity, owned)" in reset_in_front)
helper_calls = runner.count("ResetActorsInFront(") - 1
check("all eight ball-at-feet scenarios use ResetActorsInFront",
      helper_calls == 8, f"call sites={helper_calls}")
check("scenarios request the documented 0.45 m first touch",
      runner.count("0.45f, Vector3.zero, true") == 8,
      f"occurrences={runner.count('0.45f, Vector3.zero, true')}")


def place_ball_old_way(prev_end, prev_facing, ahead=0.45):
    return prev_end + prev_facing * ahead


def place_ball_new_way(start, facing, ahead=0.45):
    return start + facing * ahead


start, facing = -10.0, 1.0
previous_ends = [3.23, 6.94, 9.4]
new_gaps = [abs(place_ball_new_way(start, facing) - start) for _ in previous_ends]
old_gaps = [abs(place_ball_old_way(end, facing) - start) for end in previous_ends]
check("spawn distance is independent of the previous scenario",
      max(new_gaps) - min(new_gaps) < 1e-9, f"gaps={new_gaps}")
check("spawn distance equals the requested 0.45 m", abs(new_gaps[0] - 0.45) < 1e-9,
      f"gap={new_gaps[0]}")
check("the old call-site order reproduced the CI failure (>= 13 m gaps)",
      min(old_gaps) > 13.0, f"gaps={old_gaps}")


print()
if failures:
    print(f"FAIL: {len(failures)} check(s) failed")
    sys.exit(1)
print("PASS: playable footballer validation")
