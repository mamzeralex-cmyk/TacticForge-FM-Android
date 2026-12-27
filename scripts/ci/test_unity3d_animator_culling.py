#!/usr/bin/env python3
"""Regression checks for complete culling of invisible footballer animation."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerPrototypeAssetImporter.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


controller = CONTROLLER.read_text(encoding="utf-8")
importer = IMPORTER.read_text(encoding="utf-8")

require(
    "animator.cullingMode = AnimatorCullingMode.CullCompletely;" in controller,
    "runtime footballer Animators stop evaluation when their renderers are invisible",
)
require(
    "animator.cullingMode = AnimatorCullingMode.CullCompletely;" in importer,
    "generated Humanoid prefab stores complete offscreen Animator culling",
)
require(
    "skinnedRenderer.updateWhenOffscreen = false;" in controller,
    "offscreen SkinnedMeshRenderer bounds do not force skinning updates",
)
require(
    "animator.applyRootMotion = false;" in controller and
    "animator.applyRootMotion = false;" in importer,
    "physics remains the only source of player translation while Animator culling changes",
)
require(
    "AnimatorCullingMode.AlwaysAnimate" not in controller + importer and
    "AnimatorCullingMode.CullUpdateTransforms" not in controller + importer,
    "no legacy always/partial offscreen animation mode remains in player setup",
)

print("Unity 3D offscreen Animator culling checks passed.")
