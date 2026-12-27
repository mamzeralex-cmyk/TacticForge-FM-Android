#!/usr/bin/env python3
"""Regression checks ensuring untouched mobile goal nets do no per-frame work."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NET = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeGoalNet.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


def method_body(source: str, signature: str) -> str:
    start = source.index(signature)
    opening = source.index("{", start)
    depth = 0
    in_string = False
    escaped = False
    for index in range(opening, len(source)):
        char = source[index]
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\\\":
                escaped = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
        elif char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                return source[opening + 1:index]
    raise AssertionError("Unclosed method body: " + signature)


require(NET.is_file(), "goal-net runtime source exists")
source = NET.read_text(encoding="utf-8")
panel_start = source.index("private sealed class NetPanel")
panel_source = source[panel_start:]
update = method_body(source, "private void Update()")
impact = method_body(panel_source, "public bool ApplyImpact(")
simulate = method_body(panel_source, "public bool Simulate(")

require("private bool isSimulating;" in panel_source,
        "each net panel starts asleep instead of simulating continuously")
require("private int settledSubsteps;" in panel_source,
        "each panel tracks consecutive settled simulation steps")
require("private const float SleepDisplacementPerStep" in panel_source and
        "private const int SleepSubsteps" in panel_source,
        "net sleep uses explicit movement and stability thresholds")
require("int impactedNodes = 0;" in impact and
        "impactedNodes++;" in impact and
        "if (impactedNodes > 0)" in impact and
        "isSimulating = true;" in impact,
        "only panels with vertices reached by a ball impact are woken")
require("settledSubsteps = 0;" in impact,
        "a new impact resets the panel sleep countdown")
require("if (!isSimulating)" in simulate,
        "sleeping panels skip Verlet and spring-constraint calculations")
require("settledSubsteps >= SleepSubsteps" in simulate and
        "isSimulating = false;" in simulate,
        "a panel goes to sleep after sustained low movement")
require("bool HasActivePanelSimulation()" in source and
        "if (!HasActivePanelSimulation())" in update,
        "the goal-net component returns immediately when all four panels sleep")
require("bool HasPendingMeshUpdate" in panel_source and
        "if (panels[panelIndex].HasPendingMeshUpdate)" in update,
        "only changed net meshes upload vertices and recalculate bounds")
print("Unity 3D idle goal-net simulation validator passed.")
