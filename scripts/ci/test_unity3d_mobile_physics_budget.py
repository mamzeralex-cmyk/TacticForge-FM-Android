#!/usr/bin/env python3
"""Regression checks for a mobile-safe 30 FPS physics update budget."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"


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


require(CONTROLLER.is_file(), "3D match controller exists")
source = CONTROLLER.read_text(encoding="utf-8")
awake = method_body(source, "private void Awake()")
destroy = method_body(source, "private void OnDestroy()")
speed = method_body(source, "private void SetMatchSpeed(")
player = method_body(source, "private PrototypeFootballerAgent CreatePlayer(")
ball = method_body(source, "private void BuildBall()")

require("private const float MobileMatchFixedDeltaTime = 0.02f;" in source,
        "mobile match physics uses the validated 0.02-second (50 Hz) fixed step")
require("if (Time.fixedDeltaTime < 0.015f || Time.fixedDeltaTime > 0.025f)" in source,
        "configured mobile timestep remains inside the runtime ball-physics validation range")
require("private const float MobileMaximumAllowedDeltaTime = 0.10f;" in source,
        "physics catch-up is capped at 0.10 seconds during slow frames")
require("originalFixedDeltaTime = Time.fixedDeltaTime;" in awake and
        "originalMaximumDeltaTime = Time.maximumDeltaTime;" in awake,
        "the controller stores the project-wide time settings before changing them")
require("matchBaseFixedDeltaTime = MobileMatchFixedDeltaTime;" in awake and
        "Time.fixedDeltaTime = matchBaseFixedDeltaTime;" in awake and
        "Time.maximumDeltaTime = MobileMaximumAllowedDeltaTime;" in awake,
        "the mobile physics budget is applied before the match starts")
require("Time.fixedDeltaTime = originalFixedDeltaTime;" in destroy and
        "Time.maximumDeltaTime = originalMaximumDeltaTime;" in destroy,
        "original global physics timing is restored when the match scene closes")
require("Time.fixedDeltaTime = matchBaseFixedDeltaTime;" in speed and
        "Time.fixedDeltaTime =" not in speed.replace(
            "Time.fixedDeltaTime = matchBaseFixedDeltaTime;", ""),
        "fast-forward changes time scale without enlarging the physics step")
require("playerBody.interpolation = RigidbodyInterpolation.Interpolate;" in player and
        "playerBody.solverIterations = 4;" in player and
        "playerBody.solverVelocityIterations = 1;" in player,
        "player interpolation and low-cost 4/1 solver budget remain intact")
require("ballBody.interpolation = RigidbodyInterpolation.Interpolate;" in ball and
        "ballBody.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;" in ball and
        "ballBody.solverIterations = 10;" in ball and
        "ballBody.solverVelocityIterations = 4;" in ball,
        "the ball retains interpolation, continuous collision and its higher-accuracy solver")
print("Unity 3D mobile physics budget validator passed.")
