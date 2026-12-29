using System;
using System.Globalization;
using System.IO;
using UnityEngine;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Training mode: one player, one ball, one goal. The cycle runs on the
    /// proven PlayableFootballerController commands:
    ///   stand -> sprint to the ball -> receive/control it -> dribble
    ///   straight -> dribble with a turn -> stop/settle -> shoot at the goal
    ///   -> idle, then loop.
    /// The camera stays close on the player's side and follows the action.
    /// On-screen UI is exactly two buttons: PAUSE (freeze/resume) and
    /// СНАЧАЛА (restart the cycle from the stand phase).
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class TrainingModeController : MonoBehaviour
    {
        // Shared layout: the scene builder places ball/goal from these.
        public static readonly Vector3 PlayerStart = new Vector3(-2f, 0f, -12f);
        public static readonly Vector3 BallStart = new Vector3(
            1.5f, PlayableFootballerController.BallRadius, -5f);
        public static readonly Vector3 DribbleStraightEnd = new Vector3(1.5f, 0f, 7f);
        public static readonly Vector3 DribbleTurnEnd = new Vector3(-3.5f, 0f, 13.5f);
        public static readonly Vector3 GoalPosition = new Vector3(0f, 0f, 20f);
        public static readonly Vector3 ShootTarget = new Vector3(1.0f, 1.3f, 20f);

        public PlayableFootballerController Player;
        public Camera TrainingCamera;
        public float SideCameraDistance = 9f;
        public float SideCameraHeight = 3.0f;

        // Editor measurement only (TrainingSceneBuilder.RunTrainingMeasurement):
        // runs the cycle at 2x and writes diagnostics/training-mode/results.json
        // at the first Finish. Never set in the shipped training scene.
        public bool MeasurementMode;

        private enum Phase
        {
            Stand,
            RunToBall,
            Receive,
            DribbleStraight,
            DribbleTurn,
            StopWithBall,
            SettleBall,
            Shoot,
            Finish
        }

        private Phase phase;
        private float phaseTime;
        private float retryTimer;
        private bool paused;
        private bool shotIssued;
        private Vector3 approachDirection = Vector3.forward;
        private Vector3 sideDirection = Vector3.right;
        private bool cameraSnapped;
        private bool measurementWritten;

        private void Awake()
        {
            if (Player == null)
                Player = GetComponentInChildren<PlayableFootballerController>(true);
            if (TrainingCamera == null)
                TrainingCamera = GetComponentInChildren<Camera>(true);
            if (Player != null)
                Player.AiEnabled = false;
        }

        private void Start()
        {
            if (MeasurementMode)
                Time.timeScale = 2f;
            StartCycle();
        }

        private void OnDisable()
        {
            // Never leave a paused game behind when leaving the scene.
            if (paused || MeasurementMode)
                Time.timeScale = 1f;
        }

        /// <summary>Reset player and ball to the stand phase (СНАЧАЛА button).</summary>
        public void RestartCycle()
        {
            paused = false;
            Time.timeScale = 1f;
            StartCycle();
        }

        private void StartCycle()
        {
            if (Player == null || Player.Ball == null)
                return;

            Player.ResetForScenario();
            Vector3 toBall = BallStart - PlayerStart;
            toBall.y = 0f;
            approachDirection = toBall.sqrMagnitude > 0.001f
                ? toBall.normalized : Vector3.forward;
            Player.Teleport(PlayerStart, approachDirection);
            Player.SetBallState(BallStart, Vector3.zero, false);
            Player.AiEnabled = false;
            Player.CommandFace(approachDirection);

            sideDirection = Vector3.Cross(Vector3.up, approachDirection);
            if (sideDirection.sqrMagnitude < 0.001f)
                sideDirection = Vector3.right;
            sideDirection.Normalize();
            cameraSnapped = false;

            shotIssued = false;
            measurementWritten = false;
            EnterPhase(Phase.Stand);
        }

        private void EnterPhase(Phase next)
        {
            phase = next;
            phaseTime = 0f;
            retryTimer = 0f;
            if (next == Phase.Finish && MeasurementMode && !measurementWritten)
                WriteMeasurementResults();

            switch (next)
            {
                case Phase.RunToBall:
                {
                    Vector3 toBall = Player.BallPosition - Player.transform.position;
                    toBall.y = 0f;
                    if (toBall.sqrMagnitude > 0.001f)
                        approachDirection = toBall.normalized;
                    Vector3 stopPoint = Player.BallPosition -
                        approachDirection * 0.55f;
                    Player.CommandMoveTo(stopPoint, PlayableSpeedMode.Sprint, 0.3f);
                    break;
                }
                case Phase.Receive:
                {
                    Player.CommandStop();
                    Vector3 exitDir = DribbleStraightEnd - BallStart;
                    exitDir.y = 0f;
                    Player.CommandReceive(exitDir, false);
                    break;
                }
                case Phase.DribbleStraight:
                    Player.CommandDribbleTo(DribbleStraightEnd, PlayableSpeedMode.Run);
                    break;
                case Phase.DribbleTurn:
                    Player.CommandDribbleTo(DribbleTurnEnd, PlayableSpeedMode.Run);
                    break;
                case Phase.StopWithBall:
                    Player.CommandStop();
                    break;
                case Phase.SettleBall:
                    break;
                case Phase.Shoot:
                    shotIssued = false;
                    TryShoot();
                    break;
                case Phase.Stand:
                case Phase.Finish:
                    break;
            }
        }

        private bool TryShoot()
        {
            if (shotIssued || Player == null)
                return shotIssued;
            if (Player.CommandShootAt(ShootTarget, 1.05f))
            {
                shotIssued = true;
                return true;
            }
            return false;
        }

        private void Update()
        {
            if (Player == null)
                return;

            float dt = Time.deltaTime; // scaled: frozen while paused
            phaseTime += dt;
            retryTimer -= dt;

            TickPhase(dt);
            UpdateCamera(dt);
        }

        private static string Num(float value)
        {
            return value.ToString("0.00", CultureInfo.InvariantCulture);
        }

        private void WriteMeasurementResults()
        {
            measurementWritten = true;
            if (Player == null)
                return;
            string json = "{\"Touches\":" + Player.DribbleTouchCount +
                ",\"TouchFootMean\":" + Num(Player.MeanTouchFootBallDistance) +
                ",\"TouchFootMax\":" + Num(Player.MaxTouchFootBallDistance) +
                ",\"MaxFootBall\":" + Num(Player.MaxFootBallDistanceDuringDribble) +
                ",\"MaxBodyBall\":" + Num(Player.MaxBallSeparation) +
                ",\"Recoveries\":" + Player.TrainingRecoveryCount +
                ",\"Slip\":" + Num(Player.EstimatedFootSlipRatio) + "}";
            Debug.Log("[TF_TRAINING_MEASURE] " + json);
            try
            {
                string dir = Path.GetFullPath(Path.Combine(
                    Application.dataPath, "..", "..",
                    "diagnostics", "training-mode"));
                Directory.CreateDirectory(dir);
                File.WriteAllText(Path.Combine(dir, "results.json"), json);
            }
            catch (Exception exception)
            {
                Debug.LogWarning("[TF_TRAINING_MEASURE] results write failed: " +
                    exception.Message);
            }
        }

        private void TickPhase(float dt)
        {
            Vector3 playerPos = Player.transform.position;
            float ballSeparation = Player.Ball != null
                ? Vector2.Distance(
                    new Vector2(playerPos.x, playerPos.z),
                    new Vector2(Player.BallPosition.x, Player.BallPosition.z))
                : 0f;

            switch (phase)
            {
                case Phase.Stand:
                    if (phaseTime >= 1.4f)
                        EnterPhase(Phase.RunToBall);
                    break;

                case Phase.RunToBall:
                {
                    Vector3 stopPoint = Player.BallPosition -
                        approachDirection * 0.55f;
                    float distToStop = Vector2.Distance(
                        new Vector2(playerPos.x, playerPos.z),
                        new Vector2(stopPoint.x, stopPoint.z));
                    if ((distToStop < 0.7f && Player.Speed < 1.2f) || phaseTime > 12f)
                        EnterPhase(Phase.Receive);
                    break;
                }

                case Phase.Receive:
                    if (Player.HasBall)
                    {
                        EnterPhase(Phase.DribbleStraight);
                        break;
                    }
                    if (retryTimer <= 0f)
                    {
                        retryTimer = 0.6f;
                        if (!Player.IsActionActive)
                        {
                            Vector3 exitDir = DribbleStraightEnd - BallStart;
                            exitDir.y = 0f;
                            Player.CommandReceive(exitDir, false);
                        }
                        // Stopped just outside receive range: walk the last
                        // step onto the ball.
                        if (ballSeparation > 0.75f && Player.Speed < 1.0f)
                        {
                            Vector3 stopPoint = Player.BallPosition -
                                approachDirection * 0.45f;
                            Player.CommandMoveTo(stopPoint,
                                PlayableSpeedMode.Jog, 0.25f);
                        }
                    }
                    if (phaseTime > 8f)
                        EnterPhase(Phase.RunToBall);
                    break;

                case Phase.DribbleStraight:
                    if (HorizontalDistance(playerPos, DribbleStraightEnd) < 1.3f ||
                        phaseTime > 15f)
                    {
                        EnterPhase(Phase.DribbleTurn);
                    }
                    break;

                case Phase.DribbleTurn:
                    if (HorizontalDistance(playerPos, DribbleTurnEnd) < 1.2f ||
                        phaseTime > 12f)
                    {
                        EnterPhase(Phase.StopWithBall);
                    }
                    break;

                case Phase.StopWithBall:
                    if ((Player.Speed < 0.35f && phaseTime > 0.3f) || phaseTime > 5f)
                        EnterPhase(Phase.SettleBall);
                    break;

                case Phase.SettleBall:
                    // The shot needs the ball at the feet: if the last touch
                    // rolled it ahead while braking, dribble the short
                    // distance back onto it, then stop and shoot.
                    if (ballSeparation > 0.9f && Player.HasBall)
                    {
                        if (retryTimer <= 0f)
                        {
                            retryTimer = 0.5f;
                            Vector3 toBall = Player.BallPosition - playerPos;
                            toBall.y = 0f;
                            if (toBall.sqrMagnitude > 0.001f)
                            {
                                Player.CommandDribbleTo(
                                    playerPos + toBall.normalized * 1.2f,
                                    PlayableSpeedMode.Jog);
                            }
                        }
                    }
                    else if (Player.Speed < 0.6f || phaseTime > 6f)
                    {
                        Player.CommandStop();
                        EnterPhase(Phase.Shoot);
                    }
                    break;

                case Phase.Shoot:
                    if (!shotIssued)
                    {
                        if (retryTimer <= 0f)
                        {
                            retryTimer = 0.5f;
                            TryShoot();
                        }
                    }
                    else if (!Player.HasBall || phaseTime > 4f)
                    {
                        EnterPhase(Phase.Finish);
                    }
                    break;

                case Phase.Finish:
                    if (phaseTime >= 3f)
                        StartCycle();
                    break;
            }
        }

        private static float HorizontalDistance(Vector3 a, Vector3 b)
        {
            return Vector2.Distance(
                new Vector2(a.x, a.z), new Vector2(b.x, b.z));
        }

        private void UpdateCamera(float dt)
        {
            if (TrainingCamera == null || Player == null)
                return;

            Vector3 playerPos = Player.transform.position;
            Vector3 focus = playerPos;
            if (Player.Ball != null &&
                (phase == Phase.Shoot || phase == Phase.Finish))
            {
                focus = (playerPos + Player.BallPosition) * 0.5f;
            }
            else if (Player.Ball != null && Player.HasBall)
            {
                focus = (playerPos + Player.BallPosition) * 0.5f;
            }

            Vector3 facing = Player.Facing;
            facing.y = 0f;
            if (facing.sqrMagnitude > 0.001f)
            {
                Vector3 desiredSide = Vector3.Cross(Vector3.up, facing.normalized);
                if (desiredSide.sqrMagnitude > 0.001f)
                {
                    float blend = 1f - Mathf.Exp(-3f * Mathf.Max(dt, 0f));
                    sideDirection = Vector3.Lerp(
                        sideDirection, desiredSide.normalized, blend).normalized;
                }
            }

            Vector3 desiredPos = focus +
                sideDirection * SideCameraDistance +
                Vector3.up * SideCameraHeight;
            if (!cameraSnapped)
            {
                TrainingCamera.transform.position = desiredPos;
                cameraSnapped = true;
            }
            else
            {
                float blend = 1f - Mathf.Exp(-4f * Mathf.Max(dt, 0f));
                TrainingCamera.transform.position = Vector3.Lerp(
                    TrainingCamera.transform.position, desiredPos, blend);
            }
            TrainingCamera.transform.LookAt(focus + Vector3.up * 1.05f);
        }

        private void OnGUI()
        {
            float buttonWidth = Mathf.Clamp(Screen.width * 0.16f, 110f, 220f);
            float buttonHeight = Mathf.Clamp(Screen.height * 0.085f, 44f, 72f);
            float margin = 14f;

            GUIStyle style = new GUIStyle(GUI.skin.button);
            style.fontSize = Mathf.Clamp(Mathf.RoundToInt(Screen.width / 46f), 15, 30);
            style.fontStyle = FontStyle.Bold;
            Color previous = GUI.backgroundColor;
            GUI.backgroundColor = paused
                ? new Color(1f, 0.62f, 0.30f)
                : new Color(0.92f, 0.94f, 0.96f);

            Rect pauseRect = new Rect(margin, Screen.height - margin - buttonHeight,
                buttonWidth, buttonHeight);
            if (GUI.Button(pauseRect, "PAUSE", style))
                TogglePause();

            Rect restartRect = new Rect(margin * 2f + buttonWidth,
                Screen.height - margin - buttonHeight, buttonWidth, buttonHeight);
            if (GUI.Button(restartRect, "СНАЧАЛА", style))
                RestartCycle();

            GUI.backgroundColor = previous;
        }

        private void TogglePause()
        {
            paused = !paused;
            Time.timeScale = paused ? 0f : 1f;
        }
    }
}
