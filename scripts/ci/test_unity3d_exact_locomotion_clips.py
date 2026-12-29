#!/usr/bin/env python3
"""Exact-name locomotion clip selection.

Substring matching in FootballerLocomotionAnimationImporter previously bound
stylized poses (Idle_arms_folded_waiting, Walk_carrying) because FirstOrDefault
follows AssetDatabase.FindAssets order, not intent. The importer must bind the
four required clips by exact name and fail the build when any is missing.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerLocomotionAnimationImporter.cs"
LOCOMOTION_DIR = ROOT / "Unity3D/Assets/Art/FootballerAnimations/Locomotion"

KINEMIQ_REQUIRED = ("Idle_relaxed", "Walk_forwards", "Run_jog_forwards", "Run_sprint")
KAYKIT_REQUIRED = ("Running_A", "Running_B")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


importer = IMPORTER.read_text(encoding="utf-8")

for name in KINEMIQ_REQUIRED:
    require('FindExactClip(clips, "' + name + '")' in importer,
            "exact locomotion clip required by name: " + name)
for name in KAYKIT_REQUIRED:
    require('FindExactClip(kaykitClips, "' + name + '")' in importer,
            "exact KayKit locomotion clip required by name: " + name)
require("Rig_Medium_MovementBasic.fbx" in importer and "PrepareKayKitAvatar" in importer,
        "KayKit Rig_Medium FBX imported through its own Humanoid Avatar")

require("string.Equals(candidate.Clip.name, exactName" in importer and
        "StringComparison.OrdinalIgnoreCase" in importer,
        "clips match by exact clip or file name through case-insensitive equality only")

require("FindClip(clips," not in importer and "SearchName" not in importer,
        "substring clip search removed from the importer")
for token in ('"idle"', '"stand"', '"walk"', '"jog"', '"fast run"', '"sprint"'):
    require(token not in importer,
            "loose substring token no longer used for clip selection: " + token)

require("walk = run" not in importer and "sprint = run" not in importer,
        "no silent substitution of walk/sprint with the run clip")

require("throw new InvalidOperationException" in importer and
        "missing required exact clips" in importer,
        "missing required clip fails the build instead of shipping a substitute pose")

require("Humanoid locomotion blend tree created. " in importer and
        '"Idle=" + idle.name' in importer and
        '"; Walk=" + walk.name' in importer and
        '"; Run=" + run.name' in importer and
        '"; Sprint=" + sprint.name' in importer,
        "build log reports the exact clips bound into the blend tree")

require("locomotion.AddChild(idle, 0.00f)" in importer and
        "locomotion.AddChild(walk, 0.22f)" in importer and
        "locomotion.AddChild(run, 0.62f)" in importer and
        "locomotion.AddChild(sprint, 1.00f)" in importer,
        "blend thresholds unchanged (0.00/0.22/0.62/1.00)")

fbx_names = {p.stem.lower() for p in LOCOMOTION_DIR.glob("*.fbx")} \
    if LOCOMOTION_DIR.is_dir() else set()
if fbx_names:
    for name in KINEMIQ_REQUIRED:
        require(name.lower() in fbx_names,
                "downloaded locomotion pack contains exact FBX: " + name + ".fbx")
else:
    print("SKIP: locomotion FBX folder not downloaded; "
          "exact-name presence is enforced at build time by the importer")

kaykit_fbx = ROOT / "Unity3D/Assets/Art/KayKitMovement/Rig_Medium_MovementBasic.fbx"
require(kaykit_fbx.is_file(),
        "KayKit Rig_Medium Movement Basic FBX present in repository")
