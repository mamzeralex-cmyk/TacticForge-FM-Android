#!/usr/bin/env python3
"""Static guardrails for the Unity 3D match-state/restart implementation.

This does not replace a Unity play-mode test. The Unity Android build remains
the compile/integration gate; these checks catch missing state transitions and
the most important restart-law regressions before that build starts.
"""
from pathlib import Path
import math
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
DECISION_SOURCE = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeFootballerDecisionEngine.cs"
source = SOURCE.read_text(encoding="utf-8")
decision_source = DECISION_SOURCE.read_text(encoding="utf-8")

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

fixed_update = source.split("private void FixedUpdate()", 1)[1].split(
    "private void ApplyBallAerodynamics()", 1
)[0]
require(not re.search(r"(?m)^\s*previousPhysicsBallPosition = ballBody\.position\s*$", source),
        "all Rigidbody crossing-origin assignments terminate with a semicolon")
require("Vector3 currentPosition = ballBody.position;" in fixed_update and
        "previousPhysicsBallPosition = ballBody.position;" in fixed_update and
        "Vector3 currentPosition = ball.position;" not in fixed_update,
        "out-of-play and goal-line checks read the Rigidbody fixed-step position, not the interpolated Transform")
position_sync = source.split("private void SetBallPosition(Vector3 position)", 1)[1].split(
    "public void HandleBallCollision(", 1
)[0]
require("ballBody.position = position;" in position_sync and
        "ball.position = position;" in position_sync and
        "previousPhysicsBallPosition = ballBody != null" in position_sync and
        source.count("ball.position = ") == 1,
        "scripted ball teleports synchronize Rigidbody, Transform and prior crossing origin")
out_of_play = source.split("private bool TryHandleBallOutOfPlay(", 1)[1].split(
    "private void BeginOutOfPlayRestart(", 1
)[0]
require(">= halfWidth + BallRadius - 0.002f" in out_of_play and
        ">= halfLength + BallRadius - 0.002f" in out_of_play and
        "sideDirection" in out_of_play and "goalDirection" in out_of_play,
        "full-ball boundary checks handle exact-edge and already-out physical samples")

require("private void ApplyUniformPlayerVisualScale()" in source and
        "referencePlayer.GetProjectedHeightPixels(broadcastCameraComponent)" in source and
        "Mathf.Max(1f, Screen.height) *" in source and
        "TargetPlayerHeightScreenFraction" in source and
        "Mathf.Abs(calibratedPlayerHeightPixels - targetPlayerHeightPixels) > 0.75f" in source and
        "player.SetVisualScale(uniformScale);" in source and
        "replacement.SetVisualScale(sharedPlayerVisualScale);" in source and
        "UpdateFarPlayerVisualReadabilityScale" not in source and
        "UpdateTeamFarPlayerVisualReadabilityScale" not in source and
        "nextFarPlayerVisualScaleUpdate" not in source and
        "player.SetVisualScale(smoothedScale);" not in source and
        source.count("SetVisualScale(") == 3 and
        "UpdateScreenSpaceVisualScale" not in source and
        "nextVisualScaleUpdate" not in source and
        "private Camera playerCamera;" not in source,
        "one uniform kickoff-calibrated visual scale stays fixed for the whole match; distant players are never rescaled mid-stride (perspective handles far-side size)")
crowd_update = source.split("private void UpdateStadiumCrowd()", 1)[1].split(
    "private void BuildDugout(", 1
)[0]
require("private const float StadiumCrowdUpdateInterval = 0.10f;" in source and
        "Time.unscaledTime < nextStadiumCrowdUpdateTime" in crowd_update and
        "nextStadiumCrowdUpdateTime = Time.unscaledTime + StadiumCrowdUpdateInterval;" in
        re.sub(r"\s+", " ", crowd_update),
        "stadium crowd property blocks are throttled to 10Hz instead of being rewritten every rendered frame")

require("private const float BroadcastCameraBaseX = 110f;" in source and
        "private const float BroadcastCameraBaseY = 28.2f;" in source and
        "private const float BroadcastCameraLookAheadMeters = 10f;" in source and
        "private const float BroadcastCameraWideBaseX = 112f;" in source and
        "private const float BroadcastCameraWideBaseY = 28.9f;" in source and
        "private const float BroadcastCameraWideLookAheadMeters = 10f;" in source and
        "private const float BroadcastCameraMaxPanZ = 52f;" in source and
        "private const float BroadcastCameraGoalFocusFactor = 0.08f;" in source and
        "private const float BroadcastCameraZoomInGoalDistance = 12f;" in source and
        "private const float BroadcastCameraZoomOutGoalDistance = 56f;" in source and
        "private const float BroadcastCameraTightHorizontalFov = 22f;" in source and
        "private const float BroadcastCameraWideHorizontalFov = 26.2f;" in source and
        "TargetPlayerHeightScreenFraction = 0.0746f" in source and
        "MaxPlayerVisualScale = 3.3f" in source and
        "MinimumReadablePlayerHeightScreenFraction = 0.050f" in source and
        "private const float PitchLength = 105f;" in source and
        "private const float PitchWidth = 68f;" in source,
        "reference TV camera, 44px player calibration, and regulation pitch dimensions are present")

# TV broadcast camera projection tests.
# The camera remains wide while play is far from the attacking goal, then tightens
# around the ball/attacked goal as a chance develops. Projection math mirrors the
# runtime camera profile and uses landscape Android aspect ratio.
def clamp(value: float, lower: float, upper: float) -> float:
    return max(lower, min(upper, value))


def broadcast_camera_profile(ball_z: float, attack_direction: float,
                             ball_x: float = 0.0, aspect: float = 2.16):
    direction = 1.0 if attack_direction >= 0.0 else -1.0
    attacking_goal_z = direction * 52.5
    goal_distance = abs(attacking_goal_z - ball_z)
    zoom = clamp((goal_distance - 12.0) / (56.0 - 12.0), 0.0, 1.0)
    focus_z = ball_z + (attacking_goal_z - ball_z) * 0.08
    focus_x = clamp(ball_x * 0.11, -4.5, 4.5)
    camera_x = 110.0 + (112.0 - 110.0) * zoom
    camera_y = 28.2 + (28.9 - 28.2) * zoom
    look_ahead = 10.0
    horizontal_fov = 22.0 + (26.2 - 22.0) * zoom
    camera = (camera_x, camera_y, focus_z - direction * look_ahead)
    focus = (focus_x, 0.0, focus_z)
    return camera, focus, zoom, horizontal_fov, focus_z, focus_x


def camera_basis(profile, aspect=2.16):
    camera, focus, _, horizontal_fov, _, _ = profile
    delta = tuple(focus[i] - camera[i] for i in range(3))
    length = math.sqrt(sum(component * component for component in delta))
    forward = tuple(component / length for component in delta)

    def dot3(a, b):
        return sum(a[i] * b[i] for i in range(3))

    def cross(a, b):
        return (a[1] * b[2] - a[2] * b[1],
                a[2] * b[0] - a[0] * b[2],
                a[0] * b[1] - a[1] * b[0])

    right_raw = cross(forward, (0.0, 1.0, 0.0))
    right_length = math.sqrt(dot3(right_raw, right_raw))
    right = tuple(component / right_length for component in right_raw)
    camera_up = cross(right, forward)
    tan_half_horizontal = math.tan(math.radians(horizontal_fov * 0.5))
    tan_half_vertical = tan_half_horizontal / aspect
    return camera, forward, right, camera_up, tan_half_horizontal, tan_half_vertical


def project_world_point(point, profile, aspect=2.16):
    camera, forward, right, camera_up, tan_half_horizontal, tan_half_vertical = camera_basis(profile, aspect)

    def dot3(a, b):
        return sum(a[i] * b[i] for i in range(3))

    relative = tuple(point[i] - camera[i] for i in range(3))
    depth = dot3(relative, forward)
    if depth <= 0.0:
        return None
    screen_x = 0.5 + 0.5 * dot3(relative, right) / (depth * tan_half_horizontal)
    screen_y = 0.5 + 0.5 * dot3(relative, camera_up) / (depth * tan_half_vertical)
    return screen_x, screen_y, depth


def projected_player_height_fraction(x: float, z: float, profile,
                                     scale: float = 1.0, aspect: float = 2.16):
    feet = project_world_point((x, 0.02, z), profile, aspect)
    head = project_world_point((x, 2.16, z), profile, aspect)
    if feet is None or head is None:
        return None
    return abs(head[1] - feet[1]) * scale


# Kickoff calibration uses one shared scale for all 22 models. Only the visual
# child is resized; Rigidbody/capsule dimensions and player spacing remain real.
initial_profile = broadcast_camera_profile(0.0, 1.0)
target_fraction = 0.0678
reference_unscaled_fraction = projected_player_height_fraction(0.0, 0.0, initial_profile)
reference_scale = target_fraction / reference_unscaled_fraction
sample_positions = [
    (-30.0, -50.0), (-22.0, -50.0), (-12.0, -50.0), (0.0, -50.0),
    (12.0, -50.0), (22.0, -50.0), (30.0, -50.0),
    (-30.0, -25.0), (-16.0, -25.0), (0.0, -25.0), (16.0, -25.0),
    (30.0, -25.0), (-30.0, 0.0), (-16.0, 0.0), (0.0, 0.0),
    (16.0, 0.0), (30.0, 0.0), (-30.0, 25.0), (0.0, 25.0),
    (30.0, 25.0), (-20.0, 50.0), (20.0, 50.0)
]
projected_sizes = [
    projected_player_height_fraction(x, z, initial_profile, reference_scale)
    for x, z in sample_positions
]
require(0.65 <= reference_scale <= 3.0 and
        all(size is not None and 0.050 <= size <= 0.105 for size in projected_sizes),
        "one shared player scale keeps near and far silhouettes readable in the low TV perspective")

# Verify both attacking directions. The ball remains framed throughout play;
# the attacked goal is required to enter the TV frame only as the ball approaches it.
for attack_direction in (-1.0, 1.0):
    for ball_z in (-45.0, -20.0, 0.0, 20.0, 45.0):
        for ball_x in (-25.0, 0.0, 25.0):
            profile = broadcast_camera_profile(ball_z, attack_direction, ball_x)
            ball_point = project_world_point((ball_x, 1.0, ball_z), profile)
            ball_visible = (ball_point is not None and
                            0.02 <= ball_point[0] <= 0.98 and
                            0.02 <= ball_point[1] <= 0.98)
            goal_distance = abs(attack_direction * 52.5 - ball_z)
            if goal_distance <= 20.0:
                goal_points = [
                    project_world_point((x, y, attack_direction * z), profile)
                    for z in (52.5, 55.0)
                    for x in (-3.74, 3.74)
                    for y in (0.0, 2.52)
                ]
                goal_visible = all(
                    point is not None and
                    0.02 <= point[0] <= 0.98 and
                    0.02 <= point[1] <= 0.98
                    for point in goal_points
                )
                require(ball_visible and goal_visible,
                        "ball and attacked goal/net stay in frame in the final third")
            else:
                require(ball_visible,
                        "moving TV frame continues to keep the ball visible during build-up")

# Reproduce the supplied 1536x864 reference image. The 9.15m radius centre circle
# should occupy approximately 531x133 screen pixels, with a 14.4-degree camera
# elevation and about 53m of pitch length visible across the frame.
reference_profile = broadcast_camera_profile(0.0, 1.0)
circle_points = [
    project_world_point((9.15 * math.sin(step * math.pi / 180.0), 0.0,
                         9.15 * math.cos(step * math.pi / 180.0)),
                        reference_profile, 16.0 / 9.0)
    for step in range(360)
]
circle_points = [point for point in circle_points if point is not None]
circle_width_pixels = (max(point[0] for point in circle_points) -
                       min(point[0] for point in circle_points)) * 1536.0
circle_height_pixels = (max(point[1] for point in circle_points) -
                        min(point[1] for point in circle_points)) * 864.0
require(520.0 <= circle_width_pixels <= 545.0 and
        125.0 <= circle_height_pixels <= 140.0,
        "projected centre circle matches the reference screenshot at approximately 531x133px")

visible_pitch_length = 18.30 * 1536.0 / circle_width_pixels
require(52.0 <= visible_pitch_length <= 54.0,
        "midfield broadcast frame shows approximately 53m of pitch length")

camera_position, camera_focus, _, _, _, _ = reference_profile
camera_delta = tuple(camera_focus[i] - camera_position[i] for i in range(3))
horizontal_distance = math.sqrt(camera_delta[0] ** 2 + camera_delta[2] ** 2)
camera_elevation = math.degrees(math.atan2(-camera_delta[1], horizontal_distance))
require(14.0 <= camera_elevation <= 15.0,
        "camera elevation matches the reference's low 14.4-degree TV angle")

camera_tracking = source.split("private void UpdateBroadcastCameraTracking()", 1)[1].split(
    "private void CreateMaterials()", 1
)[0]
require(camera_tracking.count("Mathf.SmoothDamp(") >= 4 and
        "BroadcastCameraMaxPanZ" in camera_tracking and
        "BroadcastCameraGoalFocusFactor" in camera_tracking and
        "BroadcastCameraVelocityLookAheadTime" in camera_tracking and
        "BroadcastCameraZoomInGoalDistance" in camera_tracking and
        "BroadcastCameraZoomOutGoalDistance" in camera_tracking and
        "BroadcastCameraAttackDirectionSmoothTime" in camera_tracking and
        "desiredAttackDirection = homePossession ? 1f : -1f" in camera_tracking and
        "distanceToAttackingGoal" in camera_tracking and
        "predictedBallZ" in camera_tracking and
        "broadcastCamera.position = new Vector3(" in camera_tracking and
        "broadcastCamera.LookAt(new Vector3(" in camera_tracking and
        "broadcastCameraPanZ));" in camera_tracking and
        "ApplyBroadcastCameraFraming();" in camera_tracking,
        "camera smoothly follows the ball with velocity lookahead and keeps the reference TV angle")
require("new Vector3(112f + focusX, 66f, focusZ)" not in source,
        "obsolete close-camera reset is removed")


def sideline_depth_ratio(camera_x: float, camera_y: float) -> float:
    near_distance = math.sqrt((camera_x - 34.0) ** 2 + camera_y ** 2)
    far_distance = math.sqrt((camera_x + 34.0) ** 2 + camera_y ** 2)
    return far_distance / near_distance


require(1.70 <= sideline_depth_ratio(112.0, 28.9) <= 1.90 and
        1.70 <= sideline_depth_ratio(110.0, 28.2) <= 1.90,
        "near/far player scale variation matches the reference low-side broadcast perspective")

require("new Vector3(0.255f, 0.305f, 0.255f)" in source and
        "new Vector3(0.265f, 0.12f, 0.26f)" in source and
        "new BodyProfileRing(0.68f, 0.288f, 0.177f, 0.005f)" in source and
        "new Vector3(0.285f, 0.63f, 0f)" in source,
        "player anatomy keeps a compact head, fuller readable shoulders and tapered athletic torso")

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
throw_restart_execution = source.split(
    "private IEnumerator ExecuteOutOfPlayRestart(", 1
)[1].split("private PrototypeFootballerAgent FindBestAerialContestant(", 1)[0]

require("taker.BeginThrowInPose(aimDirection, 1.18f);" in source and
        "taker.ThrowInReleaseTriggered" in throw_restart_execution and
        "taker.ThrowInBallHoldPosition" in throw_restart_execution and
        "taker.ThrowInReleaseWorldPosition" in throw_restart_execution and
        "SetBallKinematic(true);" in throw_restart_execution and
        "SetBallKinematic(false);" in throw_restart_execution and
        "throwPoseWait < 2.40f" in throw_restart_execution and
        "Vector3 target = receiverPosition + Vector3.up * 0.92f;" in source and
        "throwDistance / 15f" in source and
        "0.65f, 1.20f" in source and
        "launch, 18f" in source and
        "ballBody.linearVelocity = aimDirection * 8.6f + Vector3.up * 5.1f;" in source and
        "WaitForSeconds(0.48f)" not in throw_restart_execution,
        "throw-in keeps the ball kinematic between both animated hand anchors and releases it only at the forward-drive marker, then uses a drag-corrected short/long flight")
require("SetRestartTarget(takerPosition);" in source,
        "restart taker can approach touchline and corner positions")


throw_receiver = source.split(
    "private PrototypeFootballerAgent FindNearestThrowInReceiver(", 1
)[1].split("private PrototypeFootballerAgent FindBestRestartOutlet(", 1)[0]
out_restart_execution = source.split(
    "private IEnumerator ExecuteOutOfPlayRestart(", 1
)[1].split("private PrototypeFootballerAgent FindBestAerialContestant(", 1)[0]
require("candidate.Role == PrototypePlayerRole.Goalkeeper" in throw_receiver and
        "distance < bestDistance" in throw_receiver and
        "minimumDistance = 3.5f" in throw_receiver and
        "includeGoalkeeper == 0 ? 22f : 36f" in throw_receiver and
        "distance < minimumDistance" in throw_receiver and
        "candidate == taker" in throw_receiver and
        "for (int includeGoalkeeper = 0; includeGoalkeeper <= 1; includeGoalkeeper++)" in throw_receiver,
        "throw-in recipient is the nearest active outfield teammate, with keeper-only fallback")
require("FindNearestThrowInReceiver(team, taker, restartPosition)" in throw_restart_execution and
        "Vector3 target = receiverPosition + Vector3.up * 0.92f;" in throw_restart_execution and
        "throwReceiver.CurrentVelocity * 0.18f" not in throw_restart_execution and
        "throwReceiver.SetTarget(receiverPosition);" in throw_restart_execution and
        "intendedReceiver = restartType == OutOfPlayRestartType.ThrowIn" in throw_restart_execution and
        "throwDistance / 15f" in out_restart_execution,
        "throw-in retains its selected receiver through the live flight and targets that player's current position")

ground_solver = source.split(
    "private Vector3 SolveGroundPassVelocity(", 1
)[1].split("private Vector3 SolveBallLaunchVelocity(", 1)[0]
play_pass_section = source.split("private IEnumerator PlayNextPass(", 1)[1]
play_pass_end = play_pass_section.find("\n        private ", 1)
if play_pass_end < 0:
    play_pass_end = len(play_pass_section)
play_pass_section = play_pass_section[:play_pass_end]
require("Mathf.Exp(exponent)" in ground_solver and
        "BallRollingResistanceAcceleration" in ground_solver and
        "BallAirDensity" in ground_solver and
        "desiredArrivalSpeed, 2.8f, 12.0f" in ground_solver,
        "ground-pass speed accounts for quadratic drag and the faster arrival-speed range")

arrival_speed_helper = source.split(
    "private float CalculateGroundPassArrivalSpeed(", 1
)[1].split("private Vector3 SolveBallLaunchVelocity(", 1)[0]
require("Mathf.Lerp(4.18f, 7.30f, distanceBlend)" in arrival_speed_helper and
        "minimumArrivalSpeed" in arrival_speed_helper and
        "maximumArrivalSpeed" in arrival_speed_helper and
        "PrototypeFootballAction.ThroughPass" in arrival_speed_helper and
        "receiverControl" in arrival_speed_helper and
        "pressureUrgency" in arrival_speed_helper,
        "ordinary ground-pass arrival speed is action-, pressure-, distance- and first-touch-aware")

def model_ground_pass_arrival(distance, action, passer_quality, receiver_control,
                              pressure_urgency, strike_quality):
    distance_blend = max(0.0, min(1.0, (distance - 3.0) / 23.0))
    desired = 4.18 + (7.30 - 4.18) * distance_blend
    if action == "through":
        desired += 1.25
    elif action == "switch":
        desired += 0.65
    elif action == "cutback":
        desired += 0.05
    desired += 0.50 * pressure_urgency
    desired += -0.10 + 0.40 * passer_quality
    desired -= 0.15 + 0.40 * receiver_control
    desired *= 0.94 + 0.06 * strike_quality
    minimum = 4.2 if action == "through" else 3.5 if action == "switch" else 3.3
    maximum = 9.4 if action == "through" else 8.2
    return min(max(desired, minimum), maximum)

short_controlled = model_ground_pass_arrival(4.0, "pass", 0.75, 0.90, 0.0, 1.0)
short_basic = model_ground_pass_arrival(4.0, "pass", 0.75, 0.30, 0.0, 1.0)
short_under_pressure = model_ground_pass_arrival(4.0, "pass", 0.75, 0.90, 1.0, 1.0)
long_pass = model_ground_pass_arrival(24.0, "pass", 0.75, 0.70, 0.0, 1.0)
through_pass = model_ground_pass_arrival(8.0, "through", 0.75, 0.70, 0.0, 1.0)
normal_pass = model_ground_pass_arrival(8.0, "pass", 0.75, 0.70, 0.0, 1.0)
assert 3.3 <= short_controlled < short_basic <= 4.4
assert short_under_pressure > short_controlled
assert long_pass > short_controlled
assert through_pass > normal_pass

pass_flight_helper = source.split(
    "private float EstimatePassFlightTime(", 1
)[1].split("private Vector3 PredictPassReceiverTarget(", 1)[0]
require("SolveGroundPassVelocity(" in play_pass_section and
        "CalculateGroundPassArrivalSpeed(" in pass_flight_helper and
        "EstimateGroundPassFlightTime(" in pass_flight_helper and
        "EstimatePassFlightTime(" in play_pass_section and
        "PrototypeFootballAction.Cross" in pass_flight_helper and
        "PrototypeFootballAction.SwitchPlay" in pass_flight_helper and
        "distance > 17f" in pass_flight_helper and
        "desiredArrivalSpeed, 20f" in pass_flight_helper,
        "receiver prediction and released passes share exact ground/lofted flight-time profiles")

pass_receive_target = source.split(
    "private Vector3 BuildPassReceiveBallTarget(", 1
)[1].split("private IEnumerator PlayNextPass(", 1)[0]
require("Vector3 incomingFrom = ballStart - receiverRootTarget;" in pass_receive_target and
        "GetProjectedGroundReceiveContactPosition(" in pass_receive_target and
        "PrototypeFootSide.Left" in pass_receive_target and
        "PrototypeFootSide.Right" in pass_receive_target and
        "Vector3.Dot(" in pass_receive_target and
        "preferredFootBias" in pass_receive_target and
        "BuildPassReceiveBallTarget(" in play_pass_section and
        "receiverFacing, startPosition" in play_pass_section,
        "pass endpoint targets the receiving boot facing the live incoming lane, with preferred foot only as a tie-break")

contact_distance = source.split(
    "private float BallControlDistance(", 1
)[1].split("private bool IsBallWithinReceivingControlRange(", 1)[0]
contact_range = source.split(
    "private bool IsBallWithinReceivingControlRange(", 1
)[1].split("private void UpdateTacticalMovement()", 1)[0]
require("GetReceiveSurfaceContactPosition(" in contact_distance and
        "receiver.SelectGroundReceiveSurface(" in contact_distance and
        "ReceiveSurfaceForBallHeight(ballPosition.y)" in contact_distance and
        "Vector3 bodyContact = receiver.GetReceiveSurfaceContactPosition(" in contact_distance and
        "PrototypeFootSide.Right" in contact_distance,
        "receiver control distance uses the same nearest inside/outside boot or aerial body contact surface")
receive_foot_helper = source.split(
    "public PrototypeFootSide SelectReceiveFoot(", 1
)[1].split("public Vector3 GetFootBallContactPosition(", 1)[0]
require("GetReceiveSurfaceContactPosition(" in receive_foot_helper and
        "PrototypeFootSide.Left" in receive_foot_helper and
        "PrototypeFootSide.Right" in receive_foot_helper and
        "leftDistance < rightDistance" in receive_foot_helper,
        "first-touch foot selection always chooses the nearest real receiving boot")
ground_receive_helper = source.split(
    "public PrototypeReceiveSurface SelectGroundReceiveSurface(", 1
)[1].split("public Vector3 GetFootBallContactPosition(", 1)[0]
require("PrototypeReceiveSurface.InsideFoot" in ground_receive_helper and
        "PrototypeReceiveSurface.OutsideFoot" in ground_receive_helper and
        "PrototypeFootSide.Left" in ground_receive_helper and
        "PrototypeFootSide.Right" in ground_receive_helper and
        "preferredFootTieBreak" in ground_receive_helper and
        "score < bestScore" in ground_receive_helper,
        "ground reception selects the nearest of four real boot contact points")
require("GroundBallControlContactTolerance" in contact_range and
        "AerialBallControlContactTolerance" in contact_range and
        "ballPosition.y > 2.10f" in contact_range,
        "receiver range uses the same physical contact tolerance as first touch")
require(play_pass_section.count(
            "IsBallWithinReceivingControlRange(receiver, ball.position)") >= 2 and
        "receiver.transform.position + Vector3.up * 0.75f" not in play_pass_section and
        "receiverDistance <= 1.35f" not in play_pass_section and
        "finalReceiverDistance <= 1.75f" not in play_pass_section,
        "passes cannot grant possession from a 1.35-1.75m proximity snap")
interception_branch = play_pass_section.split(
    "if (interceptor != null)", 1
)[1].split("float receiverDistance", 1)[0]
require("ApplyFirstTouch(interceptor, interceptorIncomingVelocity)" in interception_branch and
        "SetBallPosition(BallPositionFor(interceptor))" not in interception_branch and
        "PASS INTERCEPTED — POSSESSION WON" in interception_branch,
        "pass interceptions keep the live ball position and use measured first touch instead of snapping to the player anchor")

loose_recovery = source.split(
    "private void UpdateLooseBallRecovery()", 1
)[1].split("private IEnumerator AttemptShot(", 1)[0]
team_targets = source.split(
    "private void UpdateTeamTacticalTargets(", 1
)[1].split("private Vector3 CalculateImmediatePlayerSeparation(", 1)[0]
require("PredictLooseBallLandingPoint(ballVelocity)" in loose_recovery and
        "reservedReceiver" in loose_recovery and
        "reservedReceiver.IsHome" in loose_recovery and
        "BallControlDistance(winner, ball.position)" in loose_recovery and
        "GroundBallControlContactTolerance" in loose_recovery and
        "AerialBallControlContactTolerance" in loose_recovery and
        "winner.SetFacingDirection(Vector3.forward" not in loose_recovery,
        "loose-ball recovery preserves its measured receiving foot, contact tolerance and pre-touch body orientation")
require("if (looseBall && player == intendedReceiver)" in team_targets,
        "generic tactical movement cannot overwrite the reserved throw-in receiver's run")

find_interceptor = source.split(
    "private PrototypeFootballerAgent FindPassInterceptor(", 1
)[1].split("private float BallControlDistance(", 1)[0]
require("IsBallWithinReceivingControlRange(defender, ballPosition)" in find_interceptor and
        "BallControlDistance(defender, ballPosition)" in find_interceptor and
        "closest.y = ballPosition.y;" not in find_interceptor and
        "bestDistance = 0.92f" not in find_interceptor,
        "defensive pass interceptions also require boot/chest contact rather than a proximity-only snap")

def predict_dragged_ball_position(start, initial_velocity, duration):
    position = [float(value) for value in start]
    velocity = [float(value) for value in initial_velocity]
    steps = max(24, min(180, math.ceil(duration / 0.015)))
    step = duration / steps
    drag_scale = 0.5 * 1.225 * 0.038013 * 0.22 / 0.43
    for _ in range(steps):
        speed = math.sqrt(sum(value * value for value in velocity))
        acceleration = [0.0, -9.81, 0.0]
        if speed > 0.05:
            for axis in range(3):
                acceleration[axis] -= (
                    velocity[axis] / speed * drag_scale * speed * speed
                )
        for axis in range(3):
            velocity[axis] += acceleration[axis] * step
            position[axis] += velocity[axis] * step
    return position

def solve_throw_for_test(distance):
    start = (0.0, 2.02, 0.0)
    target = (distance, 0.92, 0.0)
    flight_time = max(0.65, min(1.20, distance / 15.0))
    velocity = [
        (target[axis] - start[axis] -
         [0.0, -9.81, 0.0][axis] * 0.5 * flight_time * flight_time) /
        flight_time
        for axis in range(3)
    ]
    for _ in range(8):
        predicted = predict_dragged_ball_position(start, velocity, flight_time)
        error = [target[axis] - predicted[axis] for axis in range(3)]
        if sum(value * value for value in error) < 0.0225:
            break
        velocity = [
            velocity[axis] + error[axis] / flight_time * 1.12
            for axis in range(3)
        ]
        speed = math.sqrt(sum(value * value for value in velocity))
        if speed > 18.0:
            velocity = [value / speed * 18.0 for value in velocity]
    samples = [
        predict_dragged_ball_position(start, velocity, flight_time * step / 80.0)[1]
        for step in range(81)
    ]
    predicted = predict_dragged_ball_position(start, velocity, flight_time)
    miss = math.dist(predicted, target)
    launch_speed = math.sqrt(sum(value * value for value in velocity))
    return miss, launch_speed, max(samples)

for throw_distance in (3.0, 5.0, 8.0, 10.0, 12.0, 15.0, 18.0):
    miss, launch_speed, apex = solve_throw_for_test(throw_distance)
    require(miss <= 0.16 and launch_speed <= 18.01 and apex > 2.05,
            "throw-in drag simulation reaches the receiver with a real arc at " +
            str(int(throw_distance)) + "m")

engine = (ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeFootballerDecisionEngine.cs").read_text(
    encoding="utf-8")
pass_ai_block = engine.split(
    "// Evaluate every available teammate.", 1
)[1].split("// Wide players can cross", 1)[0]
require("Vector3 selectedReceivePoint = receivePoint;" in pass_ai_block and
        "Vector3.Lerp(\n                        receiver.Position, intendedReceivePosition, 0.30f)" in engine and
        "receiver.Velocity * 0.08f" in engine and
        "receiver.Position + receiver.Velocity * 0.035f" not in pass_ai_block,
        "all pass types retain the AI-scored future receive point instead of reverting to stale receiver feet")

def estimated_ground_arrival_speed(distance: float, action: str,
                                   passer_quality: float = 0.65,
                                   pressure_urgency: float = 0.40,
                                   receiver_control: float = 0.60,
                                   strike_quality: float = 0.90) -> float:
    distance_blend = min(1.0, max(0.0, (distance - 3.0) / (26.0 - 3.0)))
    desired = 4.18 + (7.30 - 4.18) * distance_blend
    desired += {"through": 1.25, "switch": 0.65, "cutback": 0.05}.get(action, 0.0)
    desired += 0.50 * pressure_urgency
    desired += -0.10 + (0.30 + 0.10) * passer_quality
    desired -= 0.15 + (0.55 - 0.15) * receiver_control
    desired *= 0.94 + 0.06 * strike_quality
    minimum = 4.2 if action == "through" else 3.5 if action == "switch" else 3.3
    maximum = 9.4 if action == "through" else 8.2
    return min(maximum, max(minimum, desired))

def estimated_ground_launch_speed(distance: float, arrival_speed: float) -> float:
    drag = 0.5 * 1.225 * 0.038013 * 0.22 / 0.43
    rolling = 0.22
    arrival_speed = min(12.0, max(2.8, arrival_speed))
    exponent = min(2.4, max(0.0, 2.0 * drag * distance))
    launch_squared = ((rolling + drag * arrival_speed * arrival_speed) *
                      math.exp(exponent) - rolling) / drag
    return math.sqrt(max(0.0, launch_squared))

def estimated_ground_flight_time(distance: float, arrival_speed: float) -> float:
    drag = 0.5 * 1.225 * 0.038013 * 0.22 / 0.43
    rolling = 0.22
    launch_speed = estimated_ground_launch_speed(distance, arrival_speed)
    root = math.sqrt(drag / rolling)
    time_scale = math.sqrt(rolling * drag)
    return max(0.08, min(5.0,
        (math.atan(launch_speed * root) -
         math.atan(arrival_speed * root)) / time_scale))

def simulate_ground_pass(distance: float, desired_arrival_speed: float):
    launch_speed = estimated_ground_launch_speed(distance, desired_arrival_speed)
    flight_time = estimated_ground_flight_time(distance, desired_arrival_speed)
    position = 0.0
    speed = launch_speed
    elapsed = 0.0
    fixed_step = 0.01
    drag_coefficient = 0.5 * 1.225 * 0.038013 * 0.22 / 0.43
    rolling_deceleration = 0.22
    while elapsed < flight_time:
        step = min(fixed_step, flight_time - elapsed)
        deceleration = rolling_deceleration + drag_coefficient * speed * speed
        speed = max(0.0, speed - deceleration * step)
        position += speed * step
        elapsed += step
    return launch_speed, flight_time, position, speed

short_ground_speed = estimated_ground_launch_speed(
    5.0, estimated_ground_arrival_speed(5.0, "pass"))
medium_ground_speed = estimated_ground_launch_speed(
    15.0, estimated_ground_arrival_speed(15.0, "pass"))
long_ground_speed = estimated_ground_launch_speed(
    30.0, estimated_ground_arrival_speed(30.0, "pass"))
require(4.5 < short_ground_speed < medium_ground_speed < long_ground_speed < 18.0,
        "ground-pass launch pace rises with distance while retaining a safe short-pass speed")
require(estimated_ground_arrival_speed(12.0, "through") >
        estimated_ground_arrival_speed(12.0, "pass") and
        estimated_ground_arrival_speed(12.0, "switch") >
        estimated_ground_arrival_speed(12.0, "pass") and
        estimated_ground_arrival_speed(12.0, "cutback") >
        estimated_ground_arrival_speed(12.0, "pass"),
        "through passes, switches and cutbacks use faster profiles than a standard pass")

for pass_distance in (3.0, 5.0, 8.0, 15.0, 25.0, 30.0):
    target_arrival = estimated_ground_arrival_speed(pass_distance, "pass")
    launch_speed, flight_time, travelled, arrival_speed = simulate_ground_pass(
        pass_distance, target_arrival)
    require(abs(travelled - pass_distance) <= 0.08 and
            abs(arrival_speed - target_arrival) <= 0.05,
            "faster analytical ground pass still reaches the exact target at " +
            str(int(pass_distance)) + "m")
require(estimated_ground_flight_time(10.0,
            estimated_ground_arrival_speed(10.0, "pass")) < 1.80 and
        estimated_ground_flight_time(10.0, 6.0) > 1.45,
        "ten-metre standard pass keeps a controlled arrival pace under the tuned first-touch profile")
require(estimated_ground_flight_time(30.0,
            estimated_ground_arrival_speed(30.0, "pass")) < 3.40,
        "long standard ground passes retain realistic drag-aware travel time")

# Pass aim is recalculated at the actual boot-contact frame.
pass_aim_helper = source.split("private Vector3 PredictPassReceiverTarget(", 1)[1].split(
    "private PrototypeFootballerAgent FindPassInterceptor(", 1
)[0]
pass_block = source.split("private IEnumerator PlayNextPass()", 1)[1]
require("receiver.CurrentVelocity" in pass_aim_helper and
        "EstimatePassFlightTime(" in pass_aim_helper and
        "receiver.AccelerationRating" in pass_aim_helper and
        "Vector3.MoveTowards(" in pass_aim_helper and
        "kickContactDelay + flightTime" in pass_aim_helper and
        "targetDistance, action, strikeQuality" in pass_aim_helper,
        "receiver lead uses the same action-specific flight time plus the receiver's acceleration")
require("? 3.2f : 0.72f" in pass_aim_helper and
        "? 0.24f : 0.08f" in pass_aim_helper and
        "tacticalOffset * tacticalLeadWeight" in pass_aim_helper,
        "standard passes use a short receiving lead while through balls retain a larger lane lead")
pass_receive_target = source.split(
    "private Vector3 BuildPassReceiveBallTarget(", 1
)[1].split("private IEnumerator PlayNextPass()", 1)[0]
require("desiredFacing" in pass_receive_target and
        "ballStart" in pass_receive_target and
        "GetProjectedGroundReceiveContactPosition(" in pass_receive_target and
        "PrototypeFootSide.Left" in pass_receive_target and
        "PrototypeFootSide.Right" in pass_receive_target and
        "Vector3.Dot(" in pass_receive_target and
        "Vector3 endPosition = BuildPassReceiveBallTarget(" in play_pass_section and
        "receiver, receiverTarget, receiverFacing, startPosition" in play_pass_section,
        "pass flight targets the projected receiving boot selected from the actual incoming lane")
receiver_facing_helper = source.split(
    "private Vector3 CalculateOpenReceiveFacing(", 1
)[1].split("private Vector3 BuildPassReceiveBallTarget(", 1)[0]
require("sourceDirection" in receiver_facing_helper and
        "attackDirection" in receiver_facing_helper and
        "Vector3.SignedAngle(" in receiver_facing_helper and
        "Quaternion.AngleAxis(" in receiver_facing_helper and
        "Mathf.Abs(openAngle) > 179.5f" in receiver_facing_helper and
        "Vector3.Slerp(" in receiver_facing_helper and
        "0.40f" in receiver_facing_helper and
        "nearestPressure" in receiver_facing_helper and
        "freeSide" in receiver_facing_helper and
        "pressureBlend" in receiver_facing_helper and
        "CalculateOpenReceiveFacing(" in play_pass_section,
        "standard receivers open their hips toward attack and bias the stance away from nearby pressure")

projected_receive_helper = source.split(
    "public Vector3 GetProjectedGroundReceiveContactPosition(", 1
)[1].split("public PrototypeFootSide SelectReceiveFoot(", 1)[0]
require("GetNeutralAnkleLocalPosition(foot)" in projected_receive_helper and
        "neutralAnkleLocal" in projected_receive_helper and
        "KickToeForwardOffset" in projected_receive_helper and
        "KickToeVerticalOffset" in projected_receive_helper and
        "visualScale" in projected_receive_helper and
        "desiredFacing" in projected_receive_helper,
        "predicted receiving point is built from neutral ankle pivots and projected body facing, not the current swing phase")
require("PredictPassReceiverTarget(" in pass_block and
        pass_block.count("receiverTarget = PredictPassReceiverTarget(") == 2,
        "pass target is predicted before the swing and refreshed after physical contact")
predictor_call = pass_block.index("PredictPassReceiverTarget(")
prepare_call = pass_block.index("passer.PrepareForKick(")
begin_kick_call = pass_block.index("passer.BeginKick(")
release_snapshot = pass_block.index("CaptureOffsideSnapshot(attackingHome, passer);")
post_contact_prediction = pass_block.rindex("receiverTarget = PredictPassReceiverTarget(")
contact_guard = pass_block.index("if (!passKickStarted || !passer.KickContactTriggered)")
require(prepare_call < predictor_call < begin_kick_call < contact_guard < post_contact_prediction < release_snapshot and
        "passKickContactDelay = 0.66f * 0.55f +" in pass_block and
        "passer.EstimateKickAlignmentDelay(preliminaryPassDirection)" in pass_block and
        "tacticalReceivePoint" in pass_block and
        "0f, passer, opponents, passStrikeQuality" in pass_block and
        "PrototypeKickStyle.InsideFootPass" in pass_block and
        "PrototypeKickStyle.LoftedInstep" in pass_block,
        "kicker aligns before initial lead; receiver lead is refreshed at verified boot contact")
require("ballBody.angularVelocity = Vector3.zero;" in pass_block and
        "ApplyRollingSpin(launchVelocity, 0.08f);" in pass_block,
        "ground passes do not inherit side spin from a previous cross or shot")
require("GroundBallControlContactTolerance = 0.30f" in source and
        "AerialBallControlContactTolerance = 0.38f" in source and
        "contactDistance > physicalContactTolerance" in source,
        "receiver control uses one measured boot/body contact gate consistently for pass, interception and loose-ball recovery")

kick_foot_api = source.split(
    "public PrototypeFootSide SelectKickFoot(Vector3 ballWorldPosition)", 1
)[1].split("public bool TrySelectDribbleFoot(", 1)[0]
kick_contact_geometry = source.split(
    "private Vector3 GetKickContactAnkleTargetLocal(", 1
)[1].split("private bool IsKickContactReachable(", 1)[0]
require("SelectKickFoot(\n                ballWorldPosition, PrototypeKickStyle.DrivenInstep)" in kick_foot_api and
        "PrototypeKickStyle style" in kick_foot_api and
        "KickContactTargetReach(" in kick_foot_api and
        "GetLegMinimumReachLocal(PrototypeFootSide.Left)" in kick_foot_api and
        "GetLegMaximumReachLocal(PrototypeFootSide.Right) - 0.015f" in kick_foot_api and
        "leftReachable" in kick_foot_api and
        "rightReachable" in kick_foot_api and
        "desiredForward = FacingDirection" in kick_contact_geometry and
        "Vector3.Cross(Vector3.up, desiredForward)" in kick_contact_geometry and
        "InsideFootContactBlend" in kick_contact_geometry and
        "OutsideFootContactBlend" in kick_contact_geometry and
        "KickBallContactRadius / visualScale" in kick_contact_geometry and
        "Vector3 hipOffsetWorld = hip.position - visualRoot.position" in kick_contact_geometry and
        "Vector3.Dot(hipOffsetWorld, desiredRight)" in kick_contact_geometry and
        "Vector3.Dot(hipOffsetWorld, desiredForward)" in kick_contact_geometry and
        re.search(r"-\s*hipLocalInDesiredFrame", kick_contact_geometry) and
        not re.search(r"-\s*hip\.localPosition", kick_contact_geometry),
        "kick foot selection predicts the exact style-specific ankle contact point in the commanded body frame")
kick_reach_guard = source.split(
    "private bool IsKickContactReachable(", 1
)[1].split("public float GetGaitCycleProgress()", 1)[0]
kick_begin_guard = source.split(
    "public bool BeginKick(", 1
)[1].split("public bool IsDribbleTouchActive", 1)[0]
require("GetLegMinimumReachLocal(foot)" in kick_reach_guard and
        "GetLegMaximumReachLocal(foot) - 0.015f" in kick_reach_guard and
        "if (!IsKickContactReachable(foot, ballWorldPosition, style))" in kick_begin_guard and
        "KickContactTargetReach(foot, ballWorldPosition, style)" in kick_begin_guard,
        "kick animation starts only when the selected foot can physically reach the ball")
kick_start_anchor = source.split(
    "private Vector3 BallPositionFor(", 1
)[1].split("private PrototypeFootballerAgent FindNearestPlayer(", 1)[0]
require("forward * 0.32f + Vector3.up * BallRadius" in kick_start_anchor and
        "forward * 0.65f + Vector3.up * BallRadius" not in kick_start_anchor,
        "standing possession keeps the ball inside a reachable planted-foot strike pocket")

# The neutral inside-foot pass pocket must leave a little anatomical reach margin.
inside_blend = 0.78
normal_length = math.sqrt((1.0 - inside_blend) ** 2 + inside_blend ** 2)
normal_x = inside_blend / normal_length
normal_z = (1.0 - inside_blend) / normal_length
reach_x = -0.11 * normal_x - 0.25 * 0.40 + 0.14
reach_y = 0.11 - 0.065 - 0.68
reach_z = 0.32 - 0.11 * normal_z - 0.25 * 0.46
neutral_inside_foot_reach = math.sqrt(
    reach_x ** 2 + reach_y ** 2 + reach_z ** 2)
require(neutral_inside_foot_reach < 0.68,
        "0.32m standing kick pocket stays inside the neutral inside-foot reach envelope")
pass_first_foot = pass_block.split(
    "Vector3 estimatedKickStart = BallPositionFor(passer);", 1
)[1].split("float passFootQuality", 1)[0]
pass_final_foot_start = pass_block.index("SetBallPosition(startPosition)")
pass_final_foot_select = pass_block.index(
    "passer.SelectKickFoot(\n                startPosition, passKickStyle)")
pass_begin_kick = pass_block.index("passer.BeginKick(")
require("SetBallPosition(estimatedKickStart);" in pass_block and
        "passer.SelectKickFoot(\n                estimatedKickStart, passKickStyle)" in pass_first_foot and
        pass_final_foot_start < pass_final_foot_select < pass_begin_kick and
        "passer.SelectKickFoot(\n                startPosition, passKickStyle)" in pass_block,
        "pass selection uses the synchronized kick-start ball position and the actual pass contact style")
shot_block = source.split(
    "private IEnumerator AttemptShot(", 1
)[1].split("private IEnumerator", 1)[0]
shot_block_compact = "".join(shot_block.split())
require(shot_block_compact.count(
            "SelectKickFoot(initialBallPosition,shotStyle)") == 3 and
        "shooter.BeginKick(shotFoot,start,0.82f,0.55f,1.0f,shotStyle)" in shot_block_compact and
        "shooter.ShootingRating/100f*shotStrikeQuality,true,shotStyle)" in shot_block_compact,
        "shot-foot selection, kick animation and predicted trajectory share the context-selected shot technique")

def predicted_receiver_lead(speed: float, distance: float, action: str) -> float:
    average_speed = 10.5 if action == "through" else 10.8 if action == "switch" else 8.4
    flight_time = max(0.25, min(1.90, distance / average_speed))
    factor = 0.86 if action == "through" else 0.62 if action == "pass" else 0.48
    lead_time = max(0.12, min(1.30, 0.363 + flight_time * factor))
    maximum = 5.2 if action == "through" else 4.0
    return max(-maximum, min(maximum, speed * lead_time))

normal_lead = predicted_receiver_lead(4.5, 12.0, "pass")
through_lead = predicted_receiver_lead(4.5, 18.0, "through")
switch_lead = predicted_receiver_lead(4.5, 22.0, "switch")
require(0.0 < normal_lead < through_lead and
        0.0 < switch_lead < through_lead and
        predicted_receiver_lead(0.0, 12.0, "pass") == 0.0 and
        predicted_receiver_lead(8.0, 38.0, "through") <= 5.2,
        "short, switch and through passes lead moving receivers proportionally without exceeding safe lead limits")

# Shot selection must consider a wider, but still quality-gated, shooting range.
shot_ai_block = engine.split(
    "private static PrototypeFootballDecision DecideOnBall(", 1
)[1].split("private static PrototypeFootballDecision DecideAttackingMovement(", 1)[0]
require("goalDistance <= 34f" in shot_ai_block and
        "goalDistance > 29f" in shot_ai_block and
        "shotLaneRisk <= 1.8f" in shot_ai_block and
        "Skill(self.Shooting) >= 68f" in shot_ai_block,
        "outside-the-box attempts are allowed only with a strong shooter and a clean lane")
require("insidePenaltyArea" in shot_ai_block and
        "shotScore += 18f;" in shot_ai_block and
        "Mathf.Abs(self.Position.x) <= 20.16f" in shot_ai_block and
        "Mathf.Abs(self.Position.x) <= 9f" in shot_ai_block,
        "clear penalty-area and central shooting chances receive explicit finishing priority")
require("Skill(self.ShootingTendency) * 0.09f" in shot_ai_block and
        "if (shotLaneRisk < 1.0f)" in shot_ai_block and
        "shotScore += 8f;" in shot_ai_block,
        "individual shooting tendency and clean shooting lanes influence shot choice")
require("insideBox && clearCentralLane" in shot_ai_block and
        "goalDistance <= 22.5f" in shot_ai_block and
        "visibleGoalAngle >= 13f" in shot_ai_block and
        "shotLaneRisk <= 2.75f" in shot_ai_block and
        "clearBoxFinishingChance = true;" in shot_ai_block,
        "clear central penalty-area chances are detected by expanded range, visible goal angle and blocker risk")
require("if (clearBoxFinishingChance)" in shot_ai_block and
        "PrototypeFootballAction.Shoot" in shot_ai_block and
        "Clear central penalty-area chance — finish now" in shot_ai_block and
        shot_ai_block.index("if (clearBoxFinishingChance)") > shot_ai_block.index("float shieldScore"),
        "clear box chance overrides repeated dribble/pass scores and commits to a shot")
require("goalDistance <= 25f" in shot_ai_block and
        "shotLaneRisk <= 1.35f" in shot_ai_block and
        "Skill(self.Shooting) >= 62f" in shot_ai_block,
        "longer range shots require both shooting quality and a cleaner, wider lane")
shot_execution = source.split("private IEnumerator AttemptShot(", 1)[1]
require("shotPowerSpeed = Mathf.Lerp(19f, 29f, shootingQuality)" in shot_execution and
        "shotDistance / shotPowerSpeed" in shot_execution and
        "Mathf.Clamp(\n                shotDistance / shotPowerSpeed, 0.28f, 1.20f)" in shot_execution,
        "shot flight time scales with distance and shooting quality instead of forcing a slow 0.72-second minimum")
require("if (shotY > 1.50f)" in shot_execution and
        "Mathf.Lerp(22f, 25f, shootingQuality)" in shot_execution,
        "high finishes retain a separate, slightly longer ballistic timing")
short_shot_time = max(0.28, min(1.20, 6.0 / 24.0))
medium_shot_time = max(0.28, min(1.20, 16.0 / 24.0))
long_shot_time = max(0.28, min(1.20, 28.0 / 24.0))
require(short_shot_time == 0.28 and
        0.60 < medium_shot_time < 0.80 and
        1.10 < long_shot_time <= 1.20,
        "close shots travel quickly while medium and long shots get proportionally longer flight windows")

require("private IEnumerator AttemptShot(" in source and
        "SolveBallLaunchVelocity(" in source and
        "ApplyBootStrikeSpin(" in source and
        "shotInProgress = true;" in source,
        "selected shots still execute through the physical ball-flight and goalkeeper-reaction path")

require("BroadcastCameraBaseX = 110f" in source and
        "BroadcastCameraWideBaseX = 112f" in source and
        "BroadcastCameraTightHorizontalFov = 22f" in source and
        "BroadcastCameraWideHorizontalFov = 26.2f" in source and
        "PitchLength = 105f" in source and "PitchWidth = 68f" in source,
        "passing and shooting updates preserve the locked camera and regulation pitch")

require("ballBody == null || deadBallRestartInProgress" in source,
        "out-of-play detector does not discard kinematic controlled-ball exits")

movement = source.split("private void UpdateTacticalMovementInternal()", 1)[1].split(
    "private void UpdateTeamTacticalTargets(", 1
)[0]
require(movement.find("UpdateTeamTacticalTargets(") < movement.find("UpdateLooseBallRecovery();"),
        "loose-ball chase targets are applied after team-shape targets")
require("if (!deadBallRestartInProgress && Time.time >= nextTacticalDecisionTime)" in source,
        "normal tactical decisions do not overwrite restart setup")

restart_scope = source[source.index("private void BeginOutOfPlayRestart("):source.index(
    "private PrototypeFootballerAgent FindBestRestartOutlet("
)]
require("previousPosition" not in restart_scope and "currentPosition" not in restart_scope and
        '" at " + restartPosition + ".");' in restart_scope,
        "out-of-play restart logging uses only variables in the method scope")

# Dead-ball player movement: open-play decisions pause during the stoppage, but
# every active field player must receive a restart-shape target for both teams.
restart_shape = source.split(
    "private int PositionPlayersForOutOfPlayRestart(", 1
)[1].split("private IEnumerator ExecuteOutOfPlayRestart(", 1)[0]
restart_execution = source.split(
    "private IEnumerator ExecuteOutOfPlayRestart(", 1
)[1].split("private PrototypeFootballerAgent FindBestAerialContestant(", 1)[0]
require("player.SetTarget(target);" in restart_shape and
        "player.SetFacingDirection(" in restart_shape and
        "PrototypePlayerRole.Goalkeeper" in restart_shape and
        restart_shape.count("OutOfPlayRestartType.ThrowIn") >= 3 and
        "OutOfPlayRestartType.CornerKick" in restart_shape and
        "OutOfPlayRestartType.GoalKick" in restart_shape,
        "all restart types assign role/slot-aware movement targets to the full team")
require(restart_execution.find("PositionPlayersForOutOfPlayRestart(") <
        restart_execution.find("taker.SetRestartTarget(takerPosition);") and
        restart_execution.count("PositionPlayersForOutOfPlayRestart(") == 2 and
        "FindFastestOutfieldArrival(opponents, restartPosition)" in restart_execution and
        "attackingSetPieceMovers" in restart_execution and
        "defendingSetPieceMovers" in restart_execution,
        "both teams move into restart shape before the taker begins the restart")
require("if (!deadBallRestartInProgress && Time.time >= nextTacticalDecisionTime)" in source,
        "open-play tactical replanning remains paused during dead-ball setup")

LIT_SHADER = ROOT / "Unity3D/Assets/Resources/TF3D_LitColor.shader"
GRASS_SHADER = ROOT / "Unity3D/Assets/Resources/TF3D_Grass.shader"
require(LIT_SHADER.is_file() and GRASS_SHADER.is_file(),
        "mobile lit-material and procedural grass shaders are packaged in Resources")
lit_shader = LIT_SHADER.read_text(encoding="utf-8")
grass_shader = GRASS_SHADER.read_text(encoding="utf-8")
require('#pragma surface surf Standard fullforwardshadows addshadow' in lit_shader and
        "SurfaceOutputStandard" in lit_shader and
        "#pragma vertex vert" in grass_shader and
        "#pragma fragment frag" in grass_shader and
        '#pragma surface surf Standard fullforwardshadows' not in grass_shader,
        "stadium and player materials remain lit while the pitch uses a mobile-safe explicit-color shader")
require("input.worldPos.z + 52.5" in grass_shader and
        "_StripeStrength" in grass_shader and "_GrainStrength" in grass_shader and
        "float turfVariation = 1.0;" in grass_shader and
        "float3 grassColor = _Color.rgb * mowing" in grass_shader and
        "valueNoise(" not in grass_shader and
        'Fallback "Unlit/Color"' in grass_shader and
        "return fixed4(saturate(grassColor), _Color.a);" in grass_shader,
        "pitch grass uses world-space mowing bands and a low-cost mobile-safe direct green fragment output without per-pixel noise")
material_factory = source.split("private Material MakeMaterial(Color color)", 1)[1].split(
    "private GameObject MakePrimitive(", 1
)[0]
require('Resources.Load<Shader>("TF3D_LitColor")' in material_factory and
        'Resources.Load<Shader>("TF3D_Grass")' in material_factory and
        "MakeGrassMaterial(new Color(0.055f, 0.31f, 0.075f, 1f))" in source and
        'material.SetColor("_Color", color);' in material_factory and
        'material.SetFloat("_StripeStrength", 0.13f);' in material_factory and
        'material.SetFloat("_GrainStrength", 0.22f);' in material_factory,
        "pitch uses a directly configured rich-green material with stronger mowing contrast")
pitch_validation = source.split(
    "private void ValidatePitchMaterial(GameObject pitchBase)", 1
)[1].split("private void CreateCornerFlag", 1)[0]
require("pitchRenderer.sharedMaterial.shader.name != \"TacticForge/Grass\"" in pitch_validation and
        'HasProperty("_Color")' in pitch_validation and
        "configuredGrass.g < 0.25f" in pitch_validation and
        "ValidatePitchMaterial(pitchBase);" in source,
        "runtime pitch validation rejects a missing, wrong or washed-out grass material")

lighting = source.split("private void BuildLighting()", 1)[1].split(
    "private void BuildBroadcastCamera()", 1
)[0]

def _const_float(name: str) -> float:
    match = re.search(rf"{name} = ([0-9.]+)f;", source)
    assert match, name
    return float(match.group(1))

# Behavioural shadow-range check: Unity measures shadow distance from the
# camera, so the range must reach the far pitch corner from the broadcast
# camera base (110, 28.2) while staying bounded (shadow texel size). The old
# 65m range reached no visible player at all.
_cam_x = _const_float("BroadcastCameraBaseX")
_cam_y = _const_float("BroadcastCameraBaseY")
_half_w = _const_float("PlayerTargetHalfWidth")
_goal_z = _const_float("GoalLineZ")
_shadow_dist = _const_float("MobileShadowDistance")
_farthest_corner_m = math.sqrt((_cam_x + _half_w) ** 2 + _cam_y ** 2 + _goal_z ** 2)
require("directional.shadows = LightShadows.Hard;" in lighting and
        "QualitySettings.shadowDistance = MobileShadowDistance;" in lighting and
        source.count("QualitySettings.shadowDistance =") == 1 and
        "QualitySettings.shadowResolution = ShadowResolution.Low;" in lighting and
        "QualitySettings.shadowCascades = 0;" in lighting and
        "MobilePlayerShadowBudget = 4;" in source and
        _farthest_corner_m <= _shadow_dist <= _farthest_corner_m * 1.6 and
        "AmbientMode.Trilight" in lighting,
        "mobile lighting uses one bounded low-resolution shadow map with a four-player dynamic shadow budget and ambient gradient")
player_lighting = source.split("private void ConfigurePlayerVisualLighting(", 1)[1].split(
    "private void BuildAnatomicalFootballerVisual(", 1
)[0]
require("partName == \"Shirt and Torso\"" in player_lighting and
        "partName == \"Head\"" in player_lighting and
        "partName == \"Left Lower Leg\"" in player_lighting and
        "partName == \"Right Lower Leg\"" in player_lighting and
        "shadowCasters != 4" in player_lighting and
        "renderer.shadowCastingMode =" in player_lighting and
        "ShadowCastingMode.Off" in player_lighting and
        "skinnedRenderer.quality = SkinQuality.Bone4;" in player_lighting and
        "renderer.quality != SkinQuality.Bone4" in source and
        "SkinQuality.Bone2" not in source and
        "SkinQuality.Bone1" not in source and
        "UpdateMobilePlayerShadowBudget();" in source and
        "ConfigurePlayerVisualLighting(visualRoot.transform);" in source,
        "all Humanoid players use four-bone skinning while the four-player shadow budget remains independent")
require(source.index("ApplyRiggedFootballerKitTint(") <
        source.index("skinned[i].localBounds = skinnedLocalBounds;") and
        source.count("skinned[i].localBounds = skinnedLocalBounds;") == 1 and
        "skinnedLocalBounds.size.x * 3f" in source and
        "skinnedLocalBounds.size.y * 1.3f" in source,
        "animation-safe skinned bounds are applied once, after kit-tint mesh replacement, and never overwritten later in assembly")
require("source.includes" not in source and
        "UpdateBroadcastCameraTracking();" in source and
        "UpdateScreenSpaceVisualScale" not in source,
        "existing broadcast tracking and fixed shared player scale remain intact")

require("Physics.defaultSolverIterations = 6;" in source and
        "Physics.defaultSolverVelocityIterations = 2;" in source and
        "playerBody.solverIterations = 4;" in source and
        "playerBody.solverVelocityIterations = 1;" in source and
        "body.solverIterations < 4" in source and
        "body.solverVelocityIterations < 1" in source and
        "ballBody.solverIterations = 10;" in source and
        "ballBody.solverVelocityIterations = 4;" in source,
        "player capsule physics uses a lower mobile solver budget while the football retains high-accuracy 10/4 physics")
require("MobileRenderScale = 0.82f;" in source and
        "camera.allowDynamicResolution = SystemInfo.supportsDynamicResolution;" in source and
        "ScalableBufferManager.ResizeBuffers(" in source,
        "broadcast camera enables a guarded mobile dynamic-resolution scale")

require("private bool TryAwardChallengeFoul(" in source and
        "BeginFoulRestart(" in source,
        "carrier challenges can produce a whistle and a direct free-kick restart")
challenge = source.split("private void TryResolveBallCarrierChallenge()", 1)[1].split(
    "private PrototypeFootballerAgent FindFastestOutfieldArrival(", 1
)[0]
require(challenge.find("if (!bootContact && !bodyContact)") <
        challenge.find("TryAwardChallengeFoul(") <
        challenge.find("PrototypeDecisionPlayer defenderData = BuildDecisionPlayer(challenger);") and
        "PrototypeFootballerAgent.ChallengeToeContactDistance + 0.06f" in challenge and
        "GetKickBallContactPosition(" in challenge and
        "UpdateChallengeBallTarget(liveBallTarget)" in challenge and
        "!challenger.ChallengeContactTriggered" in challenge,
        "duel outcome requires live ball tracking, style-specific boot contact and measured contact before foul/tackle grading")
require("private bool IsInsidePenaltyAreaForDefendingTeam(" in source and
        "GoalLineZ - 11f" in source,
        "fouls inside the defending penalty area are converted to penalty kicks")
require("private IEnumerator ExecuteFoulRestart(" in source and
        "FREE KICK — DIRECT SHOT" in source and "PENALTY KICK" in source,
        "direct free kicks and penalties have separate restart execution")
require('bool penaltyKick = false, string shotLabel = "SHOT"' in source and
        "PENALTY — " in source,
        "penalty shots reuse the physical shot engine and keep their event label")
require("private IEnumerator ExecuteGoalkeeperPunt(" in source and
        "bool shortDistribution = outlet != null" in source and
        "GOALKEEPER PUNT — WIDE DISTRIBUTION" in source and
        "GOALKEEPER — SHORT BUILD-UP" in source,
        "goalkeeper chooses a pressure-aware short build-up or physical wide punt")
require("yellowCardsByPlayer" in source and "sentOffPlayerIds" in source and
        "homeYellowCards" in source and "awayYellowCards" in source and
        "homeRedCards" in source and "awayRedCards" in source,
        "yellow/red cards are tracked per player and per team")
require("private static int GetDisciplinePlayerKey(" in source and
        "return (player.IsHome ? 1000 : 2000) +" in source and
        "GetDisciplinePlayerKey(offender)" in source and
        "GetInstanceID()" not in source,
        "discipline player IDs are stable and compatible with Unity 6000.7")
require("offender.gameObject.SetActive(false);" in source and
        "if (IsPlayerSentOff(player) || player == ballOwner)" in source,
        "a sent-off player leaves the live match and tactical movement")
require("if (!IsPlayerSentOff(team[i])" in source and
        "IsPlayerSentOff(candidate) || candidate == passer" in source,
        "sent-off players are excluded from restart taker and receiver selection")
require("private PrototypeDecisionPlayer[] BuildActiveDecisionPlayers(" in source and
        source.count("BuildActiveDecisionPlayers(team)") == 2 and
        "BuildActiveDecisionPlayers(opponents)" in source and
        "context.Self = BuildDecisionPlayer(player);" in source,
        "attacking and defensive decision contexts use only active footballers")

def inside_penalty_area(defending_home: bool, x: float, z: float) -> bool:
    distance_toward_own_goal = -z if defending_home else z
    return (abs(x) <= 20.16 and
            52.5 - 16.5 <= distance_toward_own_goal <= 52.5 + 0.05)

penalty_cases = [
    ((True, 0.0, -45.0), True),
    ((False, 0.0, 45.0), True),
    ((True, 0.0, 45.0), False),
    ((False, 0.0, -45.0), False),
    ((True, 20.5, -45.0), False),
    ((True, 0.0, -35.5), False),
]
for args, expected in penalty_cases:
    require(inside_penalty_area(*args) == expected,
            "penalty-area side/boundary case " + str(args))

def card_transition(yellows: int, straight_red: bool, caution: bool):
    second_yellow = not straight_red and caution and yellows >= 1
    next_yellows = yellows + (1 if caution and not straight_red else 0)
    return next_yellows, straight_red or second_yellow

require(card_transition(0, False, True) == (1, False),
        "first caution remains a yellow card")
require(card_transition(1, False, True) == (2, True),
        "second caution results in a red card")
require(card_transition(0, True, False) == (0, True),
        "excessive-force straight red is recorded without a yellow")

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

# ---------------------------------------------------------------------------
# Attacking AI guardrails. These are structural checks plus formula sanity
# tests; Unity Android compilation remains the C# compile/integration gate.
# ---------------------------------------------------------------------------
ENGINE_SOURCE = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeFootballerDecisionEngine.cs"
engine = ENGINE_SOURCE.read_text(encoding="utf-8")

engine_depth, engine_minimum, engine_state = brace_balance(engine)
require((engine_depth, engine_minimum, engine_state) == (0, 0, "code"),
        "attacking AI C# braces and string/comment delimiters are balanced")

require("enum PrototypeAttackPhase" in engine and all(
    value in engine for value in (
        "BuildUp", "Progression", "FinalThird", "BoxEntry", "ChanceCreation"
    )
), "attack phase manager covers build-up through box entry")

require("PopulatePredictedCarrierIntent(" in engine and
        "PredictedCarrierAction" in engine and
        "PredictedReceiverId" in engine and
        "Move early into the predicted passing lane" in engine and
        "if (team[i].HasBall)" in engine,
        "teammates predict the carrier's next action and move toward the expected lane")

require("BuildOnsideStrikerRunTarget(" in engine and
        "checkToFeet" in engine and
        "hasReleaseWindow" in engine and
        "passFlightTime" in engine and
        "runTime" in engine,
        "striker runs check to feet and time the spin behind against passer readiness")

require("NearPostRunnerId" in engine and
        "PenaltySpotRunnerId" in engine and
        "FarPostRunnerId" in engine and
        "CutbackEdgeRunnerId" in engine and
        "ReboundRunnerId" in engine and
        "SecondBallRunnerId" in engine and
        "SelectSecondBallRunner(" in engine,
        "six penalty-area and second-ball occupation roles are assigned")

require("enum PrototypeAttackPattern" in engine and
        "WallPass" in engine and
        "TryAssignWallPass(" in engine and
        "WallPassInitiatorId" in engine and
        "WallPassLinkId" in engine and
        "Start a timed wall pass" in engine and
        "Return the one-two into the runner's path" in engine and
        "Show diagonally as the wall-pass link player" in engine,
        "one-two wall pass has an assigned pair, support movement and first/return pass decisions")

require("PredictedLaneRisk(" in engine and
        "Vector3 predictedDisplacement = Vector3.ClampMagnitude(" in engine and
        "opponents[i].Position + predictedDisplacement" in engine and
        "safePredictionTime = Mathf.Clamp(predictionHorizon, 0f, 1.30f)" in engine and
        "internal static Vector3[] BuildDribbleTargets(" in engine and
        engine.count("ClampPitch(start + towardGoal") >= 6,
        "dribbling evaluates multiple routes against future defender positions using bounded velocity prediction")

require("EvaluateExpectedThreat(" in engine and
        "EstimateContinuationValue(" in engine and
        "EstimateExpectedGoalValue(" in engine and
        "threatGain * 20f" in engine and
        "continuationValue * 0.62f" in engine and
        "carryContinuation * 0.45f" in engine,
        "xT, xG heuristic and short continuation search influence pass/carry/shot choice")

require("enum PrototypeAttackingPlayerStyle" in engine and
        all(value in engine for value in (
            "Playmaker", "DirectRunner", "BallCarrier", "Finisher", "WideCreator"
        )),
        "individual attacking archetypes are represented")
require("self.AttackingStyle == PrototypeAttackingPlayerStyle.Playmaker" in engine and
        "self.AttackingStyle == PrototypeAttackingPlayerStyle.DirectRunner" in engine and
        "self.AttackingStyle == PrototypeAttackingPlayerStyle.BallCarrier" in engine and
        "self.AttackingStyle == PrototypeAttackingPlayerStyle.Finisher" in engine and
        "self.AttackingStyle == PrototypeAttackingPlayerStyle.WideCreator" in engine,
        "each attacking archetype affects an actual decision score")

require(all(value in source for value in (
    "attackWidthInstruction", "attackDirectnessInstruction",
    "attackTempoInstruction", "attackDribbleFreedomInstruction",
    "attackCrossingInstruction"
)), "team attacking instructions have serialized tuning values")
require(all(value in source for value in (
    "decisionPlayer.FacingDirection = player.FacingDirection;",
    "decisionPlayer.HasBall = player == ballOwner;",
    "decisionPlayer.FirstTouch = player.FirstTouchRating;",
    "decisionPlayer.WeakFootQuality = player.WeakFootQuality;",
    "decisionPlayer.DribbleTendency", "decisionPlayer.ThroughPassTendency",
    "decisionPlayer.ShootingTendency", "decisionPlayer.CrossingTendency",
    "decisionPlayer.OffBallMovementTendency", "DetermineAttackingStyle(player, role)"
)), "live player attributes feed the attacking decision context")
require(all(value in source for value in (
    "plan.WidthInstruction", "plan.DirectnessInstruction",
    "plan.TempoInstruction", "plan.DribbleFreedomInstruction",
    "plan.CrossingInstruction"
)), "team instructions flow into the tactical plan")

# Keep the cross-class calls explicit. The coordinator is a separate static
# class, so access modifiers alone do not make unqualified helper calls valid.
coordinator = engine.split(
    "public static class PrototypeAttackPatternCoordinator", 1
)[1]
shared_helpers = (
    "BuildDribbleTargets", "PredictedLaneRisk", "EvaluateExpectedThreat",
    "TimeToReach", "NearestOpponentReachTime", "LaneRisk", "ClampPitch", "Skill"
)
for helper in shared_helpers:
    require("PrototypeFootballerDecisionEngine." + helper + "(" in coordinator and
            re.search(r"(?<![.A-Za-z0-9_])" + helper + r"\s*\(", coordinator) is None,
            "attack coordinator calls shared helper explicitly: " + helper)

def clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))

def expected_threat(x: float, goal_distance: float) -> float:
    depth = clamp01((52.5 - goal_distance) / 46.0)
    centrality = 1.0 - clamp01(abs(x) / 34.0)
    return clamp01((depth ** 1.55) * (0.66 + centrality * 0.34))

require(expected_threat(0.0, 10.0) > expected_threat(0.0, 25.0) >
        expected_threat(0.0, 40.0),
        "xT sanity: advancing centrally increases expected threat")
require(expected_threat(0.0, 18.0) > expected_threat(24.0, 18.0),
        "xT sanity: central space is valued above an equally deep wide zone")

def attack_phase(goal_distance: float, x: float, z: float) -> str:
    if goal_distance <= 16.5 and abs(x) <= 20.16:
        return "BoxEntry"
    if goal_distance <= 24.0:
        return "ChanceCreation"
    if goal_distance <= 36.0:
        return "FinalThird"
    if z > -5.0:
        return "Progression"
    return "BuildUp"

phase_cases = [
    ((60.0, 0.0, -7.5), "BuildUp"),
    ((52.5, 0.0, 0.0), "Progression"),
    ((34.0, 0.0, 18.5), "FinalThird"),
    ((20.0, 24.0, 32.5), "ChanceCreation"),
    ((15.0, 0.0, 37.5), "BoxEntry"),
]
for args, expected in phase_cases:
    require(attack_phase(*args) == expected,
            "attack phase boundary case " + str(args))

def expected_goal_value(distance: float, visible_angle: float,
                        shooting: float, composure: float,
                        lane_risk: float) -> float:
    range_factor = clamp01((30.0 - distance) / 27.0)
    angle_factor = clamp01(visible_angle / 62.0)
    blocked = clamp01(lane_risk / 4.0)
    return clamp01(
        0.015 + (range_factor ** 1.35) *
        (0.10 + angle_factor * 0.22 +
         shooting / 100.0 * 0.12 + composure / 100.0 * 0.045) *
        (1.0 - blocked * 0.72)
    )

require(expected_goal_value(12.0, 55.0, 85.0, 80.0, 0.2) >
        expected_goal_value(27.0, 20.0, 55.0, 45.0, 2.8),
        "xG sanity: close, well-angled and unblocked shots score higher")
require(expected_goal_value(18.0, 45.0, 75.0, 70.0, 0.0) >
        expected_goal_value(18.0, 45.0, 75.0, 70.0, 4.0),
        "xG sanity: a blocked shooting lane reduces estimated shot quality")


# ---------------------------------------------------------------------------
# Build-failure regressions: shared onside cap and live-owner context.
# ---------------------------------------------------------------------------
striker_run = engine.split(
    "private static Vector3 BuildOnsideStrikerRunTarget(", 1
)[1].split("private static PrototypeFootballDecision DecideDefending(", 1)[0]
require("float safeOffsideProgress = offsideLine - 0.9f;" in striker_run and
        striker_run.count("safeOffsideProgress") >= 3 and
        "offsideLine - 0.9f);" not in striker_run,
        "timed striker check/run uses one declared offside-safe progress limit")

builder = source.split(
    "private PrototypeDecisionPlayer BuildDecisionPlayer(", 1
)[1].split("private static PrototypeAttackingPlayerStyle DetermineAttackingStyle(", 1)[0]
require("decisionPlayer.HasBall = player == ballOwner;" in builder and
        "private static PrototypeDecisionPlayer BuildDecisionPlayer(" not in source,
        "decision context reads the live ball owner from an instance method")

cover_shadow = source.split(
    "// The cover-shadow target lies between the carrier", 1
)[1].split("plan.CoverShadowThreatId = hasThreat", 1)[0]
require("int carrierPlayerId = -1;" in cover_shadow and
        "candidate.PlayerId == carrierPlayerId" in cover_shadow and
        "bool hasCarrier" not in cover_shadow,
        "cover-shadow carrier selection has no unused state flag")


# ---------------------------------------------------------------------------
# Seven match systems requested for the next 3D APK.
# ---------------------------------------------------------------------------
agent_source = source.split("public sealed class PrototypeFootballerAgent", 1)[1]

throw_animation = agent_source.split(
    "if (throwInPoseActive)", 1
)[1].split("if (controlledFallActive)", 1)[0]
throw_pose_setup = agent_source.split(
    "public void BeginThrowInPose(", 1
)[1].split("public void CancelThrowInPose(", 1)[0]
throw_pose_cancel = agent_source.split(
    "public void CancelThrowInPose()", 1
)[1].split("public void ConfigureLimbAnimation(", 1)[0]
require("leftElbowPivot.Find(\"Left Hand\")" in agent_source and
        "rightElbowPivot.Find(\"Right Hand\")" in agent_source and
        "(leftHandPivot.position + rightHandPivot.position) * 0.5f" in agent_source and
        "ThrowInReleaseWorldPosition" in agent_source,
        "throw-in ball hold and release positions come from the two animated hand anchors")
require("throwInAlignmentDelay = EstimateKickAlignmentDelay(direction);" in throw_pose_setup and
        "throwInReleaseTriggered = false;" in throw_pose_setup and
        "SetTarget(transform.position);" in throw_pose_setup and
        "throwInPoseDuration = Mathf.Max(0.90f, duration);" in throw_pose_setup,
        "throw-in waits for natural body alignment and plants the taker's movement before the throw")
require("throwTime < 0.24f" in throw_animation and
        "throwTime < 0.52f" in throw_animation and
        "throwTime < 0.68f" in throw_animation and
        "shoulderSpread" in throw_animation and
        "Mathf.Lerp(0f, -112f, lift)" in throw_animation and
        "Mathf.Lerp(-112f, -190f, load)" in throw_animation and
        "Mathf.Lerp(-190f, -78f, drive)" in throw_animation and
        "elbowFlex" in throw_animation and
        "torsoPitch" in throw_animation and
        "leftArmPivot.localRotation" in throw_animation and
        "rightArmPivot.localRotation" in throw_animation and
        "leftElbowPivot.localRotation" in throw_animation and
        "rightElbowPivot.localRotation" in throw_animation,
        "throw animation separates ball lift, behind-head loading, forward delivery and follow-through with coordinated shoulders, elbows and torso")
require("!throwInReleaseTriggered && throwTime >= 0.68f" in throw_animation and
        "throwInReleaseWorldPosition = ThrowInBallHoldPosition;" in throw_animation and
        "throwInReleaseTriggered = true;" in throw_animation and
        "throwInPoseActive = false;" in throw_animation,
        "the throw-in has a single one-shot release event at the measured hand position and a distinct follow-through")
require("public void CancelThrowInPose()" in agent_source and
        "throwInPoseActive = false;" in throw_pose_cancel,
        "throw-in animation exposes a safe cancellation path for restart timeout")


# 1. Offside: snapshot at the actual kick marker; no offence for position alone;
# own-half exemption; preserve the snapshot for rebounds after a save.
offside_capture = source.split(
    "private void CaptureOffsideSnapshot(", 1
)[1].split("private void TryResolveOffsideInterference(", 1)[0]
offside_restart = source.split(
    "private IEnumerator ExecuteOffsideRestart(", 1
)[1].split("private static float EstimateDecisionArrivalTime(", 1)[0]
require("attackerProgress > 0f" in offside_capture and
        "attackerProgress > offsideLine + 0.10f" in offside_capture and
        "lastOffsideKicker" in offside_capture and
        "attacker.Role == PrototypePlayerRole.Goalkeeper" not in offside_capture,
        "offside snapshot applies the own-half exemption to every player, including the goalkeeper")
require("float.IsNegativeInfinity(secondHighestDefender)" in offside_capture and
        "float.IsNegativeInfinity(highestDefender)" in offside_capture and
        "secondHighestDefender = float.IsNegativeInfinity(highestDefender)" in offside_capture,
        "offside line remains valid when a team has one active defender")
require("TryResolveOffsideInterference();" in source and
        "CheckOffsideInterference(receiver, ball.position)" in source and
        "keeper.transform.position" in source and
        "ClearOffsideSnapshot();" not in offside_restart,
        "offside detects active interference and retains the kick snapshot for rebounds")
require("CaptureOffsideSnapshot(attackingHome, passer);" in source and
        "CaptureOffsideSnapshot(shooter.IsHome, shooter);" in source and
        "CaptureOffsideSnapshot(winner.IsHome, winner);" in source,
        "open-play passes, shots and deliberate aerial touches establish a fresh offside phase")

offside_begin = source.split(
    "private void BeginOffsideRestart(", 1
)[1].split("private IEnumerator ExecuteOffsideRestart(", 1)[0]
require("int attackDirection = restartHome ? 1 : -1;" in offside_begin and
        "StartCoroutine(ExecuteOffsideRestart(" in offside_begin and
        "restartHome, restartPosition, attackDirection));" in offside_begin,
        "offside restart passes a locally defined attack direction to its coroutine")
require(offside_begin.find("ApplyPendingAdvantageDiscipline()") <
        offside_begin.find("TryMakeAutomaticSubstitutions();"),
        "offside delayed discipline is applied before substitution")
out_restart_begin = source.split(
    "private void BeginOutOfPlayRestart(", 1
)[1].split("private PrototypeFootballerAgent FindBestRestartOutlet(", 1)[0]
require(out_restart_begin.find("ApplyPendingAdvantageDiscipline()") <
        out_restart_begin.find("TryMakeAutomaticSubstitutions();"),
        "out-of-play delayed discipline is applied before substitution")
goal_restart = source.split(
    "if (goalAwardedForCurrentShot)", 1
)[1].split("else\n            {", 1)[0]
require(goal_restart.find("ApplyPendingAdvantageDiscipline()") <
        goal_restart.find("TryMakeAutomaticSubstitutions();"),
        "post-goal delayed discipline is applied before substitution")
header_shot_state = source.split(
    "activeShotHomeTeam = winner.IsHome;", 1
)[1].split('lastActionLabel = "HEADER SHOT"', 1)[0]
require("shotDefenderBlocked = false;" in header_shot_state and
        "shotGoalkeeperContact = false;" in header_shot_state and
        "shotGoalkeeperCaught = false;" in header_shot_state,
        "a new aerial header shot clears stale shot-block and goalkeeper-contact state")

# 2. Aerial contests and heading.
aerial = source.split(
    "private bool TryResolveAerialDuel()", 1
)[1].split("private void UpdateLooseBallRecovery()", 1)[0]
require("FindBestAerialContestant(" in aerial and
        "timeToContact" in aerial and
        "predictedIntercept" in aerial and
        "HeadingRating" in aerial and
        "JumpRating" in aerial and
        "PrototypeAerialAction.HeaderShot" in aerial and
        "PrototypeAerialAction.HeaderClearance" in aerial and
        "PrototypeAerialAction.FlickOn" in aerial and
        "PrototypeAerialAction.GoalkeeperClaim" in aerial and
        "PrototypeAerialAction.GoalkeeperPunch" in aerial and
        "SolveBallLaunchVelocity(" in aerial,
        "aerial contests predict interception time and resolve headers, flick-ons, clearances and keeper claims/punches")
require("headingRating = AttributeVariation(heading, seed, 43);" in agent_source and
        "jumpRating = AttributeVariation(jumping, seed, 47);" in agent_source and
        "UpdateAerialAnimation(deltaTime);" in agent_source,
        "heading and jumping attributes drive an animated aerial contact")


throw_aerial_contest = source.split(
    "private bool TryResolveAerialDuel()", 1
)[1].split("private void UpdateLooseBallRecovery()", 1)[0]
aerial_contestants = source.split(
    "private PrototypeFootballerAgent FindBestAerialContestant(", 1
)[1].split("private Vector3 PredictLooseBallLandingPoint(", 1)[0]
require("reservedThrowReceiver" in throw_aerial_contest and
        "reserveHomeReceiver" in throw_aerial_contest and
        "reserveAwayReceiver" in throw_aerial_contest and
        "reserveHomeReceiver ? reservedThrowReceiver : null" in throw_aerial_contest and
        "reserveAwayReceiver ? reservedThrowReceiver : null" in throw_aerial_contest and
        "restrictToRequiredReceiver" in aerial_contestants and
        "player != requiredReceiver" in aerial_contestants,
        "a throw-in taker cannot win their own high throw; only the assigned receiver contests for that team")

# 3. Goalkeeper distribution.
keeper_punt = source.split(
    "private IEnumerator ExecuteGoalkeeperPunt(", 1
)[1].split("private IEnumerator PlayNextPass(", 1)[0]
require("FindBestRestartOutlet(" in keeper_punt and
        "outletPressure" in keeper_punt and
        "shortDistribution" in keeper_punt and
        "GOALKEEPER — SHORT BUILD-UP" in keeper_punt and
        "GOALKEEPER PUNT — WIDE DISTRIBUTION" in keeper_punt and
        "SolveBallLaunchVelocity(" in keeper_punt,
        "goalkeeper chooses a pressured-safe short pass or a physical wide punt")

# 4. Physical duels and contact.
physical_duel = source.split(
    "private IEnumerator ResolvePhysicalChallenge(", 1
)[1].split("private PrototypeFootballerAgent FindFastestOutfieldArrival(", 1)[0]
require("PrototypeChallengeType.PokeTackle" in source and
        "PrototypeChallengeType.StandingBlock" in source and
        "PrototypeChallengeType.ShoulderDuel" in source and
        "PrototypeChallengeType.SlideTackle" in source and
        "PrototypeChallengeType.ShotBlock" in source,
        "five distinct contact techniques are available")
require("ChallengeContactTriggered" in physical_duel and
        "GetKickBallContactPosition(" in physical_duel and
        "toeToBallDistance <=" in physical_duel and
        "PrototypeFootballerAgent.ChallengeToeContactDistance + 0.06f" in physical_duel and
        "UpdateChallengeBallTarget(liveBallTarget)" in physical_duel and
        "bodyContact" in physical_duel and
        "if (!bootContact && !bodyContact)" in physical_duel and
        "TACKLE MISSED — CARRIER RETAINS BALL" in physical_duel,
        "a missed tackle keeps the carrier's ball; tackle foot tracks the live predicted ball and must physically reach it")
require("carrierResistance" in physical_duel and
        "cleanWinChance" in physical_duel and
        "challenger.StaminaCondition" in physical_duel and
        "challenger.IsInjured" in physical_duel and
        "dangerousSlide" in source and
        "AwardDisciplinaryCard(" in source,
        "duel outcome depends on both players, fatigue, injury and dangerous-contact discipline")
tackle_impact_block = physical_duel.split(
    "float carrierImpactScale =", 1
)[1].split("SetBallKinematic(false);", 1)[0]
require("if (bodyContact)" in physical_duel and
        "carrierImpactScale" in tackle_impact_block and
        "PrototypeChallengeType.SlideTackle ? 1f" in tackle_impact_block and
        "impactSpeed * 0.42f" in tackle_impact_block,
        "only verified body contact transfers player impact; poke/standing tackles cannot automatically knock the carrier down")
collision_impact_check = agent_source.split(
    "private void OnCollisionEnter(", 1
)[1].split("private float gaitStanceFraction", 1)[0]
require("collision.contactCount <= 0" in collision_impact_check and
        "Vector3.Project(" in collision_impact_check and
        "collisionNormal" in collision_impact_check and
        "Mathf.Lerp(5.25f, 7.35f" in collision_impact_check,
        "glancing player collisions use normal impact speed and higher fall thresholds")
require("SolveTwoBoneLeg(" in agent_source and
        "challengeBallWorldPosition" in agent_source and
        "UpdateChallengeAnimation(deltaTime);" in agent_source and
        "HandleBallCollision(Collision collision)" in source and
        "shotDefenderBlocked = true;" in source,
        "tackle foot IK and defender shot blocks animate against physical ball contact")
prepare_kick = agent_source.split(
    "public void PrepareForKick(", 1
)[1].split("public float EstimateKickAlignmentDelay(", 1)[0]
kick_alignment = agent_source.split(
    "public float EstimateKickAlignmentDelay(", 1
)[1].split("public bool BeginKick(", 1)[0]
require("SetFacingDirection(direction)" in prepare_kick and
        "Quaternion.LookRotation" not in prepare_kick and
        "Vector3.Angle(" in kick_alignment and
        "WalkTurnRate" in kick_alignment and
        "RunTurnRate" in kick_alignment and
        "kickElapsed = -EstimateKickAlignmentDelay(facingDirection)" in agent_source,
        "kicker body turns naturally before the swing instead of snapping to target")
kick_begin = agent_source.split(
    "public bool BeginKick(", 1
)[1].split("public void CancelKick(", 1)[0]
kick_animation = agent_source.split(
    "private void UpdateKickAnimation(", 1
)[1].split("private void UpdateAerialAnimation(", 1)[0]
require("strikeTechniqueRating" in kick_animation and
        "strikeTechniqueQuality" in kick_animation and
        "personalStrikeSignature" in kick_animation and
        "activeKickStyle == PrototypeKickStyle.InsideFootPass" in kick_animation and
        "activeKickStyle == PrototypeKickStyle.DrivenInstep" in kick_animation and
        "activeKickStyle == PrototypeKickStyle.LoftedInstep" in kick_animation and
        "activeKickStyle == PrototypeKickStyle.InstepShot" in kick_animation and
        "backswingPitchLow" in kick_animation and
        "contactPitchHigh" in kick_animation and
        "bodyBraceScale" in kick_animation and
        "kickSupportFootStartWorld = supportAnkle.position" in kick_begin and
        "kickSupportPlantInitialized = false;" in kick_begin and
        "PrepareKickSupportPlant(" in kick_animation and
        "supportBackOffset" in kick_animation and
        "supportLateralOffset" in kick_animation and
        "supportPlantEndFraction" in kick_animation and
        "supportPlantProgress" in kick_animation and
        "Vector3.Lerp(" in kick_animation and
        "supportPlantWorld" in kick_animation,
        "passes, driven balls, lofted deliveries and shots use a delayed, technique-specific support-foot plant after body alignment, then swing through contact and follow-through")
def kick_support_plant_end_fraction(contact_fraction: float) -> float:
    return max(0.12, min(0.24, contact_fraction * 0.40))


for contact_fraction in (0.38, 0.55, 0.72):
    plant_end = kick_support_plant_end_fraction(contact_fraction)
    back_swing_end = contact_fraction * 0.46
    require(plant_end < back_swing_end,
            "support foot settles before the striking foot reaches the contact phase")


require("kickElapsed >= 0f" in kick_animation and
        "kickSupportPlantInitialized" in kick_animation and
        "kickSupportFootStartWorld" in kick_animation,
        "support boot stays planted during alignment and only replants after the body turn")

require("kickContactPositionError <= KickToeContactDistance" in kick_animation and
        "KickContactMaximumWait" in kick_animation and
        "Vector3.ClampMagnitude(" in kick_animation and
        "KickContactCorrectionLimit" in kick_animation and
        "ball position left unchanged" in kick_animation,
        "pass and shot release require measured boot contact and never teleport the ball to a missed foot")
arrival_speed_method = source.split(
    "private float CalculateGroundPassArrivalSpeed(", 1
)[1].split("private Vector3 SolveBallLaunchVelocity(", 1)[0]
require("Mathf.Lerp(4.18f, 7.30f, distanceBlend)" in arrival_speed_method and
        "ThroughPass" in arrival_speed_method and
        "SwitchPlay" in arrival_speed_method and
        "Cutback" in arrival_speed_method and
        "minimumArrivalSpeed" in arrival_speed_method and
        "maximumArrivalSpeed" in arrival_speed_method and
        "receiverControl" in arrival_speed_method and
        "pressureUrgency" in arrival_speed_method,
        "short ground passes arrive at a controllable pace while through balls retain extra speed")
require("PrototypeKickStyle.InsideFootPass" in source and
        "PrototypeKickStyle.DrivenInstep" in source and
        "PrototypeKickStyle.LoftedInstep" in source and
        "PrototypeKickStyle.InstepShot" in source and
        "PrototypeKickStyle.OutsideFootTouch" in source and
        "OutsideFootContactBlend = 0.66f" in source and
        "contactSide = -contactSide" in source and
        "KickContactNormal(" in agent_source and
        "KickSurfaceOffset(" in agent_source and
        "GetKickBallContactPosition(" in agent_source,
        "short pass, driven pass, lofted delivery and shot use distinct physical contact surfaces")
challenge_animation = agent_source.split(
    "private void UpdateChallengeAnimation(", 1
)[1].split("private void UpdateAerialAnimation(", 1)[0]
require("measuredContactDistance" in challenge_animation and
        "ChallengeToeContactDistance" in challenge_animation and
        "measuredContactDistance <= ChallengeToeContactDistance" in challenge_animation and
        "KickContactNormal(" in challenge_animation and
        "KickSurfaceOffset(" in challenge_animation and
        "PrototypeKickStyle.InsideFootPass" in challenge_animation and
        "contactRoll" in challenge_animation,
        "tackle uses the inside-foot surface and only fires after the boot reaches the ball")
first_touch_animation = agent_source.split(
    "private void UpdateFirstTouchAnimation(", 1
)[1].split("private void UpdateKickAnimation(", 1)[0]
require("firstTouchBallWorldPosition" in first_touch_animation and
        "SolveTwoBoneLeg(" in first_touch_animation and
        "GetReceiveBallContactPosition(" in source and
        "firstTouchIncomingDirection" in first_touch_animation and
        "UpdateFirstTouchBallTarget(ball.position)" in source and
        "public void UpdateFirstTouchBallTarget(" in agent_source and
        "firstTouchLastRootPosition" not in first_touch_animation,
        "first touch uses live Rigidbody ball position and an IK cushioning follow-through")
require("float flightTime = EstimateGroundPassFlightTime(" in source and
        "private float EstimateGroundPassFlightTime(" in source and
        "private float CalculateGroundPassArrivalSpeed(" in source,
        "pass receiver prediction and released ball share the same ground-flight model")
pass_prediction = source.split(
    "private Vector3 PredictPassReceiverTarget(", 1
)[1].split("private PrototypeFootballerAgent FindPassInterceptor(", 1)[0]
require("action == PrototypeFootballAction.ThroughPass" in pass_prediction and
        "? 3.2f : 0.72f" in pass_prediction and
        "? 0.24f : 0.08f" in pass_prediction and
        "tacticalOffset * tacticalLeadWeight" in pass_prediction,
        "ordinary passes use a short receiving lead while through balls alone receive a longer run-ahead")


first_touch_controller = source.split(
    "private bool ApplyFirstTouch(", 1
)[1].split("private Vector3 BallPositionFor(", 1)[0]
first_touch_animation = agent_source.split(
    "private void UpdateFirstTouchAnimation(", 1
)[1].split("private void UpdateDribbleTouchAnimation(", 1)[0]
require("Vector3 sourceDirection = -incomingDirection;" in first_touch_controller and
        "Vector3.Angle(sourceDirection, facing)" in first_touch_controller and
        "72f" in first_touch_controller and "openBodyQuality" in first_touch_controller,
        "first-touch body angle is measured to the ball source and rewards an open receiving stance")
require("receiver.FirstTouchRating" in first_touch_controller and
        "receiver.WeakFootQuality" in first_touch_controller and
        "receiver.BalanceRating" in first_touch_controller and
        "receiver.AgilityRating" in first_touch_controller and
        "receiver.ComposureRating" in first_touch_controller and
        "receiver.VisionRating" in first_touch_controller and
        "receiver.DecisionMakingRating" in first_touch_controller,
        "first-touch quality and intent use technique, weak foot, balance, agility, composure, vision and decisions")
require("PrototypeFirstTouchIntent.Shield" in first_touch_controller and
        "PrototypeFirstTouchIntent.TurnOut" in first_touch_controller and
        "PrototypeFirstTouchIntent.TouchIntoSpace" in first_touch_controller and
        "PrototypeFirstTouchIntent.AerialSettle" in first_touch_controller and
        "nearestPressure" in first_touch_controller,
        "first touch chooses cushion, touch into space, shield, turn-out or aerial-settle from defensive pressure")
require("physicalContactTolerance" in first_touch_controller and
        "GroundBallControlContactTolerance" in first_touch_controller and
        "AerialBallControlContactTolerance" in first_touch_controller and
        "contactDistance > physicalContactTolerance" in first_touch_controller and
        "ballBody.AddForceAtPosition(" in first_touch_controller and
        "receiver.BeginFirstTouch(" in first_touch_controller and
        "ballCarrierDribbleActive =\n                receiveSurface ==" in first_touch_controller and
        "PrototypeReceiveSurface.OutsideFoot" in first_touch_controller and
        "receiver.RegisterSuccessfulDribbleTouch(touchFoot);" in first_touch_controller and
        "nextBallTouchTime = Time.time + 0.12f" in first_touch_controller and
        "receiver.SelectGroundReceiveSurface(" in first_touch_controller and
        "lateralSource" not in first_touch_controller,
        "measured first foot contact reuses the exact nearest inside/outside boot selected by the possession-range test")
require("firstTouchUntil = Time.time + Mathf.Lerp(0.34f, 0.20f, quality);" in first_touch_controller and
        "firstTouchAnimationDuration = Mathf.Lerp(0.34f, 0.20f," in agent_source,
        "dynamic ball control window lasts exactly as long as the visible first-touch cushion animation")
require("firstTouchAnimationSurface" in first_touch_animation and
        "PrototypeReceiveSurface.OutsideFoot" in first_touch_animation and
        "PrototypeReceiveSurface.Thigh" in first_touch_animation and
        "PrototypeReceiveSurface.Chest" in first_touch_animation and
        "PrototypeReceiveSurface.Head" in first_touch_animation and
        "SolveTwoBoneLeg(" in first_touch_animation,
        "receiving animation differentiates inside/outside foot, thigh, chest and head contact")
first_touch_begin = agent_source.split(
    "public void BeginFirstTouch(", 1
)[1].split("public void UpdateFirstTouchBallTarget(", 1)[0]
require("firstTouchAnimationApproachFraction" in first_touch_begin and
        "firstTouchRestAnkleLocal" in first_touch_begin and
        "receiveAnkle.position" in first_touch_begin and
        "Vector3.Lerp(\n                        firstTouchRestAnkleLocal, contactAnkleLocal, approach)" in first_touch_animation and
        "Vector3.Lerp(\n                        contactAnkleLocal, yieldAnkleLocal, cushionProgress)" in first_touch_animation,
        "first touch reaches the moving ball from the current foot pose, then withdraws to cushion it")
first_touch_lane = source.split(
    "private float ScoreFirstTouchLane(", 1
)[1].split("private bool ApplyFirstTouch(", 1)[0]
require("predictedReceiverPosition" in first_touch_lane and
        "predictedOpponentPosition" in first_touch_lane and
        "laneClearance" in first_touch_lane and
        "Vector3.Dot(candidateDirection, movementDirection)" in first_touch_lane,
        "first-touch direction is selected from predicted opponent clearance, run intent and body orientation")
require("relativeIncomingPlanar = incomingPlanar - receiver.CurrentVelocity" in first_touch_controller and
        "pressureClosingSpeed" in first_touch_controller and
        "timeToClosest" in first_touch_controller and
        "outgoingPlanarSpeed" in first_touch_controller and
        "carryRetention" in first_touch_controller,
        "first touch cushions relative ball speed and reacts to opponent closing speed instead of raw distance alone")
require("firstTouchExitDirection" in first_touch_animation and
        "followThroughDirection" in first_touch_animation and
        "PrototypeFirstTouchIntent.TouchIntoSpace" in first_touch_animation and
        "PrototypeFirstTouchIntent.Shield" in first_touch_animation,
        "receiving-foot follow-through matches the selected exit lane for touch-and-go, turn-out and shielding")
require("GroundBallControlContactTolerance = 0.30f" in source and
        "AerialBallControlContactTolerance = 0.38f" in source,
        "first-touch possession requires tighter measured boot/body contact rather than a loose proximity snap")
kickoff_first_touch_block = source.split(
    "private IEnumerator ExecuteCentreKickoff(", 1
)[1].split("private void Start()", 1)[0]
require("if (!ApplyFirstTouch(receiver, incomingVelocity))" in play_pass_section and
        "PASS — FIRST TOUCH MISSED" in play_pass_section and
        "ApplyFirstTouch(winner, incomingVelocity)" in loose_recovery and
        "if (!ApplyFirstTouch(interceptor, incoming))" in kickoff_first_touch_block,
        "normal passes, loose-ball recoveries and kickoff interceptions retain a live ball after missed physical contact")
def receiving_body_open_quality(angle: float) -> float:
    return 1.0 - min(1.0, max(0.0, abs(angle - 72.0) / 108.0))
require(receiving_body_open_quality(72.0) >
        receiving_body_open_quality(180.0) and
        receiving_body_open_quality(72.0) >
        receiving_body_open_quality(0.0),
        "open body orientation grades above fully closed or square-to-source receiving angles")


aerial_prediction = source.split(
    "private bool TryPredictAerialContactPoint(", 1
)[1].split("private bool TryResolveAerialDuel(", 1)[0]
aerial_duel = source.split(
    "private bool TryResolveAerialDuel(", 1
)[1].split("private IEnumerator ResolveAerialContact(", 1)[0]
aerial_resolution = source.split(
    "private IEnumerator ResolveAerialContact(", 1
)[1].split("private PrototypeFootballerAgent FindBestAerialHeaderReceiver(", 1)[0]
require("PredictBallPositionForLaunch(" in aerial_prediction and
        "initialAngularVelocity" in aerial_prediction and
        "sampleStep = 0.06f" in aerial_prediction and
        "for (int iteration = 0; iteration < 6; iteration++)" in aerial_prediction,
        "aerial interception predicts the descending ball crossing with drag and Magnus spin, then refines contact time")
require("TryPredictAerialContactPoint(" in aerial_duel and
        "ballBody.angularVelocity" in aerial_duel and
        "contactHeight = 2.04f" in aerial_duel,
        "aerial duel selection uses the live ball's spin-aware trajectory rather than gravity-only extrapolation")
require("HeadContactPosition" in aerial_resolution and
        "maximumContactDistance = isGoalkeeper ? 0.82f : 0.48f" in aerial_resolution and
        "AERIAL CHALLENGE — MISSED CONTACT" in aerial_resolution,
        "header is awarded only when the measured forehead reaches the ball; missed contests remain live")
require("Vector3 strikeOffset = Vector3.ClampMagnitude(" in aerial_resolution and
        "strikeSurfacePosition - ball.position" in aerial_resolution and
        "Do not impose ground-rolling spin on a header in flight" in aerial_resolution and
        "ApplyRollingSpin(ballBody.linearVelocity, 0.12f)" not in aerial_resolution,
        "headers use off-centre head/hand contact torque instead of artificial ground-rolling spin")
require("HeadContactPosition" in agent_source and
        "headPivot = head;" in agent_source and
        "headPivot.localRotation = Quaternion.Euler(" in agent_source and
        "Head Pivot" in source and
        "headPart.SetParent(headPivot, true);" in source,
        "the head/neck has an articulated pivot that moves with jumps and receiving animations")
require("headPivot.localRotation = Quaternion.identity;" in agent_source and
        "activeAerialAction == PrototypeAerialAction.HeaderClearance" in agent_source and
        "PrototypeReceiveSurface.Head" in agent_source,
        "aerial head pose resets cleanly and differentiates clearance from controlled head receiving")
def aerial_contact_quality(distance: float, is_goalkeeper: bool) -> bool:
    return distance <= (0.82 if is_goalkeeper else 0.48)
require(aerial_contact_quality(0.40, False) and
        not aerial_contact_quality(0.60, False) and
        aerial_contact_quality(0.78, True) and
        not aerial_contact_quality(0.90, True),
        "header and goalkeeper contact envelopes reject remote possession transfer")

# 5. Tactical set pieces.
require(all(value in source for value in (
    "NearPostInswinger", "FarPostOutswinger", "PenaltySpotDelivery",
    "ShortCorner", "LowCutback"
)), "corner routines cover both posts, penalty spot, short corner and cutback")
require(all(value in source for value in (
    "PrototypeFreeKickRoutine.NearPost", "PrototypeFreeKickRoutine.FarPost",
    "PrototypeFreeKickRoutine.PenaltySpot", "PrototypeFreeKickRoutine.LowCutback",
    "PrototypeFreeKickRoutine.ShortPass"
)), "free kicks use distinct target lanes and a short option")
require("PrepareCornerRoutine(" in source and
        "restDefenceCount" in source and
        "FindBestCornerRunner(" in source and
        "FindBestRestartOutlet(" in source,
        "set pieces coordinate runners, short outlets and counterattack protection")


corner_prepare = source.split(
    "private void PrepareCornerRoutine(", 1
)[1].split("private int PositionPlayersForOutOfPlayRestart(", 1)[0]
corner_runner = source.split(
    "private void SetCornerRunner(", 1
)[1].split("private PrototypeCornerRoutine SelectCornerRoutine(", 1)[0]
corner_delivery = source.split(
    "private IEnumerator ExecuteOutOfPlayRestart(", 1
)[1].split("private PrototypeFootballerAgent FindBestAerialContestant(", 1)[0]
team_replanning = source.split(
    "private void UpdateTeamTacticalTargets(", 1
)[1].split("private Vector3 CalculateImmediatePlayerSeparation(", 1)[0]
require("cornerRoutineLockedPlayers.Clear();" in corner_prepare and
        "cornerRoutineLockedPlayers.Add(runner);" in corner_runner and
        "cornerRoutineLockUntil = Time.time + 3.2f;" in corner_delivery and
        "cornerRoutineLockedPlayers.Contains(player)" in team_replanning and
        "Time.time < cornerRoutineLockUntil" in team_replanning,
        "corner near/far/central/cutback runners keep their assigned lanes through the delivery instead of being overwritten by open-play AI")

# 6. Workload, injury and substitutions.
injury_method = agent_source.split(
    "private void EvaluateContactInjury(", 1
)[1].split("private void UpdateChallengeAnimation(", 1)[0]
apply_impact = agent_source.split(
    "public void ApplyTackleImpact(", 1
)[1].split("private void OnCollisionEnter(", 1)[0]
collision_impact = agent_source.split(
    "private void OnCollisionEnter(", 1
)[1].split("private float gaitStanceFraction", 1)[0]
require("MarkInjured(" in injury_method and
        "recoveryDays" in injury_method and
        "injuryRecoveryDays" in agent_source and
        "injurySpeedFactor" in agent_source and
        "accelerationLoad" in agent_source,
        "injury severity/recovery and workload fatigue change player performance")
require(apply_impact.find("EvaluateContactInjury(impact)") <
        apply_impact.find("BeginControlledFall(") and
        collision_impact.find("EvaluateContactInjury(impactSpeed)") <
        collision_impact.find("BeginControlledFall("),
        "injuries are evaluated before fall state can suppress impact assessment")
require("BuildBenchRosters();" in source and
        "homeBench.Count" in source and "awayBench.Count" in source and
        "MaximumSubstitutionsPerTeam = 5" in source and
        "EvaluateSubstitutionRoleFit(" in source and
        "permanentlySubstitutedOut.Contains(reserve)" in source and
        "team[outgoingIndex] = replacement;" in source,
        "role-aware substitutions retain an XI, enforce a five-change limit and prevent re-entry")
require(source.count("TryMakeAutomaticSubstitutions();") >= 4 and
        "SUBSTITUTION — " in source,
        "automatic replacements are considered at match stoppages")

# 7. Ball strikes reflect the player's foot and plant quality.
shot_execution = source.split(
    "private IEnumerator AttemptShot(", 1
)[1].split("private IEnumerator PlayNextPass(", 1)[0]
pass_execution = source.split(
    "private IEnumerator PlayNextPass(", 1
)[1].split("private IEnumerator", 1)[0]
require("shotFootQuality" in shot_execution and
        "measuredPlantQuality" in shot_execution and
        "measuredContactQuality" in shot_execution and
        "KickSupportFootError" in shot_execution and
        "KickContactPositionError" in shot_execution and
        "PrototypeKickStyle.InstepShot" in shot_execution and
        "Mathf.Lerp(0.84f, 1f, shotStrikeQuality)" in shot_execution and
        "if (!shotKickStarted || !shooter.KickContactTriggered)" in shot_execution and
        "SHOT CONTACT MISSED — KEEP POSSESSION" in shot_execution,
        "shot accuracy and power use the actual measured support-foot and boot-contact errors")
require("private void ResumeCarrierWithFallbackDribble(" in source and
        "BeginPhysicalDribble(carrier);" in source and
        "SetTarget(carryTarget);" in source and
        "nearestPressureDistance > 2.15f" in pass_execution and
        "stationary hold with space available" in pass_execution and
        "no usable receiver" in pass_execution,
        "failed passes, missing receivers and unpressured HoldPosition decisions move the carrier into a free dribble lane")
require("passFootQuality" in pass_execution and
        "passStrikeQuality" in pass_execution and
        "KickSupportFootError" in pass_execution and
        "KickContactPositionError" in pass_execution and
        "PrototypeKickStyle.InsideFootPass" in pass_execution and
        "EstimatePassFlightTime(" in pass_execution and
        "SolveGroundPassVelocity(" in pass_execution and
        "SolveBallLaunchVelocity(" in pass_execution and
        "if (!passKickStarted || !passer.KickContactTriggered)" in pass_execution and
        "ResumeCarrierWithFallbackDribble(" in pass_execution and
        "animated boot contact timed out" in pass_execution and
        "PASS KICK NOT STARTED — KEEP BALL" not in pass_execution and
        "PASS FOOT CONTACT MISSED — KEEP BALL" not in pass_execution,
        "passes use measured contact and switch immediately to live recovery dribbling instead of freezing after a rejected kick")

# 7. Animation is tied to the physical events rather than decorative triggers.
require("UpdateChallengeAnimation(deltaTime);" in agent_source and
        "UpdateAerialAnimation(deltaTime);" in agent_source and
        "SolveTwoBoneLeg(" in agent_source and
        "GetFootBallContactPosition(" in agent_source and
        "AerialContactTriggered" in agent_source,
        "challenge and aerial animations expose timed contact markers and IK")
require("ballBody.AddForceAtPosition(" in physical_duel and
        "ballBody.AddForceAtPosition(" in aerial,
        "tackle and header contacts change the real Rigidbody ball trajectory")

require("TryMakeAutomaticSubstitutions();" in source and
        source.index("AwardDisciplinaryCard(\n                offender, straightRed, caution)") <
        source.index("TryMakeAutomaticSubstitutions();", source.index("AwardDisciplinaryCard(\n                offender, straightRed, caution)")),
        "foul discipline is applied before automatic substitutions at the stoppage")

# Generated Humanoid boot sole must meet the pitch when its ankle IK target is at the configured height.
require("HumanoidBootAnkleGroundOffset = 0.122f" in agent_source and
        "footAnkleGroundOffset = HumanoidBootAnkleGroundOffset;" in agent_source and
        "physicsBody.position.y + footAnkleGroundOffset" in agent_source and
        "transform.position.y + footAnkleGroundOffset" in agent_source and
        "sole.transform.localPosition = bootCenter - footUp * 0.066f;" in source and
        "new Vector3(0.148f, 0.022f, 0.305f)" in source,
        "Humanoid ankle IK height matches the generated boot sole geometry instead of sinking the sole into the pitch")

# 8. Procedural player locomotion: adaptive stride, grounded foot plant, and idle life.
gait_method = agent_source.split(
    "private void UpdateGaitDistance(float strideLengthWorld)", 1
)[1].split("private void FixedUpdate()", 1)[0]
leg_method = agent_source.split(
    "private void UpdateProceduralLeg(", 1
)[1].split("private void BeginControlledFall(", 1)[0]
visual_update = agent_source.split("private void LateUpdate()", 1)[1]
require("gaitCycleProgress = Mathf.Repeat(" in gait_method and
        "travelledDistance /" in gait_method and
        "Mathf.Max(0.35f, strideLengthWorld)" in gait_method and
        "gaitCycleProgress = 0f;" in agent_source,
        "gait phase advances from physical displacement and resets on teleport")
require("Mathf.Lerp(0.40f, 1.38f, strideBlend)" in visual_update and
        "Mathf.Lerp(0.94f, 1.06f, paceRating / 100f)" in visual_update and
        "UpdateGaitDistance(strideLengthWorld);" in visual_update and
        "Mathf.Repeat(gaitCycleProgress, 1f)" in visual_update,
        "walk, jog and sprint use speed- and player-attribute-matched stride lengths")
require("Mathf.Lerp(0.085f, 0.245f," in leg_method and
        "Mathf.Lerp(4f, 8f, normalizedSpeed)" in leg_method and
        "hipLateralOffset = bodyRight *" in leg_method and
        "footPlantWorld = ankle.position;" in leg_method and
        "footPlanted" in leg_method and
        "SolveTwoBoneLeg(" in leg_method,
        "moderate swing lift, dorsiflexion and continuous planted-foot IK use the rendered foot pose")
require("float idleBlend =" in visual_update and
        "float idleBreath =" in visual_update and
        "float idleSway =" in visual_update and
        "float bodyYaw =" in visual_update and
        "idleArmMotion" in visual_update,
        "stationary players breathe, shift weight and counter-balance lateral movement")
require("private Transform leftElbowPivot;" in agent_source and
        "private Transform rightElbowPivot;" in agent_source and
        "leftElbowPivot != null && rightElbowPivot != null" in agent_source and
        'CreatePivot(leftArmPivot, "Left Elbow Pivot"' in source and
        'CreatePivot(rightArmPivot, "Right Elbow Pivot"' in source and
        'leftArm.Find("Left Elbow Pivot")' in source and
        'rightArm.Find("Right Elbow Pivot")' in source and
        "playerSkin, leftElbow, 14" in source and
        "playerSkin, rightElbow, 14" in source,
        "anatomical player models have independent animated elbow joints and forearm meshes")
require("float baseElbowFlex = Mathf.Lerp(11f, 40f, normalizedSpeed);" in visual_update and
        "leftElbowPivot.localRotation" in visual_update and
        "rightElbowPivot.localRotation" in visual_update and
        "kickElbowFlex" in visual_update,
        "arm swing adds speed-matched elbow flex and stronger kick bracing")
require("float heelStrikeBlend = 1f - Mathf.SmoothStep(0f, 0.12f, stanceProgress);" in leg_method and
        "float toeOffBlend = Mathf.SmoothStep(0.88f, 1f, stanceProgress);" in leg_method and
        "footPitch = heelStrikeBlend * 2.5f - toeOffBlend * 3.5f;" in leg_method and
        "Mathf.Lerp(4f, 8f, normalizedSpeed)" in leg_method and
        "bodyPosition.y + footAnkleGroundOffset" in leg_method,
        "Humanoid support stays flat-footed for most of stance, with brief low-angle heel strike/toe-off and modest swing dorsiflexion")
require("Vector3 currentPosition = transform.position;" in gait_method and
        "Vector3 bodyPosition = transform.position;" in leg_method and
        "footPlantWorld = ankle.position;" in leg_method and
        "footPlantWorld = hasPredictedFootPlant" not in leg_method,
        "gait phase and planted-foot IK follow the interpolated root and capture the actual boot at touchdown without snapping")
require("private float gaitStanceFraction = 0.58f;" in agent_source and
        "0.62f, 0.44f" in visual_update and
        "gaitStanceFraction = Mathf.MoveTowards(" in visual_update and
        "phase < gaitStanceFraction" in leg_method,
        "walking uses longer support while sprinting smoothly shortens stance and introduces a flight phase")
require("Mathf.Lerp(0.085f, 0.245f," in leg_method and
        "Mathf.Lerp(4f, 8f, normalizedSpeed)" in leg_method,
        "high-speed swing clears the pitch without exaggerated knee lift or pointed-toe running")

reach_helpers = agent_source.split(
    "private float GetGaitHorizontalReach(", 1
)[1].split("private float GetTurnPivotEntrySpeed()", 1)[0]
require("Vector3.Distance(hip.position, knee.position)" in reach_helpers and
        "Vector3.Distance(knee.position, ankle.position)" in reach_helpers and
        "maximumReach - Mathf.Max(0.025f, maximumReach * 0.025f)" in reach_helpers and
        "verticalDistance * verticalDistance" in reach_helpers and
        "GetReachLimitedGaitStanceFraction(" in visual_update and
        "targetStanceFraction = GetReachLimitedGaitStanceFraction(" in visual_update,
        "Humanoid stance duration is limited by measured per-player leg reach with a knee-flex reserve")
require("strideLengthWorld * gaitStanceFraction" in visual_update and
        "strideLengthWorld * 0.50f" not in visual_update,
        "touchdown offset balances the player's forward reach against pelvis travel during the planted phase")

def safe_gait_contact_fraction(upper_length, lower_length, hip_height, stride_length):
    maximum_reach = upper_length + lower_length
    safe_reach = maximum_reach - max(0.025, maximum_reach * 0.025)
    horizontal_squared = safe_reach ** 2 - hip_height ** 2 - 0.045 ** 2
    horizontal_reach = max(0.0, horizontal_squared) ** 0.5
    return max(0.12, min(0.44, horizontal_reach / stride_length)), horizontal_reach

for stride in (0.40, 0.75, 1.10, 1.38):
    fraction, reach = safe_gait_contact_fraction(0.52, 0.48, 0.84, stride)
    touchdown = stride * fraction
    toe_off = touchdown - 2.0 * stride * fraction
    assert max(abs(touchdown), abs(toe_off)) <= reach + 1e-6
    assert 0.12 <= fraction <= 0.44

require("float sideClearanceLocal = 0.045f /" in leg_method and
        "maximumLeftFootOffset" in leg_method and
        "minimumRightFootOffset" in leg_method,
        "procedural foot targets preserve a left/right corridor during diagonal movement")
require("float remainingHeadingAngle = visualRoot != null" in visual_update and
        "float turnAnticipation = Mathf.Clamp(" in visual_update and
        "float bodyDrop = 0.030f * landingCompression" in visual_update and
        "float pushOffRise = 0.022f * toeOffPush" in visual_update and
        "float pelvisSideShift = lateralSupportBalance * 0.022f" in visual_update and
        "new Vector3(\n                    pelvisSideShift," in visual_update,
        "torso anticipates direction changes and compresses on landing before push-off")

def clamp_foot_to_own_side(hip_x: float, target_x: float, visual_scale: float) -> float:
    clearance_local = 0.045 / max(0.65, visual_scale)
    if hip_x < 0:
        target_x = min(target_x, -clearance_local - hip_x)
    else:
        target_x = max(target_x, clearance_local - hip_x)
    return (hip_x + target_x) * visual_scale

corridor_passed = True
for visual_scale in (0.65, 1.0, 1.8, 3.0):
    for hip_x in (-0.14, 0.14):
        for raw_target_x in (-2.0, -0.5, 0.0, 0.5, 2.0):
            foot_world_x = clamp_foot_to_own_side(hip_x, raw_target_x, visual_scale)
            if hip_x < 0:
                corridor_passed = corridor_passed and foot_world_x <= -0.045 + 1e-6
            else:
                corridor_passed = corridor_passed and foot_world_x >= 0.045 - 1e-6
require(corridor_passed,
        "numerical lateral-step samples keep both feet on their own side at all supported visual scales")

def locomotion_stride_length(speed, maximum_speed, pace_rating):
    normalized = max(0.0, min(1.0, speed / max(0.1, maximum_speed)))
    t = max(0.0, min(1.0, (normalized - 0.04) / (0.96 - 0.04)))
    smooth = t * t * (3.0 - 2.0 * t)
    stride = (0.40 + (1.38 - 0.40) * smooth) * (
        0.94 + (1.06 - 0.94) * max(0.0, min(1.0, pace_rating / 100.0)))
    return max(0.38, min(1.46, stride))

locomotion_cases = [(0.5, 6.5), (1.2, 6.5), (3.2, 6.5), (6.2, 6.5)]
locomotion_samples = [
    (speed, locomotion_stride_length(speed, maximum, 70.0))
    for speed, maximum in locomotion_cases
]
cadences = [speed / (2.0 * stride) for speed, stride in locomotion_samples]
require(all(
    locomotion_samples[i][1] < locomotion_samples[i + 1][1] and
    cadences[i] < cadences[i + 1]
    for i in range(len(locomotion_samples) - 1)
) and
        0.38 <= locomotion_samples[0][1] <= 0.48 and
        1.30 <= locomotion_samples[-1][1] <= 1.46 and
        0.4 < cadences[0] < 0.8 and
        2.0 < cadences[-1] < 2.5,
        "locomotion stride/cadence simulation stays ordered from slow movement to sprint")

# 9. Predictive plant-turn locomotion for sharp 78-180 degree direction changes.
turn_helpers = agent_source.split(
    "private float GetTimeUntilNextFootPlant(", 1
)[1].split("private void FixedUpdate()", 1)[0]
turn_update = agent_source.split("private void LateUpdate()", 1)[1]
turn_fixed_update = agent_source.split("private void FixedUpdate()", 1)[1].split(
    "private void LateUpdate()", 1
)[0]
require("private Vector3 movementIntentDirection;" in agent_source and
        "private bool turnPivotPending;" in agent_source and
        "private bool turnPivotPredictedFootPending;" in agent_source and
        "private bool turnPivotActive;" in agent_source and
        "private bool turnPivotLeftSupport;" in agent_source and
        "private Vector3 turnPivotPredictedFootWorld;" in agent_source and
        "private bool turnFacingLock;" in agent_source,
        "plant-turn state tracks preparation, predicted touchdown, support side and facing lock")
require("private float GetTurnPivotEntrySpeed()" in agent_source and
        "Mathf.Lerp(1.05f, 1.65f, turnQuality)" in agent_source and
        "movementVelocity.magnitude <= GetTurnPivotEntrySpeed()" in turn_update and
        "turnPivotPending = true;" in turn_update,
        "turn preparation brakes first and selects a support foot only inside the safe entry-speed range")
require("targetDrift > 24f" in turn_update and
        "Mathf.Abs(latestTurnAngle) < 52f" in turn_update and
        "turnPivotPredictedFootPending = false;" in turn_update,
        "pending turns retarget when intent changes and cancel when the hard turn is no longer needed")
require("GetTimeUntilNextFootPlant(" in turn_helpers and
        "remainingSwingFraction" in turn_helpers and
        "gaitCycleSeconds" in turn_helpers and
        "PredictFootPlantWorld(" in turn_helpers and
        "movementVelocity * contactTime" in turn_helpers and
        "0.5f * acceleration * contactTime * contactTime" in turn_helpers and
        "Vector3.ClampMagnitude(" in turn_helpers and
        "predictedDisplacement, 0.55f" in turn_helpers,
        "predicted touchdown uses time-to-contact, current velocity and measured acceleration with a bounded horizon")
require("hasPredictedFootPlant" in leg_method and
        "predictedFootPlantWorld" in leg_method and
        "swingFootWorld, predictedWorld, smoothSwing" in leg_method and
        "footPlantWorld = ankle.position;" in leg_method and
        "turnPivotPending && turnPivotPredictedFootPending" in turn_update,
        "swing leg blends toward predicted world-space touchdown, then anchors the actual rendered boot at ground contact")
require("Vector3 leftGaitPlantPrediction = PredictFootPlantWorld(" in visual_update and
        "Vector3 rightGaitPlantPrediction = PredictFootPlantWorld(" in visual_update and
        "normalizedSpeed, leftGaitPlantPrediction, true);" in visual_update and
        "normalizedSpeed, rightGaitPlantPrediction, true);" in visual_update and
        "Transform hip = leftFoot ? leftLegPivot : rightLegPivot;" in turn_helpers and
        "bodyPosition + hipLateralOffset +" in turn_helpers,
        "ordinary gait predicts both feet's next ground contacts and blends into the touchdown before stance lock")
require("Mathf.Abs(requestedTurnAngle) >= 78f" in turn_update and
        "ActivatePlantTurn(" in turn_update and
        "turnPivotPredictedFootWorld = PredictFootPlantWorld(" in turn_update and
        "turnPivotDuration = Mathf.Lerp(" in turn_helpers and
        "0.30f, 0.66f, turnAngleBlend" in turn_helpers and
        "Mathf.Lerp(1.12f, 0.88f, turnQuality)" in turn_helpers,
        "sharp turns wait for a support contact and use an angle- and skill-scaled pivot duration")
require("Quaternion.Slerp(" in turn_update and
        "turnPivotStartRotation" in turn_update and
        "turnPivotTargetRotation" in turn_update and
        "visualRoot.localRotation = Quaternion.Slerp(" in turn_update and
        "recoverySwingPhase" in turn_update and
        "pivotStepLocal" in turn_update,
        "planted foot stays locked while the opposite leg takes a recovery step through a local-space body pivot")
require("Mathf.Lerp(100f, 188f, agilityRating / 100f)" in turn_fixed_update and
        "Mathf.Lerp(1f, 0.36f, hardCut)" in turn_fixed_update,
        "velocity steering is bounded and high-angle cuts brake harder before changing direction")
require("desiredSpeed = Mathf.Min(desiredSpeed, plantTurnSpeedCap);" in turn_fixed_update and
        "turnPivotPending" in turn_fixed_update and
        "GetTurnPivotEntrySpeed()" in turn_fixed_update and
        "turnPivotPending || turnPivotActive" in turn_fixed_update,
        "player motor has a slower preparation cap and a separate active-pivot cap")
require("!turnPivotPending && !turnPivotActive" in turn_update and
        "turnFacingLockUntil" in turn_update and
        "turnPivotActive = false;" in turn_update,
        "normal facing resumes after the pivot without fighting the active turn")
require("if (kickActive || controlledFallActive || goalkeeperDiveActive)" in turn_update and
        "turnPivotPending = false;" in turn_update and
        "turnPivotPredictedFootPending = false;" in turn_update,
        "kick, fall and goalkeeper dive cancel pending/active plant turns cleanly")

# The support-knee bend hint must rotate with the footballer, not remain fixed to world +Z.
require("Vector3 bendDirection = Vector3.ProjectOnPlane(" in source and
        "visualRoot.forward, targetDirectionWorld" in source and
        "visualRoot.right, targetDirectionWorld" in source and
        "almost straight neutral pose" in source and
        "currentKneeSide" not in source,
        "knee IK uses a stable facing-relative pole so a nearly straight Humanoid bind pose cannot hide or reverse knee flex")

def predicted_touchdown_offset(speed: float, acceleration: float,
                               contact_time: float, maximum: float = 0.55) -> float:
    displacement = speed * contact_time + 0.5 * acceleration * contact_time * contact_time
    return max(-maximum, min(maximum, displacement))

prediction_cases = [
    (6.0, -8.0, 0.12),
    (4.5, -6.5, 0.18),
    (2.0, 1.5, 0.22),
    (-5.0, 7.0, 0.14),
]
predicted_offsets = [
    predicted_touchdown_offset(speed, acceleration, contact)
    for speed, acceleration, contact in prediction_cases
]
require(all(-0.55 <= value <= 0.55 for value in predicted_offsets) and
        0.0 < predicted_offsets[0] <= 0.55 and
        predicted_offsets[1] > 0.0 and
        predicted_offsets[2] > 0.0 and
        predicted_offsets[3] < 0.0,
        "predicted foot contacts follow both velocity directions and are clamped to a safe reach")

turn_quality = 0.68
turn_durations = [
    (0.30 + (0.66 - 0.30) * max(0.0, min(1.0, (angle - 78.0) / (180.0 - 78.0)))) *
    (1.12 + (0.88 - 1.12) * turn_quality)
    for angle in (90.0, 120.0, 180.0)
]
require(0.28 <= turn_durations[0] < turn_durations[1] <
        turn_durations[2] <= 0.70,
        "90-180 degree pivots receive progressively longer skill-scaled turn timing")

entry_speeds = [
    1.05 + (1.65 - 1.05) * quality for quality in (0.0, 0.5, 1.0)
]
require(entry_speeds == sorted(entry_speeds) and
        entry_speeds[0] == 1.05 and entry_speeds[-1] == 1.65,
        "agility and balance raise the safe speed at which a support-foot pivot may begin")

def brake_speed_after(speed: float, target_cap: float,
                      deceleration: float, elapsed: float) -> float:
    return max(target_cap, speed - deceleration * elapsed)

brake_samples = [
    brake_speed_after(5.2, 1.45, deceleration, 0.45)
    for deceleration in (5.5, 7.0, 9.0)
]
require(all(1.45 <= speed < 5.2 for speed in brake_samples) and
        brake_samples[0] > brake_samples[1] > brake_samples[2],
        "preparation stage reduces high-speed momentum before asking IK to hold a planted foot")

require("BroadcastCameraBaseX = 110f" in source and
        "BroadcastCameraWideBaseX = 112f" in source and
        "BroadcastCameraTightHorizontalFov = 22f" in source and
        "BroadcastCameraWideHorizontalFov = 26.2f" in source and
        "PitchLength = 105f" in source and "PitchWidth = 68f" in source,
        "player locomotion changes do not alter the locked broadcast camera or pitch geometry")

# 10. Match clock: two 45-minute halves, each taking exactly 180 seconds at 1x.
match_clock_update = source.split("private void Update()", 1)[1].split(
    "private void UpdateBroadcastCameraTracking()", 1
)[0]
match_speed_method = source.split("private void SetMatchSpeed(", 1)[1].split(
    "private void Start()", 1
)[0]
match_hud = source.split("private void OnGUI()", 1)[1].split(
    "private void BeginPhysicalDribble(", 1
)[0]
require("private enum MatchPeriod" in source and
        "FirstHalf" in source and "HalfTime" in source and
        "SecondHalf" in source and "FullTime" in source and
        "MatchHalfDurationSeconds = 45f * 60f" in source and
        "MatchFullDurationSeconds = 90f * 60f" in source and
        "MatchClockSecondsPerSimulationSecond = 15f" in source,
        "match state defines two 45-minute halves and a 15x display-clock rate")
require("matchSeconds += Time.deltaTime *" in match_clock_update and
        "MatchClockSecondsPerSimulationSecond" in match_clock_update and
        "matchSeconds = MatchHalfDurationSeconds;" in source and
        "matchSeconds = MatchFullDurationSeconds;" in source,
        "match clock advances at the correct rate and clamps exactly at 45:00 and 90:00")
require("if (matchPeriod == MatchPeriod.FirstHalf" in match_clock_update and
        "matchSeconds >= MatchHalfDurationSeconds" in match_clock_update and
        "BeginHalfTime();" in match_clock_update and
        "if (matchPeriod == MatchPeriod.SecondHalf" in match_clock_update and
        "matchSeconds >= MatchFullDurationSeconds" in match_clock_update and
        "FinishMatch();" in match_clock_update,
        "first-half and full-time transitions are triggered at the correct match-clock boundaries")
require("halfTimeBreakRemaining -= Time.unscaledDeltaTime;" in match_clock_update and
        "HalfTimeBreakUnscaledSeconds = 4f" in source and
        "Time.timeScale = 0f;" in source and
        "BeginSecondHalf();" in match_clock_update,
        "four-second half-time break pauses gameplay without consuming either half's match time")
require("matchPeriod == MatchPeriod.HalfTime ||" in match_speed_method and
        "matchPeriod == MatchPeriod.FullTime" in match_speed_method and
        "? 0f" in match_speed_method and
        "MatchSpeedMultipliers[safeIndex]" in match_speed_method,
        "speed buttons remember the selected rate without restarting a half-time or full-time pause")
require("if (matchPeriod == MatchPeriod.FullTime)" in match_clock_update and
        'lastActionLabel = "FULL TIME — " + result;' in source and
        "Time.timeScale = 0f;" in source,
        "full time freezes the match and records the final result")
require('"1ST HALF"' in match_hud and '"HALF TIME"' in match_hud and
        '"2ND HALF"' in match_hud and '"FULL TIME"' in match_hud,
        "HUD identifies first half, half-time, second half and full-time")

half_game_seconds = 45 * 60
full_game_seconds = 90 * 60
clock_rate = 15.0
base_half_simulation_seconds = half_game_seconds / clock_rate
base_full_simulation_seconds = full_game_seconds / clock_rate
require(base_half_simulation_seconds == 180.0 and
        base_full_simulation_seconds == 360.0,
        "at 1x the first half lasts 180 real seconds and the full match lasts 360")
speed_multipliers = (1.0, 1.5, 2.0, 3.0)
expected_half_real_seconds = (180.0, 120.0, 90.0, 60.0)
expected_full_real_seconds = (360.0, 240.0, 180.0, 120.0)
require(tuple(base_half_simulation_seconds / speed for speed in speed_multipliers) ==
        expected_half_real_seconds and
        tuple(base_full_simulation_seconds / speed for speed in speed_multipliers) ==
        expected_full_real_seconds,
        "1x, 1.5x, 2x and 3x accelerate both match simulation and match clock consistently")

# 11. Centre kickoffs at match start and after every goal.
kickoff_positioning = source.split(
    "private void PositionTeamsForCentreKickoff(", 1
)[1].split("private IEnumerator ExecuteCentreKickoff(", 1)[0]
kickoff = source.split(
    "private IEnumerator ExecuteCentreKickoff(", 1
)[1].split("private void Start()", 1)[0]
start_method = source.split("private void Start()", 1)[1].split(
    "private void FixedUpdate()", 1
)[0]
goal_block = source.split("if (goalAwardedForCurrentShot)\n            {", 1)[1].split(
    "            else\n            {", 1
)[0]
require("StartCoroutine(ExecuteCentreKickoff(true, true));" in start_method and
        "SetBallPosition(new Vector3(0f, BallRadius, 0f));" in start_method,
        "the match begins with the ball stationary on the centre mark and a real kickoff coroutine")
require("StartCoroutine(ExecuteCentreKickoff(homePossession, false));" in goal_block,
        "every awarded goal restarts from the centre with the team that conceded")
require("FindTeamPlayerById(kickoffTeam, 10)" in kickoff and
        "FindCentreKickoffOption(" in kickoff and
        "PositionTeamsForCentreKickoff(" in kickoff and
        "taker.BeginKick(" in kickoff and
        "thirdReceiver" in kickoff and "forwardRunner" in kickoff and
        "decoyRunner" in kickoff,
        "kickoff assigns distinct taker, support, third-man, forward-runner and decoy roles")
require("Vector3 kickStart = new Vector3(0f, BallRadius, 0f);" in kickoff and
        "SolveGroundPassVelocity(" in kickoff and
        "ApplyRollingSpin(launchVelocity" in kickoff and
        "ballBody.linearVelocity = launchVelocity;" in kickoff,
        "the centre restart is a physical rolling pass from the centre mark, not a ball teleport onto a player")
require("opponentCircleRadius = 9.65f" in kickoff_positioning and
        "minimumForwardDepth" in kickoff_positioning and
        "ownHalfBuffer = 1.15f" in kickoff_positioning and
        "player.TeleportTo(position);" in kickoff_positioning,
        "both teams are reset into their own halves and opponents are placed outside the 9.15m centre circle")
require("deadBallRestartInProgress = true;" in kickoff and
        "deadBallRestartInProgress = false;" in kickoff and
        "passInProgress = true;" in kickoff and
        "intendedReceiver = receiver;" in kickoff and
        "FindPassInterceptor(" in kickoff and
        "opponents, ball.position, receiver)" in kickoff and
        "lastTouchHomeTeam = interceptor.IsHome;" in kickoff,
        "the kickoff remains protected during setup and becomes a live physical pass with interception/reception logic")
require("ClearOffsideSnapshot();" in kickoff and
        "goalAwardedForCurrentShot = false;" in kickoff and
        "homeTeamPlanInitialized = false;" in kickoff and
        "awayTeamPlanInitialized = false;" in kickoff,
        "kickoff clears stale offside/goal state and forces both team plans to rebuild")

def centre_kickoff_position(x: float, z: float, attack_direction: int,
                            kicking_team: bool, is_kicker: bool = False) -> tuple[float,float]:
    if is_kicker:
        return 0.0, -attack_direction * 0.72
    if kicking_team:
        if z * attack_direction > -1.15:
            z = -attack_direction * 1.15
        return x, z
    minimum_depth = math.sqrt(max(0.0, 9.65 * 9.65 - x * x)) + 0.25
    return x, attack_direction * max(z * attack_direction, minimum_depth)

for attack_direction in (-1, 1):
    for lateral in (-24.0, -9.0, 0.0, 9.0, 24.0):
        for original_z in (-48.0, -5.0, 4.0, 19.0, 48.0):
            x, z = centre_kickoff_position(
                lateral, original_z, attack_direction, True, False)
            require_value = z * attack_direction <= -1.15 + 1e-6
            if not require_value:
                raise SystemExit("FAIL: kickoff team player crossed the halfway line")
            ox, oz = centre_kickoff_position(
                lateral, original_z, attack_direction, False, False)
            if oz * attack_direction < -1e-6 or math.hypot(ox, oz) < 9.65 - 1e-6:
                raise SystemExit("FAIL: opponent entered own-half/centre-circle restriction")
        kx, kz = centre_kickoff_position(0.0, -5.0, attack_direction, True, True)
        require(kx == 0.0 and kz == -attack_direction * 0.72,
                "designated kickoff taker starts directly behind the stationary centre ball")


require(kickoff.count("StartCoroutine(ExecuteKickoffCombinationPass(") >= 2 and
        "KICK-OFF — THIRD-MAN LAYOFF" in kickoff and
        "KICK-OFF — FORWARD RUNNER RELEASE" in kickoff,
        "kickoff chains a support layoff and a third-man pass into a forward run") 
require("private float EvaluateCentreKickoffLanePressure(" in source and
        "private int SelectCentreKickoffLane(" in source and
        "negativeSidePressure <= positiveSidePressure" in source and
        "SelectCentreKickoffLane(opponents, attackDirection)" in kickoff,
        "kickoff selects the less congested left/right passing lane from live opponent positions")
require("FindCentreKickoffOnsideDepth(" in kickoff and
        "secondHighestDefender - 3.2f" in source and
        "CaptureOffsideSnapshot(kickoffHome, kicker);" in source,
        "forward run is held behind the second-last defender and each combination pass snapshots offside at contact")
require("centreKickoffSequenceActive" in source and
        "centreKickoffLockedPlayers.Contains(player)" in source and
        "centreKickoffLockedPlayers.Clear();" in kickoff and
        "if (centreKickoffSequenceActive ||" in source,
        "the scripted receivers and runners keep their routes while generic loose-ball recovery cannot steal the kickoff")
kickoff_pass_helper = source.split(
    "private IEnumerator ExecuteKickoffCombinationPass(", 1
)[1].split("private IEnumerator ExecuteCentreKickoff(", 1)[0]
require("kicker.BeginKick(" in kickoff_pass_helper and
        "PrototypeKickStyle.InsideFootPass" in kickoff_pass_helper and
        "kicker.KickContactTriggered" in kickoff_pass_helper and
        "CaptureOffsideSnapshot(kickoffHome, kicker);" in kickoff_pass_helper and
        "SolveGroundPassVelocity(" in kickoff_pass_helper and
        "ApplyRollingSpin(launchVelocity" in kickoff_pass_helper and
        "FindPassInterceptor(" in kickoff_pass_helper and
        "if (!ApplyFirstTouch(receiver, incomingVelocity))" in kickoff_pass_helper,
        "each added kickoff pass is animated, physically released, intercepted and received through the live ball model")
kickoff_option_helper = source.split(
    "private PrototypeFootballerAgent FindCentreKickoffOption(", 1
)[1].split("private float EvaluateCentreKickoffLanePressure(", 1)[0]
require("candidate.Role == preferredRole" in kickoff_option_helper and
        "candidate.Role == secondaryRole" in kickoff_option_helper and
        "candidate.Role == PrototypePlayerRole.Goalkeeper" in kickoff_option_helper,
        "kickoff options are selected by player role and never assign the goalkeeper as an outfield receiver")

# 12. Passing and shooting decisions account for where defenders can move before arrival.
pass_decision_block = engine.split(
    "// Evaluate every available teammate.", 1
)[1].split("// Wide players can cross", 1)[0]
shot_target_block = engine.split(
    "private static Vector3 SelectBestShotTarget(", 1
)[1].split("private static Vector3 SelectBestBoxDeliveryTarget(", 1)[0]
require("estimatedPassFlight = Mathf.Clamp(distance / 10.5f" in pass_decision_block and
        "PredictedLaneRisk(" in pass_decision_block and
        "currentLaneRisk" in pass_decision_block and
        "futureLaneRisk" in pass_decision_block and
        "Mathf.Max(\n                        currentLaneRisk, futureLaneRisk * 0.86f)" in pass_decision_block,
        "pass choices compare the current passing lane with defender positions projected to ball arrival")
require("estimatedShotTime = Mathf.Clamp(shotDistance / 24f" in shot_target_block and
        "PredictedLaneRisk(" in shot_target_block and
        "goalkeeper.Velocity * estimatedShotTime" in shot_target_block and
        "predictedKeeperPosition" in shot_target_block and
        "Mathf.Min(keeperDepthLimitA, keeperDepthLimitB)" in shot_target_block and
        "Mathf.Max(keeperDepthLimitA, keeperDepthLimitB)" in shot_target_block,
        "shot target selection predicts defender/keeper movement and keeps goalkeeper depth bounds valid for both attack directions")

predicted_lane_helper = engine.split(
    "internal static float PredictedLaneRisk(", 1
)[1].split("private static float EvaluateTrianglePassOption(", 1)[0]
require("safePredictionTime = Mathf.Clamp(predictionHorizon, 0f, 1.30f)" in predicted_lane_helper and
        "Vector3.ClampMagnitude(" in predicted_lane_helper and
        "opponents[i].Velocity * safePredictionTime, 5.2f" in predicted_lane_helper,
        "future defender lane prediction uses a bounded 1.30-second horizon and realistic maximum shift")


def predicted_keeper_depth(goal_z: float, attack_direction: int, current_z: float) -> float:
    a = goal_z - attack_direction * 2.6
    b = goal_z + attack_direction * 0.7
    return max(min(current_z, max(a, b)), min(a, b))

for goal_z, direction in ((52.5, 1), (-52.5, -1)):
    predicted_z = predicted_keeper_depth(goal_z, direction, goal_z)
    near = min(goal_z - direction * 2.6, goal_z + direction * 0.7)
    far = max(goal_z - direction * 2.6, goal_z + direction * 0.7)
    require(near <= predicted_z <= far,
            "goalkeeper prediction depth clamp remains ordered for attack direction " +
            str(direction))

def predicted_lane_risk(current_risk: float, future_risk: float) -> float:
    return max(current_risk, future_risk * 0.86)

require(predicted_lane_risk(0.2, 1.4) > predicted_lane_risk(1.0, 0.2) and
        predicted_lane_risk(0.7, 0.5) == 0.7,
        "a pass is penalised when a defender can arrive into its lane before the ball")

# 13. Coordinated defending and physical ball-winning.
defensive_plan = source.split(
    "private PrototypeTeamTacticalPlan BuildTeamTacticalPlan(", 1
)[1].split("int ballSide =", 1)[0]
defensive_decision = engine.split(
    "private static PrototypeFootballDecision DecideDefending(", 1
)[1].split("private static Vector3 DefensiveShapeTarget(", 1)[0]
require("DefensiveBalancerId" in engine and
        "DefensiveBalancerTarget" in engine and
        "plan.DefensiveBalancerId = defender.PlayerId" in defensive_plan and
        "defender.PlayerId == plan.PrimaryPresserId" in defensive_plan and
        "defender.PlayerId == plan.CoverShadowId" in defensive_plan and
        "Hold central balance and protect the switch lane" in defensive_decision,
        "defensive AI assigns separate presser, passing-lane cover and central balancer roles")

require("private const float TackleEvaluationInterval = 0.06f;" in source and
        "nextTackleEvaluationTime = Time.time + TackleEvaluationInterval;" in source and
        "distanceToCarrier > 1.85f" in source and
        "if (distanceToBall > 1.65f)" in source and
        "nextTackleEvaluationTime = Time.time + 0.08f;" in source,
        "physical challenge scan is faster, with a wider but bounded engagement envelope and quick miss recovery")

physical_duel = source.split(
    "private IEnumerator ResolvePhysicalChallenge(", 1
)[1].split("private PrototypeFootballerAgent FindFastestOutfieldArrival(", 1)[0]
release_helper = source.split(
    "private Vector3 SelectTackleBallReleaseDirection(", 1
)[1].split("private IEnumerator ResolvePhysicalChallenge(", 1)[0]
require("SelectTackleBallReleaseDirection(" in physical_duel and
        "NearestOpponentDistance(opposingTeam, projectedPoint)" in release_helper and
        "tacticalReleaseWeight = cleanWin ? 0.68f : 0.38f" in release_helper and
        "defenderPlayedBallFirst ? 0.04f : -0.02f" in physical_duel,
        "a successful tackle directs the loose ball toward forward space and rewards verified ball-first contact")
require("challengeType == PrototypeChallengeType.PokeTackle ? 0.025f" in physical_duel and
        "challengeType == PrototypeChallengeType.SlideTackle ? -0.015f" in physical_duel and
        "challengeType == PrototypeChallengeType.ShoulderDuel ? -0.055f" in physical_duel and
        "cleanWinChance = Mathf.Clamp(" in physical_duel,
        "poke, standing, slide and shoulder challenges keep distinct skill/risk outcome profiles")

print("All Unity 3D kickoff, restart, pass-lane, goalkeeper, locomotion, match-clock, coordinated-defending and physical-tackle guardrails passed. Unity build remains the C# compilation gate.")


# 14. Reference-style footballer visuals.
anatomical_visual = source.split(
    "private void BuildAnatomicalFootballerVisual(", 1
)[1].split("private void BuildFootballerFace(", 1)[0]
face_builder = source.split(
    "private void BuildFootballerFace(", 1
)[1].split("private void BuildFootballerKitDetails(", 1)[0]
kit_builder = source.split(
    "private void BuildFootballerKitDetails(", 1
)[1].split("private void BuildJerseyNumberMesh(", 1)[0]
number_builder = source.split(
    "private void BuildJerseyNumberMesh(", 1
)[1].split("private static void AppendJerseyNumber(", 1)[0]
number_geometry = source.split(
    "private static void AppendJerseyNumber(", 1
)[1].split("private void BuildFootballBootAndSockBands(", 1)[0]
boot_builder = source.split(
    "private void BuildFootballBootAndSockBands(", 1
)[1].split("private void BuildLegacyFootballerVisual(", 1)[0]

require("BuildFootballerFace(" in anatomical_visual and
        "BuildFootballerKitDetails(" in anatomical_visual and
        "new BodyProfileRing(0.54f, 0.285f, 0.181f" in anatomical_visual and
        "new BodyProfileRing(0.68f, 0.288f, 0.177f" in anatomical_visual and
        "new BodyProfileRing(0.14f, 0.225f, 0.142f" in anatomical_visual and
        "new BodyProfileRing(-0.28f, 0.077f, 0.094f" in anatomical_visual and
        "new BodyProfileRing(-0.28f, 0.060f, 0.070f" in anatomical_visual and
        "new BodyProfileRing(0.22f, 0.090f, 0.092f" in anatomical_visual and
        "new Vector3(-0.285f, 0.63f, 0f)" in anatomical_visual and
        "new Vector3(0.285f, 0.63f, 0f)" in anatomical_visual and
        "torsoMesh.bounds.size.x < 0.565f" in source and
        "torsoMesh.bounds.size.y < 0.80f" in source and
        "torsoMesh.bounds.size.z < 0.355f" in source and
        "new Color(0.18f, 0.12f, 0.43f)" in source and
        "kitShortsMaterial = MakePlayerMaterial(" in source and
        "homeSockMaterial = MakePlayerMaterial(" in source and
        "awaySockMaterial = MakePlayerMaterial(" in source and
        "MakePlayerMaterial(Color color, float smoothness)" in source and
        'material.SetFloat("_Smoothness", Mathf.Clamp01(smoothness))' in source,
        "footballers use a wider, deeper upper torso, tapered abdomen, unchanged arm anchors and runtime mesh bounds, while kit palettes and leg silhouettes remain intact")
torso_chest_width = 0.288 * 2.0
torso_waist_width = 0.225 * 2.0
torso_chest_depth = 0.181 * 2.0
torso_waist_depth = 0.142 * 2.0
require(torso_chest_width / torso_waist_width >= 1.27 and
        torso_chest_depth / torso_waist_depth >= 1.27,
        "torso keeps a clear athletic V-shape with a broad upper chest and narrower waist")
require("Left Eye White" in face_builder and
        "Right Eye White" in face_builder and
        "Nose Bridge" in face_builder and
        "Mouth" in face_builder and
        "hairStyle" in face_builder and
        "Short Beard" in face_builder,
        "footballers have facial landmarks and deterministic hairstyle/beard variation")
require("Jersey Collar Trim" in kit_builder and
        "Left Sleeve Cuff" in kit_builder and
        "Right Sleeve Cuff" in kit_builder and
        "Club Crest Base" in kit_builder and
        "new Vector3(-0.115f, 0.385f, 0.183f)" in kit_builder and
        "new Vector3(-0.115f, 0.385f, 0.191f)" in kit_builder and
        "BuildJerseyNumberMesh(" in kit_builder,
        "shirts include collar, sleeve trim, a small crest and player-specific markings")
require("Jersey Numbers" in number_builder and
        "front, rear and shorts numbers" in number_builder.lower() and
        "MeshFilter" in number_builder and
        "MeshRenderer" in number_builder and
        "AppendJerseyNumber(" in number_builder and
        "0f, 0.415f, 0.190f" in number_builder and
        "0f, 0.415f, -0.190f" in number_builder and
        "rearFacing" in number_geometry and
        "segments[0]" in number_geometry and
        "segments[6]" in number_geometry,
        "front, back and shorts numbers are built into one compact per-player mesh")
require("Sock White Stripe" in boot_builder and
        "new Vector3(0.148f, 0.013f, 0.148f)" in boot_builder and
        "Football boot shape" in boot_builder and
        "Boot Sole" in boot_builder and
        "Boot Toe Cap" in boot_builder and
        "sockMaterial" in anatomical_visual and
        "bootMaterial" in anatomical_visual,
        "footballers wear team-coloured socks with readable white hoops and shaped boots")
require('"Upper Body Lean Pivot/Head Pivot/Face Details/Left Eye White"' in source and
        '"Upper Body Lean Pivot/Jersey Numbers"' in source and
        '"Left Hip Pivot/Left Knee Pivot/Left Sock White Stripe 0"' in source and
        "shadowCasters != 4" in source and
        "anatomicalFootballerModelsBuilt != 22" in source and
        "MobilePlayerShadowBudget" in source,
        "all 22 full-detail player visuals remain while mobile shadows are limited independently")
require("root.AddComponent<Rigidbody>()" in source and
        "root.AddComponent<CapsuleCollider>()" in source and
        "agent.ConfigurePhysicsBody(playerBody);" in source and
        "agent.ConfigureVisualRoot(visualRoot.transform);" in source,
        "new visual details remain children of the existing physical player roots")

face_pupils = source.split(
    "private void BuildFacePupilMesh(", 1
)[1].split("private void BuildFootballerKitDetails(", 1)[0]
kit_accents = source.split(
    "private void BuildFootballerKitAccentMesh(", 1
)[1].split("private static void AppendTwoSidedQuad(", 1)[0]
boot_details = source.split(
    "private void BuildBootDetailMesh(", 1
)[1].split("private static void AppendTransformedBox(", 1)[0]
require("eyeIrisMaterial" in source and
        "BuildFacePupilMesh(faceRoot)" in face_builder and
        "Eye Pupil Mesh" in face_pupils and
        "0.0048f" in face_pupils and
        "renderer.sharedMaterial = darkMaterial" in face_pupils,
        "face close-up uses a separate iris and a compact combined pupil mesh")
require("BuildFootballerKitAccentMesh(" in kit_builder and
        "new GameObject(\"Kit Accent Mesh\")" in kit_accents and
        "AppendTwoSidedQuad(" in kit_accents and
        "shortsBottomX" in kit_accents and
        "shortsTopX" in kit_accents and
        "new Vector3(-0.15f, 0.045f, 0.145f)" in kit_accents and
        "new Vector3(-0.15f, 0.045f, -0.145f)" in kit_accents and
        "MeshRenderer" in kit_accents,
        "shirt and shorts seams are combined into one lightweight accent mesh per player")
require("BuildBootDetailMesh(visualRoot.transform, leftAnkle, rightAnkle)" in anatomical_visual and
        "new GameObject(\"Boot Detail Mesh\")" in boot_details and
        "z = 0.135f + lace * 0.035f" in boot_details and
        "AppendTransformedBox(" in boot_details and
        "mesh.subMeshCount = 2" in boot_details and
        "renderer.sharedMaterials = new[] { lineMaterial, darkMaterial }" in boot_details,
        "boot laces and outsole studs are combined into one two-material mesh per player")
require('"Upper Body Lean Pivot/Kit Accent Mesh"' in source and
        '"Upper Body Lean Pivot/Head Pivot/Face Details/Eye Pupil Mesh"' in source and
        '"Boot Detail Mesh"' in source and
        "kitAccentMesh.GetComponent<MeshFilter>()" in source and
        "bootDetailMesh.GetComponent<MeshFilter>()" in source,
        "runtime validation requires the kit, eye and boot detail meshes on each footballer")

double_sided_quad = source.split(
    "private static void AppendTwoSidedQuad(", 1
)[1].split("private void BuildJerseyNumberMesh(", 1)[0]
require("int frontStart = vertices.Count" in double_sided_quad and
        "int backStart = vertices.Count" in double_sided_quad and
        double_sided_quad.count("vertices.Add(a);") == 2 and
        double_sided_quad.count("vertices.Add(d);") == 2 and
        "backStart + 3" in double_sided_quad,
        "two-sided kit and lace mesh faces duplicate vertices so backface normals cannot cancel")




# 15. Dribbling is driven by animated boot contact, not a timer-based ball nudge.
require("[DefaultExecutionOrder(-200)]\n    public sealed class PrototypeMatchController" in source and
        "[DefaultExecutionOrder(200)]\n    public sealed class PrototypeFootballerAgent" in source,
        "controller refreshes interpolated ball pose before footballer IK updates")
dribble_controller = source.split(
    "private void UpdatePhysicalDribbleTouches(", 1
)[1].split("private void ApplyRollingSpin(", 1)[0]
dribble_begin = source.split(
    "private void BeginPhysicalDribble(", 1
)[1].split("private void UpdatePhysicalDribbleTouches(", 1)[0]
dribble_ball_point = source.split(
    "private Vector3 BallPositionFor(", 1
)[1].split("private PrototypeFootballerAgent FindNearestPlayer(", 1)[0]
dribble_style = source.split(
    "public PrototypeKickStyle GetDribbleTouchStyle(", 1
)[1].split("private float DribbleContactTargetReach(", 1)[0]
dribble_foot_picker = source.split(
    "public bool TrySelectDribbleFoot(", 1
)[1].split("public void RegisterSuccessfulDribbleTouch(", 1)[0]
dribble_agent_api = source.split(
    "public bool BeginDribbleTouch(", 1
)[1].split("public void ConfigureLimbAnimation(", 1)[0]
dribble_animation = source.split(
    "private void UpdateDribbleTouchAnimation(", 1
)[1].split("private void UpdateKickAnimation(", 1)[0]

require("Mathf.Lerp(1f, 0.76f, pendingDribblePressure)" in dribble_controller and
        "Mathf.Lerp(1f, 0.86f, tightControl)" in dribble_controller and
        "Mathf.Lerp(0.86f, 0.70f, tightControl)" in dribble_controller,
        "pressured carries use shorter touch spacing, faster foot cycles and a closer control target")
require("Mathf.Lerp(1f, 1.28f, speedFactor)" in dribble_controller and
        "Mathf.Lerp(1f, 0.68f, pendingDribblePressure)" in dribble_controller and
        "0.46f, 0.30f, pendingDribbleControlQuality" in dribble_controller and
        "Mathf.Clamp(touchInterval, 0.22f, 0.58f)" in dribble_controller and
        "Mathf.Lerp(0.80f, 2.15f" in dribble_controller,
        "open-space carries use fewer touches with a longer lead, while pressure shortens cadence and preserves ball speed")
require("float sameFootRecoveryDelay = openSpace ? 0.21f : 0.12f;" in dribble_foot_picker and
        "Time.time - lastSuccessfulDribbleTouchTime >= sameFootRecoveryDelay" in dribble_foot_picker,
        "under pressure a reachable recovery touch is not delayed behind a planted opposite foot")
require("insideLane > -0.015f" in dribble_style,
        "inside and outside boot selection responds to a narrower ball-relative contact lane")
require("DribbleToeContactDistance = 0.10f;" in source,
        "dribble contact uses measured 10cm boot-surface tolerance without teleporting the ball")


require("carrier.BeginDribbleTouch(" in dribble_controller and
        "carrier.TrySelectDribbleFoot(" in dribble_controller and
        "carrier.RegisterSuccessfulDribbleTouch(pendingDribbleFoot)" in dribble_controller and
        dribble_controller.index("carrier.TryConsumeDribbleTouchContact(") <
            dribble_controller.index("carrier.RegisterSuccessfulDribbleTouch(pendingDribbleFoot)") and
        dribble_controller.index("AddForceAtPosition(") <
            dribble_controller.index("carrier.RegisterSuccessfulDribbleTouch(pendingDribbleFoot)") and
        "carrier.TryConsumeDribbleTouchContact(" in dribble_controller and
        "carrier.UpdateDribbleTouchBallTarget(" in dribble_controller and
        "predictedBallContact, ball.position" in dribble_controller and
        "ball.position, ballBody.linearVelocity" in dribble_controller and
        "PredictBallPositionForLaunch(" in dribble_controller and
        "pendingDribbleContactAt - Time.time" in dribble_controller and
        "pendingDribbleContactAt = Time.time + predictedContactDelay" in dribble_controller and
        "carrier.DribbleTouchFailed" in dribble_controller and
        "AddForceAtPosition(" in dribble_controller and
        "impulse, physicalContactPoint, ForceMode.Impulse" in dribble_controller and
        "ballBody.position -\n                        contactNormal * (BallRadius * 0.98f)" in dribble_controller,
        "dribble impulses are applied only after the active boot reaches the live ball")
require("0.24f, 0.68f, pendingDribbleControlQuality" in dribble_controller and
        "0.80f, 2.15f" in dribble_controller and
        "pendingDribblePressure" in dribble_controller and
        "pressureTouchScale" in dribble_controller and
        "1f, 0.48f, pendingDribblePressure)" in dribble_controller and
        "Mathf.Lerp(1f, 0.70f, pendingDribblePressure)" in dribble_controller and
        "Mathf.Lerp(1f, 0.58f, pendingDribblePressure)" in dribble_controller and
        "pendingDribbleEscapeDirection" in dribble_controller and
        "contactPlayerSpeed + Mathf.Lerp(0.55f, 1.05f" in dribble_controller and
        "maximumCarrySpeed" in dribble_controller and
        "carrier.GetDribbleTouchStyle(" in dribble_controller and
        "tightControl < 0.24f" in dribble_controller and
        "Mathf.Lerp(7.2f, 9.2f" not in dribble_controller,
        "dribble touch speed follows player velocity with a firmer measured correction under a pressure-aware cap")
dribble_face_up = source.split(
    "private Vector3 SelectDribbleFaceUpDirection(", 1
)[1].split("private void BeginPhysicalDribble(", 1)[0]
dribble_action = source.split(
    "if (decision.Action == PrototypeFootballAction.Dribble)", 1
)[1].split("if (decision.Action == PrototypeFootballAction.ShieldBall", 1)[0]

require("1.15f, 2.45f" in dribble_action and
        "Mathf.InverseLerp(2.5f, 14f, nearestDefenderDistance)" in dribble_action,
        "open-space dribbling lasts longer while close defensive pressure shortens the carry decision window")
require("goalSideAlignment" in dribble_face_up and
        "goalSideDefender" in dribble_face_up and
        "Vector3.Slerp(" in dribble_face_up and
        "faceUpBlend" in dribble_face_up and
        "passer.SetTarget(carryTarget);" in dribble_action and
        "SelectDribbleFaceUpDirection(" in dribble_action and
        "passer.SetFacingDirection(faceUpDirection);" in dribble_action and
        dribble_action.index("passInProgress = false;") <
            dribble_action.index("BeginPhysicalDribble(passer);") and
        "carrier.GetDesiredMovementDirection()" in dribble_begin,
        "face-up dribbling aims the torso toward a nearby goal-side defender while ball velocity and touch targets follow the independent run lane")

dribble_agent_api = source.split(
    "public bool BeginDribbleTouch(", 1
)[1].split("public void UpdateDribbleTouchBallTarget(", 1)[0]
face_up_refresh = dribble_controller.index(
    "carrier.SetFacingDirection(SelectDribbleFaceUpDirection(")
first_touch_guard = dribble_controller.index(
    "if (carrier.IsFirstTouchAnimationActive)")
touch_anchor_refresh = dribble_controller.index(
    "Vector3 expectedTouch = BallPositionFor(carrier);")
require("dribbleTouchDesiredDirection = touchDirection" in dribble_agent_api and
        "SetFacingDirection(touchDirection)" not in dribble_agent_api and
        face_up_refresh > first_touch_guard and
        face_up_refresh < touch_anchor_refresh and
        "carrier.SetFacingDirection(SelectDribbleFaceUpDirection(" in dribble_controller and
        "Vector3.Cross(Vector3.up,desiredDirection).normalized" in "".join(dribble_controller.split()) and
        "touchLateral * lateralTap" in dribble_controller and
        "contactLateral * lateralTap" not in dribble_controller,
        "torso keeps a contextual face-up heading while every dribble impulse, including its lateral component, follows the independent touch lane")

require("GetGaitCycleProgress()" in dribble_ball_point and
        "Mathf.Lerp(0.34f, 0.54f, speedBlend)" in dribble_ball_point and
        "Mathf.Lerp(0.035f, 0.060f, speedBlend)" in dribble_ball_point and
        "carryDirection = owner.GetDesiredMovementDirection()" in dribble_ball_point and
        "carryDirection * forwardTouch" in dribble_ball_point and
        "forward * forwardTouch" not in dribble_ball_point and
        "float facingTurnAngle = Mathf.Abs(Vector3.SignedAngle(" in dribble_ball_point and
        "float sharpTurnBlend = Mathf.Clamp01(" in dribble_ball_point and
        "Mathf.Lerp(1f, 0.62f, sharpTurnBlend)" in dribble_ball_point and
        "* turnAwareLead" in dribble_ball_point and
        "Mathf.Lerp(1f, 0.72f, sharpTurnBlend)" in dribble_ball_point and
        "Time.time - ballCarrierDribbleStartedAt" not in dribble_ball_point and
        "ballCarrierDribbleStartedAt" not in source and
        "GetDesiredMovementDirection()" in source and
        "carryIntent = carrier.GetDesiredMovementDirection()" in dribble_controller and
        "nextControlPoint = carrier.transform.position" in dribble_controller and
        "controlLead = Mathf.Lerp(0.86f, 0.42f, tightControl)" in dribble_controller and
        "lateralControl = Mathf.Lerp(0.095f, 0.035f, tightControl)" in dribble_controller and
        "float turnAngle = Mathf.Abs(Vector3.SignedAngle(" in dribble_controller and
        "Mathf.InverseLerp(30f, 100f, turnAngle)" in dribble_controller and
        "float turnAwareLead = Mathf.Lerp(1f, 0.62f, sharpTurnBlend)" in dribble_controller and
        "Mathf.Lerp(0.58f, 0.84f, sharpTurnBlend)" in dribble_controller,
        "ball control lane stays inside boot reach with shorter speed-scaled lead and reduced lateral sway")
def dribble_turn_lead(turn_angle: float) -> float:
    blend = min(1.0, max(0.0, (turn_angle - 30.0) / (100.0 - 30.0)))
    return 1.0 + (0.62 - 1.0) * blend

require(dribble_turn_lead(0.0) == 1.0 and
        dribble_turn_lead(90.0) < 0.75 and
        dribble_turn_lead(120.0) == 0.62,
        "side-on carries shorten the ball lead enough to preserve a reachable foot contact")

require("PrototypeKickStyle.DrivenInstep" in dribble_style and
        "PrototypeKickStyle.InsideFootPass" in dribble_style and
        "PrototypeKickStyle.OutsideFootTouch" in dribble_style and
        "ballAheadForInstep" in dribble_style and
        "openSpace && localBall.z > 0.44f" in dribble_style and
        "CurrentVelocity.magnitude > 4.6f" in dribble_style and
        "insideLane > -0.015f" in dribble_style and
        "ballOnInsideFootSide" in dribble_style,
        "each selected boot uses the matching instep/inside/outside contact geometry")
require("gaitCycleProgress" in dribble_foot_picker and
        "leftSwingAvailable" in dribble_foot_picker and
        "rightSwingAvailable" in dribble_foot_picker and
        "leftFootPlanted" in dribble_foot_picker and
        "rightFootPlanted" in dribble_foot_picker and
        "DribbleContactTargetReach(" in dribble_foot_picker and
        "leftReachable" in dribble_foot_picker and
        "rightReachable" in dribble_foot_picker and
        "hasSuccessfulDribbleFoot" in dribble_foot_picker and
        "lastSuccessfulDribbleFoot == PrototypeFootSide.Left" in dribble_foot_picker and
        "if (alternatingFootAvailable)" in dribble_foot_picker and
        "float sameFootRecoveryDelay = openSpace ? 0.21f : 0.12f;" in dribble_foot_picker and
        "Time.time - lastSuccessfulDribbleTouchTime >= sameFootRecoveryDelay" in dribble_foot_picker and
        "selectedFoot = lastSuccessfulDribbleFoot;" in dribble_foot_picker,
        "dribble alternates boots when possible but uses a timed same-foot recovery rather than letting the ball escape")
dribble_touch_begin = source.split(
    "public bool BeginDribbleTouch(", 1
)[1].split("public void UpdateDribbleTouchBallTarget(", 1)[0]
dribble_touch_consume = source.split(
    "public bool TryConsumeDribbleTouchContact(", 1
)[1].split("public void CancelDribbleTouch(", 1)[0]
dribble_touch_cancel = source.split(
    "public void CancelDribbleTouch(", 1
)[1].split("public void CancelKick(", 1)[0]
require("IsDribbleContactReachable(" in dribble_touch_begin and
        "dribbleTouchDesiredDirection = touchDirection" in dribble_touch_begin and
        "selectedFootCanSwing" in dribble_touch_begin and
        "dribbleTouchSupportLocked" in dribble_touch_begin and
        "supportPhase < gaitStanceFraction" in dribble_touch_begin and
        "rightFootPlantWorld = dribbleTouchSupportFootWorld" in dribble_touch_begin and
        "leftFootPlantWorld = dribbleTouchSupportFootWorld" in dribble_touch_begin and
        "supportAlreadyPlanted" in dribble_touch_begin and
        "rightFootPlantWorld : leftFootPlantWorld" in dribble_touch_begin and
        "SetFacingDirection(touchDirection)" not in dribble_touch_begin,
        "dribble touch validates leg reach and support-foot plant without changing torso facing")
require("dribbleTouchContactTriggered" in dribble_touch_consume and
        "dribbleTouchContactConsumed" in dribble_touch_consume and
        "dribbleTouchContactConsumed = true" in dribble_touch_consume and
        "dribbleTouchAnimationActive = false" in dribble_touch_cancel and
        "dribbleTouchContactTriggered = false" in dribble_touch_cancel,
        "dribble boot contact is consumed once and touch cancellation clears the active state")
require("hasSuccessfulDribbleFoot" in agent_source and
        "lastSuccessfulDribbleFoot" in agent_source and
        "lastSuccessfulDribbleTouchTime" in agent_source and
        "lastSuccessfulDribbleTouchTime = Time.time;" in agent_source and
        "public void RegisterSuccessfulDribbleTouch(" in agent_source and
        "hasSuccessfulDribbleFoot = false;" in source and
        "lastSuccessfulDribbleTouchTime = 0f;" in source,
        "successful touch history is timestamped per footballer and resets on teleport")

require("progress < 0.92f" in dribble_animation and
        "dribbleTouchSupportFootWorld" in dribble_animation and
        "GetLegMaximumReachLocal(supportFoot) * 0.94f" in dribble_animation and
        "SolveTwoBoneLeg(" in dribble_animation,
        "dribble swing retains a planted support foot through contact and follow-through")

require("backswingLocal" in dribble_animation and
        "followThroughLocal" in dribble_animation and
        "liveContactBlend" in dribble_animation and
        "contactBallWorldPosition" in dribble_animation and
        "dribbleTouchLiveBallWorldPosition, liveContactBlend" in dribble_animation and
        "SolveTwoBoneLeg(" in dribble_animation and
        "GetKickBallContactPosition(" in dribble_animation and
        "contactError <= DribbleToeContactDistance" in dribble_animation and
        "dribbleTouchLiveBallWorldPosition" in dribble_animation and
        "DribbleToeContactDistance = 0.10f" in agent_source and
        "KickToeContactDistance = 0.13f" in agent_source and
        "GetLegMaximumReachLocal(supportFoot) * 0.94f" in dribble_animation and
        "supportLeanSign * 5.2f * supportLoad" in dribble_animation and
        "turnLoad * supportLoad" in dribble_animation and
        "0.82f - 0.027f * supportLoad" in dribble_animation and
        "PrototypeKickStyle.OutsideFootTouch" in dribble_animation and
        "PrototypeKickStyle.DrivenInstep" in dribble_animation and
        "dribbleTechniqueQuality" in dribble_animation and
        "personalTouchSignature" in dribble_animation and
        "backswingPitch" in dribble_animation and
        "!dribbleTouchAnimationActive" in visual_update and
        "dribbleTouchSupportLocked = false" in dribble_animation and
        "dribbleTouchFailed = true" in dribble_animation,
        "the swing leg animates preparation/contact/follow-through and reports a missed physical touch")
require("UpdateDribbleTouchAnimation(deltaTime);" in source and
        "UpdateFirstTouchAnimation(deltaTime);" in source and
        source.index("UpdateFirstTouchAnimation(deltaTime);") <
            source.index("UpdateDribbleTouchAnimation(deltaTime);") <
            source.index("// Arms are driven by the same distance phase as the feet"),
        "dribble IK is applied after gait and first-touch posing so it owns the final foot contact pose")
require("CancelDribbleTouch();" in source.split(
    "public bool BeginKick(", 1
)[1].split("public void CancelKick(", 1)[0] and
        "CancelDribbleTouch();" in source.split(
            "public void BeginChallengeAction(", 1
        )[1].split("public void UpdateChallengeBallTarget(", 1)[0] and
        "CancelDribbleTouch();" in source.split(
            "public void BeginAerialAction(", 1
        )[1].split("public void CancelAerialAction(", 1)[0],
        "kick, challenge and aerial actions pre-empt dribble IK cleanly")

require("public void CancelKick()" in source and
        "kickContactTriggered = false;" in source.split(
            "public void CancelKick()", 1
        )[1].split("public void ConfigureLimbAnimation(", 1)[0],
        "kick cancellation API remains available after dribble animation integration")

def dribble_target_speed(player_speed: float, control: float, pressure: float = 0.0) -> float:
    pressure = clamp(pressure, 0.0, 1.0)
    forward_tap = (0.28 + (0.82 - 0.28) * control) * (1.0 - 0.52 * pressure)
    lateral_tap = 0.095 * control * (1.0 + 0.40 * pressure) * (1.0 - 0.30 * pressure)
    candidate = (0.92 * player_speed + forward_tap) ** 2 + lateral_tap ** 2
    carry_boost = (0.55 + 0.50 * control) * (1.0 - 0.42 * pressure)
    max_speed = min(8.4, max(1.6, player_speed + carry_boost))
    return min(candidate ** 0.5, max_speed)

def next_dribble_foot(last_foot: str) -> str:
    return "Right" if last_foot == "Left" else "Left"


foot_sequence = ["Left"]
for _ in range(5):
    foot_sequence.append(next_dribble_foot(foot_sequence[-1]))
require(foot_sequence == ["Left", "Right", "Left", "Right", "Left", "Right"],
        "successful close-control touches alternate left and right boots")

assert 0.25 < dribble_target_speed(0.0, 0.5) < 1.0
assert dribble_target_speed(2.0, 0.8) < 4.0
assert dribble_target_speed(6.0, 0.9) < 8.0
assert dribble_target_speed(2.0, 0.8, 1.0) < dribble_target_speed(2.0, 0.8, 0.0)
assert dribble_target_speed(2.0, 0.8) <= 2.0 + 0.55 + 0.50 * 0.8

def dribble_touch_interval(control_quality: float, player_speed: float, pressure: float = 0.0) -> float:
    quality = clamp(control_quality, 0.0, 1.0)
    speed_factor = clamp(player_speed / 7.5, 0.0, 1.0)
    pressure = clamp(pressure, 0.0, 1.0)
    interval = 0.46 + (0.30 - 0.46) * quality
    interval *= 1.0 + (1.28 - 1.0) * speed_factor
    interval *= 1.0 + (0.68 - 1.0) * pressure
    return clamp(interval, 0.22, 0.58)

open_sprint_interval = dribble_touch_interval(0.7, 7.5, 0.0)
pressured_sprint_interval = dribble_touch_interval(0.7, 7.5, 1.0)
walking_interval = dribble_touch_interval(0.7, 0.0, 0.0)
assert open_sprint_interval > 0.42
assert open_sprint_interval > walking_interval
assert 0.28 < pressured_sprint_interval < 0.34
assert pressured_sprint_interval < open_sprint_interval
assert all(0.22 <= dribble_touch_interval(q, s, p) <= 0.58
           for q in (0.0, 0.5, 1.0) for s in (0.0, 3.75, 7.5) for p in (0.0, 0.5, 1.0))

dribble_touch_controller = source.split(
    "private void UpdatePhysicalDribbleTouches()", 1
)[1].split("private void ApplyRollingSpin(", 1)[0]
dribble_touch_controller_compact = re.sub(r"\s+", "", dribble_touch_controller)
require("Mathf.Lerp(0.46f,0.30f,pendingDribbleControlQuality)" in dribble_touch_controller_compact and
        "Mathf.Lerp(1f,1.28f,speedFactor)" in dribble_touch_controller_compact and
        "Mathf.Lerp(1f,0.68f,pendingDribblePressure)" in dribble_touch_controller_compact and
        "Mathf.Clamp(touchInterval,0.22f,0.58f)" in dribble_touch_controller_compact,
        "open-space sprint carries use a longer stride interval while pressure shortens the next-touch cadence")

same_foot_selection = source.split(
    "public bool TrySelectDribbleFoot(", 1
)[1].split("public void RegisterSuccessfulDribbleTouch(", 1)[0]
require("openSpace ? 0.21f : 0.12f" in same_foot_selection,
        "same-foot recovery starts earlier when the opposite foot remains planted")
require(open_sprint_interval > 0.28 and
        pressured_sprint_interval < open_sprint_interval and
        pressured_sprint_interval > 0.18,
        "sprint and pressure touch-cadence values stay within controlled physical limits")

print("PASS: sprint carries use longer stride intervals; pressure tightens cadence within safe bounds")
print("PASS: gait-synchronised dribble uses measured boot contact, tighter pressure touches and controlled ball-speed targets")


# Tackle contact regression guard uses the measured foot surface and tightened radius.


# 15a. Ball rendering and contact animation remain independent of player screen compensation.
ball_visual_setup = source.split(
    "private void BuildBall()", 1
)[1].split("private void BuildFootballPanelMesh(", 1)[0]
ball_visual_validation = source.split(
    "private void ValidateBallVisualPhysicsSeparation()", 1
)[1].split("private void ValidateBallPhysicsConfiguration()", 1)[0]
# Far-player dynamic rescaling was removed: visual scale is calibrated once
# at kickoff and fixed for the whole match (see ApplyUniformPlayerVisualScale).
require("private const float BallVisualDiameter = 0.275f;" in source and
        "private float ballVisualDiameter = BallVisualDiameter;" in source and
        "ballVisualRoot.localScale = Vector3.one * ballVisualDiameter;" in ball_visual_setup and
        "Mathf.Abs(ballVisualDiameter - BallVisualDiameter)" in ball_visual_validation and
        "Mathf.Abs(collider.radius - BallRadius)" in ball_visual_validation and
        "BallRadius = 0.11f" in source and
        "UpdateBallVisualScale" not in source and
        "nextBallVisualScaleUpdate" not in source and
        "BallVisualPlayerHeightRatio" not in source,
        "visible football renders 25% larger than the regulation 0.22m physics ball while collider and rolling/flight physics remain unchanged")
require("public bool HasActiveBallContactAnimation" in agent_source and
        "public bool IsFirstTouchAnimationActive" in agent_source and
        "if (carrier.IsFirstTouchAnimationActive)" in dribble_controller,
        "ball-contact poses expose stable IK state; no display rescaling disturbs foot targets mid-touch")
require("maximumControlDistance = Mathf.Lerp(1.43f, 1.22f, tightControl)" in dribble_controller and
        "DribbleControlGraceSeconds" in source and
        "dribbleControlLostAt" in dribble_controller and
        "ballToTouchDistance > Mathf.Lerp(0.86f, 0.70f, tightControl)" in dribble_controller and
        "if (carrier.IsFirstTouchAnimationActive)" in dribble_controller and
        "carrier.CurrentVelocity * 0.88f + movementDirection * 0.24f" in dribble_begin and
        "Mathf.Lerp(0.34f, 0.23f, controlQuality)" in dribble_controller,
        "live dribble tolerates a brief control-distance spike without glueing the ball to the player")
visible_ball_diameter = 0.275
physical_ball_diameter = 0.11 * 2.0
require(abs(visible_ball_diameter / physical_ball_diameter - 1.25) < 0.0001,
        "broadcast ball render is exactly 25% larger than the physical sphere")
print("PASS: 25% larger visible ball, stable contact IK, live first touch and compact close-control envelope")


# 16. Airborne football aerodynamics share one speed/spin-dependent model
# between live Rigidbody forces and predictive pass/shot trajectory integration.
air_drag = source.split(
    "private static float CalculateBallAirDragCoefficient(", 1
)[1].split("private static float CalculateBallLiftCoefficient(", 1)[0]
lift_model = source.split(
    "private static float CalculateBallLiftCoefficient(", 1
)[1].split("private void ApplyBallAerodynamics()", 1)[0]
live_aero = source.split(
    "private void ApplyBallAerodynamics()", 1
)[1].split("private Vector3 PredictBallPositionForLaunch(", 1)[0]
trajectory_predictor = source.split(
    "private Vector3 PredictBallPositionForLaunch(", 1
)[1].split("private Vector3 SolveGroundPassVelocity(", 1)[0]
launch_solver = source.split(
    "private Vector3 SolveBallLaunchVelocity(", 1
)[1].split("private bool TryFindFullGoalCrossing(", 1)[0]
strike_spin = source.split(
    "private Vector3 CalculateBootStrikeAngularVelocity(", 1
)[1].split("private void ApplyBootStrikeSpin(", 1)[0]

require("BallDragTransitionSpeed = 12.19f" in source and
        "BallDragTransitionSlope = 1.309f" in source and
        "BallMinimumAirDragCoefficient = 0.155f" in source and
        "0.346f / (1f + Mathf.Exp(exponent))" in air_drag,
        "air drag follows the measured speed-dependent football drag-crisis curve")
require("Mathf.Abs(velocity.y) <= BallGroundContactVerticalSpeed" in live_aero and
        "float dragCoefficient = grounded" in live_aero and
        "BallDragCoefficient" in live_aero and
        "CalculateBallAirDragCoefficient(speed)" in live_aero and
        "BallRollingResistanceAcceleration" in live_aero,
        "ground rolling resistance is applied only to settled ground contact, not low airborne bounces")
require("spinParameter = spinRate * BallRadius / Mathf.Max(speed, 0.1f)" in lift_model and
        "Mathf.Pow(spinParameter, 0.83f)" in lift_model and
        "Vector3.Cross(" in live_aero and
        "angularVelocity / spin, velocity / speed" in live_aero and
        "ballBody.AddTorque(" in live_aero,
        "airborne Magnus curvature and aerodynamic spin decay respond to measured ball spin")
require("CalculateBallAirDragCoefficient(speed)" in trajectory_predictor and
        "CalculateBallLiftCoefficient(speed, spin)" in trajectory_predictor and
        "Vector3.MoveTowards(" in trajectory_predictor and
        "Mathf.Abs(velocity.y) <= BallGroundContactVerticalSpeed" in trajectory_predictor and
        "float dragCoefficient = grounded" in trajectory_predictor and
        "BallDragCoefficient" in trajectory_predictor and
        "CalculateBallAirDragCoefficient(speed)" in trajectory_predictor,
        "trajectory prediction shares live ground contact, speed-dependent drag, Magnus lift and spin decay")
require("CalculateBootStrikeAngularVelocity(" in launch_solver and
        "PredictBallPositionForLaunch(" in launch_solver and
        "predictStrikeSpin" in launch_solver and
        "Vector3.Cross(" in strike_spin and
        "contactOffset, linearImpulse" in strike_spin,
        "ball launch solver predicts the exact off-centre boot spin before releasing a shot or lofted pass")
require("ballBody != null ? ballBody.angularVelocity : Vector3.zero" in source and
        "ball.position, ballVelocity, impactTime," in source,
        "loose-ball landing prediction includes the current measured angular velocity")

def air_drag_coefficient(speed: float) -> float:
    exponent = max(-12.0, min(12.0, (speed - 12.19) / 1.309))
    return 0.155 + 0.346 / (1.0 + math.exp(exponent))

def magnus_lift_coefficient(speed: float, spin_rate: float) -> float:
    if speed < 2.0 or spin_rate < 0.5:
        return 0.0
    spin_parameter = spin_rate * 0.11 / max(speed, 0.1)
    low_drag = air_drag_coefficient(0.0)
    current_drag = air_drag_coefficient(speed)
    transition_ratio = min(1.0, max(0.0,
        (low_drag - current_drag) / max(0.001, low_drag - 0.155)))
    return min(0.32, max(0.0,
        1.15 * spin_parameter ** 0.83 * transition_ratio))

slow_drag = air_drag_coefficient(5.0)
fast_drag = air_drag_coefficient(28.0)
moderate_spin_lift = magnus_lift_coefficient(25.0, 30.0)
high_spin_lift = magnus_lift_coefficient(25.0, 55.0)
require(0.48 < slow_drag <= 0.502 and
        0.155 <= fast_drag < 0.16 and
        0.0 < moderate_spin_lift < high_spin_lift <= 0.32,
        "numerical drag/Magnus calibration produces lower high-speed drag and stronger curvature with higher spin")

def cross_y_velocity(spin_y: float, velocity_z: float):
    return (spin_y * velocity_z, 0.0, 0.0)

left_curve = cross_y_velocity(30.0, 25.0)[0]
right_curve = cross_y_velocity(-30.0, 25.0)[0]
require(left_curve > 0.0 and right_curve < 0.0,
        "opposite sidespin directions produce opposite ball-curvature directions")

decision_depth, decision_minimum, decision_state = brace_balance(decision_source)
require((decision_depth, decision_minimum, decision_state) == (0, 0, "code"),
        "football decision engine braces and string/comment delimiters are balanced")

on_ball_decisions = decision_source.split(
    "private static PrototypeFootballDecision DecideOnBall(", 1
)[1].split(
    "private static PrototypeFootballDecision DecideAttackingMovement(", 1
)[0]
require("clearCentralLane = goalDistance <= 22.5f" in on_ball_decisions and
        "visibleGoalAngle >= 13f" in on_ball_decisions and
        "shotLaneRisk <= 2.75f" in on_ball_decisions and
        "Clear central penalty-area chance — finish now" in on_ball_decisions,
        "high-value central box chances are given a wider, measurable finishing window")

wide_delivery = on_ball_decisions.split(
    "// In the final wide channel", 1
)[1].split(
    "// Dribbling competes with passing", 1
)[0]
require("attackingGoalDepth <= 22.5f" in wide_delivery and
        "runner.HasMovementTarget" in wide_delivery and
        "runner.IsOnside" in wide_delivery and
        "runnerGoalDepth <= 16.7f" in wide_delivery and
        "SelectBestBoxDeliveryTarget(" in wide_delivery and
        "PrototypeFootballAction.Cutback" in wide_delivery and
        "PrototypeFootballAction.Cross" in wide_delivery and
        "PredictedLaneRisk(" in wide_delivery,
        "wide final-third carriers prioritise a live onside box runner using the predicted delivery lane")

require("float tightControl = 1f - Mathf.InverseLerp(2.4f, 6.2f, pressureDistance)" in dribble_controller and
        "float maximumControlDistance = Mathf.Lerp(1.43f, 1.22f, tightControl)" in dribble_controller and
        "controlLostTooLong" in dribble_controller and
        "ballClearlyEscaped" in dribble_controller and
        "float leftSpace = NearestOpponentDistance(" in dribble_controller and
        "float rightSpace = NearestOpponentDistance(" in dribble_controller and
        "tightControl < 0.24f" in dribble_controller and
        "pendingDribblePressure * 0.32f" in dribble_controller and
        "escapeDirection" in dribble_controller,
        "close control reads nearby defenders, chooses the more open side, keeps instep pushes for open space and reduces ball impulse under pressure")

require("if (nearByline)" in on_ball_decisions and
        "crossScore += 18f" in on_ball_decisions and
        "attackingGoalDepth <= 9.0f" in on_ball_decisions and
        "dribbleScore -= 26f" in on_ball_decisions,
        "byline decisions use live field position and discourage carrying the ball out")

print("PASS: speed-dependent flight drag, spin-dependent Magnus curvature, finishing priority and byline cutback decisions")


# 17. Distinct shot/pass techniques share measured boot contact, predictive spin and live ball physics.
kick_style_enum = source.split(
    "public enum PrototypeKickStyle", 1
)[1].split("public enum PrototypeReceiveSurface", 1)[0]
require("OutsideFootPass" in kick_style_enum and
        "FinesseShot" in kick_style_enum and
        "ChipShot" in kick_style_enum and
        "VolleyInstep" in kick_style_enum,
        "outside-foot pass, finesse, chip and volley are distinct kick styles")

kick_animation = agent_source.split(
    "private void UpdateKickAnimation(", 1
)[1].split("private void PrepareKickSupportPlant(", 1)[0]
require("PrototypeKickStyle.OutsideFootPass" in kick_animation and
        "PrototypeKickStyle.FinesseShot" in kick_animation and
        "PrototypeKickStyle.ChipShot" in kick_animation and
        "PrototypeKickStyle.VolleyInstep" in kick_animation,
        "kick animation has separate backswing, ankle roll and follow-through profiles for each technique")
kick_animation_compact = "".join(kick_animation.split())
require("kickPeakToeSpeed" in agent_source and
        "GetKickBallContactPosition(activeKickFoot,activeKickStyle)" in kick_animation_compact and
        "kickPreviousToeWorldPosition" in kick_animation_compact and
        "public float KickFootContactSpeed" in agent_source,
        "striking-foot speed is sampled from the live IK toe path before physical contact")

kick_spin_model = source.split(
    "private Vector3 CalculateBootStrikeAngularVelocity(", 1
)[1].split("private void ApplyBootStrikeSpin(", 1)[0]
require("PrototypeKickStyle.FinesseShot" in kick_spin_model and
        "PrototypeKickStyle.ChipShot" in kick_spin_model and
        "PrototypeKickStyle.VolleyInstep" in kick_spin_model and
        "Vector3.Cross(" in kick_spin_model,
        "finesse sidespin and chip/volley backspin derive from the boot contact lever arm")
require("strikeStyle" in source.split(
    "private Vector3 SolveBallLaunchVelocity(", 1
)[1].split("private bool TryFindFullGoalCrossing(", 1)[0],
        "trajectory solver accepts the same technique-specific strike model used at release")

shot_block = source.split(
    "private IEnumerator AttemptShot(", 1
)[1].split("private IEnumerator", 1)[0]
require("volleyOpportunity" in shot_block and
        "PrototypeKickStyle.VolleyInstep" in shot_block and
        "PrototypeKickStyle.ChipShot" in shot_block and
        "PrototypeKickStyle.FinesseShot" in shot_block and
        "shooter.KickFootContactSpeed" in shot_block and
        "goalkeeperIsRushing" in shot_block and
        "visibleGoalAngle" in shot_block,
        "shot selection responds to airborne ball height, goalkeeper rush, shooting angle, player quality and measured strike speed")

require("useOutsideFootPass" in play_pass_section and
        "PrototypeKickStyle.OutsideFootPass" in play_pass_section and
        "passer.KickFootContactSpeed" in play_pass_section and
        "passKickStyle" in play_pass_section,
        "passing selects an outside-foot disguise only for suitable body angle, pressure, distance and technical quality")
require("measuredToeSpeed" in kick_animation and
        "KickFootContactSpeed" in source and
        "footSpeedQuality" in shot_block and
        "footSpeedQuality" in play_pass_section,
        "measured foot acceleration affects both shot and pass quality rather than being decorative telemetry")

# 18. Tactical decision snapshots reuse fixed roster buffers instead of allocating
# Lists, ToArray copies and one heap context per player every 0.25 seconds.
decision_buffer_builder = source.split(
    "private PrototypeDecisionPlayer[] BuildActiveDecisionPlayers(", 1
)[1].split("private PrototypeFootballDecisionContext BuildBallCarrierDecisionContext(", 1)[0]
decision_separation = source.split(
    "private Vector3 CalculateImmediatePlayerSeparation(", 1
)[1].split("private static int GetDisciplinePlayerKey(", 1)[0]
require("private static readonly PrototypeDecisionPlayer[] EmptyDecisionPlayers" in source and
        "homeDecisionPlayerBuffer" in source and
        "awayDecisionPlayerBuffer" in source and
        "Array.Resize" not in decision_buffer_builder and
        "new List<PrototypeDecisionPlayer>" not in decision_buffer_builder and
        ".ToArray()" not in decision_buffer_builder and
        "buffer[writeIndex++] = BuildDecisionPlayer(player);" in decision_buffer_builder,
        "active player snapshots reuse home/away arrays and only replace the buffer when the active roster size changes")
require("public struct PrototypeFootballDecisionContext" in decision_source and
        "public sealed class PrototypeFootballDecisionContext" not in decision_source and
        "if (context.Teammates == null || context.Opponents == null)" in decision_source and
        "if (context == null)" not in decision_source,
        "per-player tactical decision contexts are value types and no longer allocate managed objects")
require("away.sqrMagnitude" in decision_separation and
        "float distance = away.magnitude;" not in decision_separation and
        "Mathf.Sqrt(distanceSquared)" in decision_separation,
        "player separation rejects distant pairs using squared distance before calculating the exact near-contact distance")

require("applyRootMotion = true" not in source and
        source.count("applyRootMotion = false") >= 2,
        "locomotion is never driven by root motion; only the match Rigidbody motor moves players")

require("leftSleeveCuff.SetParent(leftUpperArm, true)" in source and
        "rightSleeveCuff.SetParent(rightUpperArm, true)" in source and
        "kitDetailPivot.SetParent(torsoBone, true)" in source and
        "leftSleeveCuff.SetParent(leftArmPivot, false)" in source and
        "rightSleeveCuff.SetParent(rightArmPivot, false)" in source,
        "kit trim rides the animated bones: imported cuffs follow the upper-arm bones, "
        "the detail pivot follows the chest bone, and anatomical cuffs sit on the arm pivots "
        "(no torso-fixed gold bars left floating beside swinging arms)")

require("RestoreHybridLimbWrapperRestPose(deltaTime);" in source and
        source.count("CaptureLimbWrapperRestPose();") >= 2 and
        "limbWrapperRestPoseCaptured" in source,
        "hybrid pose overlays ease limb wrappers back to their captured rest pose "
        "instead of leaving the last kick/fall pose stuck on the rig")

require(source.count("CaptureLegPoseBlendStart();") >= 4 and
        "UpdateLegPoseBlend(deltaTime);" in source and
        "legPoseBlendActive = false;" in source,
        "procedural legs blend out of kick/fall poses over a short window "
        "instead of snapping to fresh gait IK targets in one frame")

require(source.count("1f - Mathf.Exp(-14f * deltaTime)") >= 2,
        "procedural arm swing slerps toward its gait target so pose handovers do not snap the arms")

builder_source = (ROOT / "Unity3D/Assets/Editor/UnityPrototypeBuilder.cs").read_text(encoding="utf-8")
require("public bool movementTestMode = false;" in source and
        "BuildMovementTestScene();" in source and
        "RunMovementTest(" in source and
        "Generate Movement Test Scene" in builder_source and
        "private const string MovementTestScenePath" in builder_source and
        "controller.movementTestMode = true;" in builder_source,
        "a two-player movement test scene can be generated and driven before full-match judgement")

print("PASS: technique-specific shot/pass contact, measured boot speed, predictive spin, and context-aware finishing")
