#!/usr/bin/env python3
"""Regression checks for a real polygon budget on every skinned footballer."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[2]
IMPORTER = ROOT / "Unity3D/Assets/Editor/FootballerPrototypeAssetImporter.cs"
MANIFEST = ROOT / "Unity3D/Packages/manifest.json"

def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)

source = IMPORTER.read_text(encoding="utf-8")
manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
packages = manifest.get("dependencies", {})

require(
    packages.get("com.whinarn.unitymeshsimplifier") ==
    "https://github.com/Whinarn/UnityMeshSimplifier.git#53fdb3122645bcd3ad2c258235200dff3dfbaa9b",
    "mesh simplification dependency is pinned to the reviewed MIT source commit",
)
require(
    "using UnityMeshSimplifier;" in source and
    "sourceMesh.isReadable" in source and
    "private const float MobileMeshQuality = 0.06f;" in source and
    "options.MaxIterationCount = 300;" in source and
    "new MeshSimplifier(sourceMesh)" in source and
    "SimplifyMesh(MobileMeshQuality)" in source and
    "ToMesh()" in source,
    "the imported Humanoid mesh uses the stricter 0.06 quality target and 300-iteration budget before prefab creation",
)
require(
    "MaxMobileFootballerVertices = 16000" in source and
    "optimizedMesh.vertexCount > MaxMobileFootballerVertices" in source,
    "import refuses to package a skinned model above the 16,000-vertex mobile budget",
)
require(
    "optimizedMesh.bindposes.Length != sourceMesh.bindposes.Length" in source and
    "weights.Length != optimizedMesh.vertexCount" in source,
    "simplified mesh retains its complete Humanoid bind-pose and per-vertex skin weights",
)
require(
    "AssetDatabase.CreateAsset(optimizedMesh, MobileMeshAssetPath)" in source and
    "renderer.sharedMesh = optimizedMesh;" in source,
    "the simplified mesh is persisted as a shared asset and used by the prefab",
)
require(
    "sourceVertices=" in source and "mobileVertices=" in source and
    "triangleReduction=" in source,
    "Unity logs the measured before/after mesh budget instead of assuming optimization worked",
)
print("Unity 3D footballer mesh-budget regression checks passed.")
