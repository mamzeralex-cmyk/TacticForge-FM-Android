#!/usr/bin/env python3
"""Ball-carrier checks: live dribble touches, cushioning/bounce first touch,
lead pass, contact-timed shot and proximity-only tackling.

All live-ball control must flow through the existing measured boot-contact
impulse path (AddForceAtPosition with ForceMode.Impulse) or the existing
SetBallPosition anchor used at verified kick contact. Ball physics settings
in BuildBall are pinned so these checks fail if anyone retunes the ball.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


source = CONTROLLER.read_text(encoding="utf-8")

dribble_begin = source.split(
    "private void BeginPhysicalDribble(", 1
)[1].split("private void UpdatePhysicalDribbleTouches(", 1)[0]
dribble_controller = source.split(
    "private void UpdatePhysicalDribbleTouches(", 1
)[1].split("private void ApplyRollingSpin(", 1)[0]
dribble_touch_begin = source.split(
    "public bool BeginDribbleTouch(", 1
)[1].split("public void UpdateDribbleTouchBallTarget(", 1)[0]
first_touch = source.split(
    "private bool ApplyFirstTouch(", 1
)[1].split("private Vector3 BallPositionFor(", 1)[0]
pass_prediction = source.split(
    "private Vector3 PredictPassReceiverTarget(", 1
)[1].split("private PrototypeFootballerAgent FindPassInterceptor(", 1)[0]
pass_block = source.split("private IEnumerator PlayNextPass()", 1)[1]
shot_block = source.split(
    "private IEnumerator AttemptShot(", 1
)[1].split("private IEnumerator PlayNextPass(", 1)[0]
duel = source.split(
    "private IEnumerator ResolvePhysicalChallenge(", 1
)[1].split("private PrototypeFootballerAgent FindFastestOutfieldArrival(", 1)[0]
loose = source.split(
    "private void UpdateLooseBallRecovery()", 1
)[1].split("private IEnumerator AttemptShot(", 1)[0]
match_update = source.split("private void Update()", 1)[1].split(
    "private void UpdateBroadcastCameraTracking()", 1)[0]
ball_build = source.split("private void BuildBall()", 1)[1].split(
    "private void ValidateBallVisualPhysicsSeparation()", 1)[0]

# 1. Dribbling: no teleport on dribble start, bounded-impulse launch along
# the run lane, recovery touch inside the control envelope, swing-gated
# boot contact applied only after the boot actually reaches the ball.
require("FlatDistance(ball.position, carrier.transform.position) > 1.45f" in dribble_begin and
        dribble_begin.index("FlatDistance(ball.position, carrier.transform.position) > 1.45f") <
        dribble_begin.index("SetBallPosition(BallPositionFor(carrier))") and
        dribble_begin.count("SetBallPosition(") == 1,
        "dribble start keeps a live ball already in close control instead of teleporting it to the carry anchor")
require("carrier.CurrentVelocity * 0.88f + movementDirection * 0.24f" in dribble_begin and
        "Vector3.ClampMagnitude(\n                desiredVelocity - ballBody.linearVelocity, 4.5f)" in dribble_begin and
        "ballBody.AddForceAtPosition(" in dribble_begin and
        "ForceMode.Impulse" in dribble_begin and
        "ballBody.linearVelocity =" not in dribble_begin,
        "dribble start blends ball velocity toward the run lane with a bounded boot impulse, not an instant overwrite")
require("ballToTouchDistance > Mathf.Lerp(0.86f, 0.70f, tightControl) &&" in dribble_controller and
        "ballToTouchDistance > maximumControlDistance" in dribble_controller and
        "selectedFootCanSwing" in dribble_touch_begin and
        "gaitStanceFraction" in dribble_touch_begin,
        "a ball lagging outside the ideal pocket but inside the control envelope gets a swing-foot recovery touch in gait rhythm")
require(dribble_controller.index("carrier.TryConsumeDribbleTouchContact(") <
        dribble_controller.index("AddForceAtPosition(") <
        dribble_controller.index("carrier.RegisterSuccessfulDribbleTouch(pendingDribbleFoot)"),
        "dribble impulse is applied only after measured boot contact, never on a timer")
require("ballCarrierDribbleActive = true;" in match_update and
        "BeginPhysicalDribble(ballOwner);" in match_update and
        match_update.index("ballOwner.Role == PrototypePlayerRole.Goalkeeper") <
        match_update.index("SetBallPosition(expectedControlPoint)"),
        "after cushioning, outfield receivers hand the live ball to dribble touches instead of a kinematic anchor pin (goalkeeper keeps the held-ball anchor)")

# 2. First touch: direction toward the next action, and a fast ball at a
# poorly set receiver deflects instead of being glued to his boot.
require("exitDirection" in first_touch and "ScoreFirstTouchLane(" in first_touch and
        "outgoingPlanarSpeed" in first_touch,
        "first touch sends the ball toward the scored next-action exit lane")
require("bounceStress" in first_touch and "correctionLimit" in first_touch and
        "relativeIncomingSpeed > 10.5f && quality < 0.45f" in first_touch and
        "Fast ball bounced off" in first_touch,
        "a fast ball received with low cushioning quality bounces away instead of gaining possession")
require(first_touch.index("ballBody.AddForceAtPosition(") <
        first_touch.index("Fast ball bounced off") <
        first_touch.index("return false;", first_touch.index("Fast ball bounced off")),
        "the bounce is produced by the same measured surface impulse, then control is rejected")
require(first_touch.index("receiver.BeginFirstTouch(") <
        first_touch.index("Fast ball bounced off"),
        "the cushioning foot animation still plays for a bounced first touch")

# 3. Pass: led receiver target, distance-scaled launch speed, body turn
# before the swing via alignment-delayed kick start.
require("? 3.2f : 1.80f" in pass_prediction and "receiver.CurrentVelocity" in pass_prediction and
        "Vector3.ClampMagnitude(" in pass_prediction,
        "ordinary passes lead a moving receiver into his lane (through balls keep the larger lead)")
require("SolveGroundPassVelocity(" in pass_block and "EstimateGroundPassFlightTime(" in source and
        pass_block.index("passer.PrepareForKick(") < pass_block.index("passer.BeginKick(") and
        "passer.EstimateKickAlignmentDelay(preliminaryPassDirection)" in pass_block,
        "pass force comes from the distance solver and the passer turns toward the target before the backswing")
require(pass_block.index("if (!passKickStarted || !passer.KickContactTriggered)") <
        pass_block.index("ballBody.linearVelocity = launchVelocity;"),
        "no pass is launched before verified boot contact")

# 4. Shot: strike pocket recomputed after the turn to goal, ball released
# only at measured boot contact with the backswing finished.
require("initialBallPosition = BallPositionFor(shooter);" in shot_block and
        shot_block.index("shooter.PrepareForKick(target - shooter.transform.position);") <
        shot_block.index("initialBallPosition = BallPositionFor(shooter);") <
        shot_block.index("shooter.BeginKick("),
        "the shot pocket and selected foot are recomputed after turning toward goal")
require(shot_block.index("if (!shotKickStarted || !shooter.KickContactTriggered)") <
        shot_block.index("SolveBallLaunchVelocity(") <
        shot_block.index("ballBody.linearVelocity = initialVelocity;"),
        "shot launch velocity is applied only after the swinging boot reaches the ball")

# 5. Tackling: ball moves only on boot/body contact genuinely near the
# ball, and loose-ball possession goes to the closest controlling player.
require("if (!bootContact && !bodyContact)" in duel and
        "FlatDistance(ball.position, challenger.transform.position) > 1.05f" in duel and
        duel.index("FlatDistance(ball.position, challenger.transform.position) > 1.05f") <
        duel.index("ballImpulseSpeed"),
        "a body duel with the ball out of the challenger's reach cannot dislodge it")
require("ballOwner = null;" in duel and "looseBall = true;" in duel and
        "ApplyFirstTouch(winner, incomingVelocity)" in loose,
        "a won duel leaves a live loose ball that must still be physically reached and cushioned")
require("BallControlDistance(nearestHome, ball.position)" in loose and
        "BallControlDistance(nearestAway, ball.position)" in loose and
        "homeCanControl" in loose and "awayCanControl" in loose and
        "homeDistance < awayDistance" in loose and
        loose.index("homeCanControl") < loose.index("ApplyFirstTouch(winner, incomingVelocity)"),
        "loose-ball possession is granted to the candidate actually closest within measured boot tolerance")

# Ball physics settings are untouched, and the hot ball-control paths
# allocate no managed objects per frame.
require("ballBody.mass = 0.43f;" in ball_build and
        "ballBody.linearDamping = 0.015f;" in ball_build and
        "ballBody.solverIterations = 10;" in ball_build and
        "ballBody.solverVelocityIterations = 4;" in ball_build and
        "CollisionDetectionMode.ContinuousDynamic" in ball_build,
        "ball mass, damping, solver and collision settings are unchanged")
for label, section in (("dribble", dribble_controller), ("first touch", first_touch),
                       ("loose-ball recovery", loose)):
    require("new List" not in section and "new GameObject" not in section and
            "new Vector3[]" not in section,
            label + " control path allocates no lists/game objects per frame")

print("Unity 3D ball-control (dribble/first-touch/pass/shot/tackle) checks passed.")
