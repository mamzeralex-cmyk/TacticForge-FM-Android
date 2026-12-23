#!/usr/bin/env python3
"""Static guardrails for the Unity 3D match-state/restart implementation.

This does not replace a Unity play-mode test. The Unity Android build remains
the compile/integration gate; these checks catch missing state transitions and
the most important restart-law regressions before that build starts.
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
source = SOURCE.read_text(encoding="utf-8")

def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)

def brace_balance(text: str):
    state = "code"
    depth = 0
    minimum = 0
    i = 0
    while i < len(text):
        char = text[i]
        nxt = text[i + 1] if i + 1 < len(text) else ""
        if state == "code":
            if char == "/" and nxt == "/":
                state = "line"
                i += 1
            elif char == "/" and nxt == "*":
                state = "block"
                i += 1
            elif char == '"':
                state = "string"
            elif char == "'":
                state = "char"
            elif char == "{":
                depth += 1
            elif char == "}":
                depth -= 1
                minimum = min(minimum, depth)
        elif state == "line":
            if char == "\n":
                state = "code"
        elif state == "block":
            if char == "*" and nxt == "/":
                state = "code"
                i += 1
        else:
            if char == "\\":
                i += 1
            elif (state == "string" and char == '"') or (state == "char" and char == "'"):
                state = "code"
        i += 1
    return depth, minimum, state

depth, minimum, state = brace_balance(source)
require((depth, minimum, state) == (0, 0, "code"), "C# braces and string/comment delimiters are balanced")

require("enum OutOfPlayRestartType" in source and all(
    value in source for value in ("ThrowIn", "CornerKick", "GoalKick")
), "throw-in, corner and goal-kick restart types exist")
require("lastTouchHomeTeam = attackingHome;" in source, "pass release records the last-touch team")
require("lastTouchHomeTeam = activeShotHomeTeam;" in source, "shot release records the last-touch team")
require("lastTouchHomeTeam = !activeShotHomeTeam;" in source, "goalkeeper contact updates the last-touch team")
require("TryHandleBallOutOfPlay(previousPhysicsBallPosition, currentPosition);" in source,
        "physics step checks complete ball exits")
require("StopAllCoroutines();" in source and "shotInProgress = false;" in source,
        "dead-ball transition cancels old action coroutines and stale shot state")
require("taker.BeginThrowInPose(aimDirection, 0.72f);" in source and
        "ballBody.linearVelocity = aimDirection * 7.4f + Vector3.up * 4.65f;" in source,
        "throw-in uses a two-arm pose and a physical ball release")
require("SetRestartTarget(takerPosition);" in source,
        "restart taker can approach touchline and corner positions")
require("ballBody == null || deadBallRestartInProgress" in source,
        "out-of-play detector does not discard kinematic controlled-ball exits")

movement = source.split("private void UpdateTacticalMovement()", 1)[1].split(
    "private void UpdateTeamTacticalTargets()", 1
)[0]
require(movement.find("UpdateTeamTacticalTargets(") < movement.find("UpdateLooseBallRecovery();"),
        "loose-ball chase targets are applied after team-shape targets")
require("if (!deadBallRestartInProgress && Time.time >= nextTacticalDecisionTime)" in source,
        "normal tactical decisions do not overwrite restart setup")

def restart_for_exit(side_exit: bool, goal_exit: bool, z: float, last_touch_home: bool):
    if side_exit and not goal_exit:
        return "ThrowIn", not last_touch_home
    defending_home = z < 0
    last_touch_was_defender = last_touch_home == defending_home
    if last_touch_was_defender:
        return "CornerKick", not defending_home
    return "GoalKick", defending_home

cases = [
    ((True, False, 10.0, True), ("ThrowIn", False)),
    ((False, True, 52.6, False), ("CornerKick", True)),
    ((False, True, -52.6, True), ("CornerKick", False)),
    ((False, True, 52.6, True), ("GoalKick", False)),
    ((False, True, -52.6, False), ("GoalKick", True)),
]
for args, expected in cases:
    require(restart_for_exit(*args) == expected, "restart decision case " + str(args))

print("All Unity 3D restart guardrails passed. Unity build is still required for C# compilation.")
