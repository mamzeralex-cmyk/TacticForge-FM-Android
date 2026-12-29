using System;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using UnityEngine;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Training mode: one player, one ball, one goal. The cycle runs on the
    /// proven PlayableFootballerController commands:
    ///   stand -> sprint to the ball -> receive/control it -> dribble
    ///   straight -> dribble with a turn -> stop/settle -> shoot at the goal
    ///   -> idle, then loop.
    /// When CmuStraightMode is set (the shipped training scene), the
    /// legacy cycle is replaced by the CMU mocap straight dribble: a
    /// root-motion run to the ball, ownership handed over at touching
    /// distance, then straight dribbles down the lane with touches only
    /// from the clip's foot-contact events (turns/shooting come later).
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

        // CMU straight-dribble mode (training scene default): root-motion
        // mocap run, event touches only, lane resets; no turns, no shot.
        public bool CmuStraightMode;

        // Measurement window: sim seconds of owned-ball CMU running
        // before results.json is written (lane resets keep accumulating).
        public const float CmuMeasureDribbleSeconds = 18f;

        private enum Phase
        {
            CmuRunUp,
            CmuDribbleStraight,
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
        private float cmuDribbleTime;
        private float stillTimer;
        private int stillIndex;
        private bool stillWarned;
        private RenderTexture stillRenderTexture;
        private Texture2D stillTexture;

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

            if (CmuStraightMode)
            {
                StartCmuCycle();
                return;
            }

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

        private void StartCmuCycle()
        {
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
            cmuDribbleTime = 0f;
            stillTimer = 0f;
            EnterPhase(Phase.CmuRunUp);
        }

        // Lane reset inside the CMU run: the player/ball are rewound to
        // the lane start (already owned, rolling) WITHOUT a metrics
        // reset, so touches, distances, lean and slip accumulate over
        // the whole measurement window.
        private void ResetCmuLaneRun()
        {
            Vector3 laneDir = DribbleStraightEnd - BallStart;
            laneDir.y = 0f;
            laneDir.Normalize();
            Vector3 start = BallStart - laneDir * 1.1f;
            Player.Teleport(start, laneDir);
            Player.SetBallState(BallStart, Vector3.zero, true);
            Player.CommandFace(laneDir);
            sideDirection = Vector3.Cross(Vector3.up, laneDir);
            sideDirection.Normalize();
            EnterPhase(Phase.CmuDribbleStraight);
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
                case Phase.CmuRunUp:
                {
                    Vector3 stopPoint = Player.BallPosition -
                        approachDirection * 0.55f;
                    Player.CommandMoveTo(stopPoint, PlayableSpeedMode.Sprint, 0.3f);
                    break;
                }
                case Phase.CmuDribbleStraight:
                    Player.CommandDribbleTo(DribbleStraightEnd, PlayableSpeedMode.Run);
                    break;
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

            if (CmuStraightMode && MeasurementMode &&
                phase == Phase.CmuDribbleStraight)
            {
                CaptureCmuStill(dt);
            }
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
                ",\"Slip\":" + Num(Player.EstimatedFootSlipRatio) +
                ",\"LeanMean\":" + Num(Player.CmuTorsoLeanMean) +
                ",\"LeanMax\":" + Num(Player.CmuTorsoLeanMax) +
                ",\"SlipMeanMps\":" + Num(Player.CmuStanceSlipMeanMps) +
                ",\"SlipMaxMps\":" + Num(Player.CmuStanceSlipMaxMps) +
                ",\"RootTravel\":" + Num(Player.CmuRootTravel) + "}";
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
                case Phase.CmuRunUp:
                {
                    // Root-motion run to the standing ball. Ownership is
                    // handed over at touching distance (no receive clip,
                    // no receive action): from here the ball may only be
                    // impulsed by foot-contact events.
                    Vector3 stopPoint = Player.BallPosition -
                        approachDirection * 0.55f;
                    float distToStop = Vector2.Distance(
                        new Vector2(playerPos.x, playerPos.z),
                        new Vector2(stopPoint.x, stopPoint.z));
                    if (ballSeparation < 0.75f ||
                        (distToStop < 0.7f && Player.Speed < 1.2f) ||
                        phaseTime > 12f)
                    {
                        Player.SetBallState(Player.BallPosition,
                            Vector3.zero, true);
                        EnterPhase(Phase.CmuDribbleStraight);
                    }
                    break;
                }

                case Phase.CmuDribbleStraight:
                {
                    cmuDribbleTime += dt;
                    if (MeasurementMode &&
                        cmuDribbleTime >= CmuMeasureDribbleSeconds)
                    {
                        EnterPhase(Phase.Finish);
                        break;
                    }
                    if (HorizontalDistance(playerPos, DribbleStraightEnd) < 1.6f ||
                        playerPos.z > DribbleStraightEnd.z + 3f ||
                        phaseTime > 30f)
                    {
                        ResetCmuLaneRun();
                    }
                    break;
                }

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

        // Side-view stills for the CMU measurement (diagnostics/
        // training-mode/stills/f####.png). manualExit editor runs have
        // no Texture2D.EncodeToPNG, so the ScenarioRunner encoder is
        // mirrored here (same build constraint).
        private void CaptureCmuStill(float dt)
        {
            stillTimer -= dt;
            if (stillTimer > 0f)
                return;
            stillTimer = 0.45f;
            if (TrainingCamera == null)
                return;
            const int width = 640;
            const int height = 360;
            try
            {
                if (stillRenderTexture == null || stillRenderTexture.width != width ||
                    stillRenderTexture.height != height)
                {
                    if (stillRenderTexture != null) Destroy(stillRenderTexture);
                    stillRenderTexture = new RenderTexture(width, height, 24,
                        RenderTextureFormat.ARGB32);
                }
                if (stillTexture == null || stillTexture.width != width ||
                    stillTexture.height != height)
                {
                    if (stillTexture != null) Destroy(stillTexture);
                    stillTexture = new Texture2D(width, height,
                        TextureFormat.RGBA32, false);
                }
                RenderTexture previous = RenderTexture.active;
                RenderTexture previousTarget = TrainingCamera.targetTexture;
                try
                {
                    TrainingCamera.targetTexture = stillRenderTexture;
                    TrainingCamera.Render();
                    RenderTexture.active = stillRenderTexture;
                    stillTexture.ReadPixels(
                        new Rect(0, 0, width, height), 0, 0);
                    stillTexture.Apply();
                    string dir = Path.GetFullPath(Path.Combine(
                        Application.dataPath, "..", "..",
                        "diagnostics", "training-mode", "stills"));
                    Directory.CreateDirectory(dir);
                    string file = Path.Combine(dir,
                        "f" + stillIndex.ToString("D4") + ".png");
                    stillIndex++;
                    File.WriteAllBytes(file, EncodePng(stillTexture));
                }
                finally
                {
                    TrainingCamera.targetTexture = previousTarget;
                    RenderTexture.active = previous;
                }
            }
            catch (Exception exception)
            {
                if (!stillWarned)
                {
                    stillWarned = true;
                    Debug.LogWarning("[TF_TRAINING_MEASURE] still capture " +
                        "failed: " + exception.Message);
                }
            }
        }

        private static byte[] EncodePng(Texture2D texture)
        {
            int width = texture.width;
            int height = texture.height;
            Color32[] pixels = texture.GetPixels32();
            byte[] raw = new byte[(width * 4 + 1) * height];
            int p = 0;
            for (int y = height - 1; y >= 0; y--)
            {
                raw[p++] = 0;
                int rowStart = y * width;
                for (int x = 0; x < width; x++)
                {
                    Color32 c = pixels[rowStart + x];
                    raw[p++] = c.r;
                    raw[p++] = c.g;
                    raw[p++] = c.b;
                    raw[p++] = c.a;
                }
            }
            byte[] compressed;
            using (MemoryStream ms = new MemoryStream())
            {
                ms.WriteByte(0x78);
                ms.WriteByte(0x9C);
                using (DeflateStream deflate = new DeflateStream(ms,
                    CompressionMode.Compress, true))
                {
                    deflate.Write(raw, 0, raw.Length);
                }
                uint sumA = 1;
                uint sumB = 0;
                for (int i = 0; i < raw.Length; i++)
                {
                    sumA = (sumA + raw[i]) % 65521;
                    sumB = (sumB + sumA) % 65521;
                }
                uint adler = (sumB << 16) | sumA;
                ms.WriteByte((byte)(adler >> 24));
                ms.WriteByte((byte)(adler >> 16));
                ms.WriteByte((byte)(adler >> 8));
                ms.WriteByte((byte)adler);
                compressed = ms.ToArray();
            }
            using (MemoryStream png = new MemoryStream())
            {
                png.Write(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }, 0, 8);
                byte[] ihdr = new byte[13];
                WriteBe32(ihdr, 0, (uint)width);
                WriteBe32(ihdr, 4, (uint)height);
                ihdr[8] = 8;
                ihdr[9] = 6;
                WritePngChunk(png, "IHDR", ihdr);
                WritePngChunk(png, "IDAT", compressed);
                WritePngChunk(png, "IEND", new byte[0]);
                return png.ToArray();
            }
        }

        private static void WriteBe32(byte[] data, int offset, uint value)
        {
            data[offset] = (byte)(value >> 24);
            data[offset + 1] = (byte)(value >> 16);
            data[offset + 2] = (byte)(value >> 8);
            data[offset + 3] = (byte)value;
        }

        private static void WritePngChunk(Stream stream, string type, byte[] data)
        {
            byte[] length = new byte[4];
            WriteBe32(length, 0, (uint)data.Length);
            stream.Write(length, 0, 4);
            uint crc = 0xFFFFFFFF;
            for (int i = 0; i < type.Length; i++)
            {
                stream.WriteByte((byte)type[i]);
                crc = Crc32Update(crc, (byte)type[i]);
            }
            stream.Write(data, 0, data.Length);
            for (int i = 0; i < data.Length; i++)
                crc = Crc32Update(crc, data[i]);
            crc ^= 0xFFFFFFFF;
            byte[] crcBytes = new byte[4];
            WriteBe32(crcBytes, 0, crc);
            stream.Write(crcBytes, 0, 4);
        }

        private static uint Crc32Update(uint crc, byte value)
        {
            crc ^= value;
            for (int i = 0; i < 8; i++)
                crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320 : crc >> 1;
            return crc;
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
