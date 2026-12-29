using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using UnityEngine;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Deterministic scenario test for the playable reference footballer.
    /// Each scenario resets player/ball/opponents, issues real controller
    /// commands (receive, turn, dribble, pass, shoot) and verifies physical
    /// outcomes (possession retained, ball reached a target zone, shot found
    /// the goal mouth) rather than checking that an animation was triggered.
    /// A follow camera records PNG frames at 4 fps into
    /// diagnostics/footballer-reference/playable-test/frames for the video,
    /// plus one still per scenario, and results.json with every metric.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class PlayableFootballerScenarioRunner : MonoBehaviour
    {
        [Serializable]
        public sealed class ScenarioResult
        {
            public string Name;
            public bool Passed;
            public string Detail;
            public float MaxSpeed;
            public int DribbleTouches;
            public float MaxBallSeparation;
            public float Duration;
        }

        [Serializable]
        public sealed class ResultsFile
        {
            public ScenarioResult[] Scenarios;
            public bool AllPassed;
            public int PassedCount;
            public float TotalDurationSeconds;
            public string GeneratedAtUtc;
        }

        public PlayableFootballerController Player;
        public Transform OpponentA;
        public Transform OpponentB;
        public Transform Teammate;
        public Camera TestCamera;
        public bool RunOnAwake;
        public bool CaptureFrames = true;
        public float FrameIntervalSeconds = 0.25f;
        public int FrameWidth = 768;
        public int FrameHeight = 432;

        private readonly List<ScenarioResult> results = new List<ScenarioResult>();
        private bool running;
        private bool waitSuccess;
        private float captureTimer;
        private int frameIndex;
        private RenderTexture frameRenderTexture;
        private Texture2D frameTexture;
        private bool patrolOpponentA;
        private bool returnArmed;
        private float scenarioStartedAt;
        private float minOpponentDistance = float.MaxValue;
        private float minSpeedDuringCut;
        private float suiteStartedRealtime;

        private string FramesDirectory
        {
            get
            {
                return Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..",
                    "diagnostics", "footballer-reference", "playable-test", "frames"));
            }
        }

        private string StillsDirectory
        {
            get
            {
                return Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..",
                    "diagnostics", "footballer-reference", "playable-test", "stills"));
            }
        }

        private string ResultsPath
        {
            get
            {
                return Path.GetFullPath(Path.Combine(Application.dataPath, "..", "..",
                    "diagnostics", "footballer-reference", "playable-test", "results.json"));
            }
        }

        // Appends one diagnostic line to diagnostics/ci/playable-diagnostics.txt
        // (workspace file the CI job mirrors into check-run annotations) and
        // to the Unity log. Never throws.
        public static void Diag(string message)
        {
            try
            {
                string dir = Path.GetFullPath(Path.Combine(
                    Application.dataPath, "..", "..", "diagnostics", "ci"));
                Directory.CreateDirectory(dir);
                File.AppendAllText(Path.Combine(dir, "playable-diagnostics.txt"),
                    DateTime.UtcNow.ToString("o") + " " + message + "\n");
            }
            catch
            {
                // Diagnostics must never break the suite.
            }
            Debug.Log("[TF_PLAYABLE_DIAG] " + message);
        }

        private void Start()
        {
            Diag("Runner.Start fired. RunOnAwake=" + RunOnAwake +
                ", running=" + running + ", Player=" + (Player != null) +
                ", Camera=" + (TestCamera != null));
            if (RunOnAwake && !running)
                StartCoroutine(RunAllScenarios());
        }

        private void OnDestroy()
        {
            if (frameTexture != null) Destroy(frameTexture);
            if (frameRenderTexture != null)
            {
                frameRenderTexture.Release();
                Destroy(frameRenderTexture);
            }
        }

        private void Update()
        {
            // Watchdog: never hang a CI batch forever on a stuck scenario.
            if (running && suiteStartedRealtime > 0f &&
                Time.realtimeSinceStartup - suiteStartedRealtime > 420f)
            {
                Debug.LogError("[TF_PLAYABLE] suite watchdog timeout after 420 s; " +
                    "finishing with " + results.Count + " recorded scenarios");
                FinishSuite();
                running = false;
                return;
            }

            if (patrolOpponentA && OpponentA != null)
            {
                Vector3 p = OpponentA.position;
                p.x = Mathf.Sin(Time.time * 0.85f) * 1.35f;
                OpponentA.position = p;
            }

            if (returnArmed && Teammate != null && Player != null && Player.Ball != null)
            {
                Vector3 ballPos = Player.BallPosition;
                float dist = Vector3.Distance(
                    new Vector3(ballPos.x, 0f, ballPos.z),
                    new Vector3(Teammate.position.x, 0f, Teammate.position.z));
                if (dist < 0.85f && !Player.HasBall)
                {
                    Vector3 target = Player.transform.position +
                        Player.Velocity * 0.42f + Vector3.up * PlayableFootballerController.BallRadius;
                    Vector3 flat = target - ballPos;
                    flat.y = 0f;
                    if (flat.sqrMagnitude > 0.04f)
                    {
                        Player.ApplyExternalBallVelocity(flat.normalized * 8.5f);
                        Player.CommandReceive(Vector3.forward, false);
                        returnArmed = false;
                    }
                }
            }

            if (Player != null && OpponentA != null && running)
            {
                float d = Vector3.Distance(
                    new Vector3(Player.transform.position.x, 0f, Player.transform.position.z),
                    new Vector3(OpponentA.position.x, 0f, OpponentA.position.z));
                if (OpponentB == null || true)
                {
                    // Track the closest active obstacle for the avoidance test.
                    float dB = OpponentB != null ? Vector3.Distance(
                        new Vector3(Player.transform.position.x, 0f, Player.transform.position.z),
                        new Vector3(OpponentB.position.x, 0f, OpponentB.position.z)) : float.MaxValue;
                    minOpponentDistance = Mathf.Min(minOpponentDistance, d, dB);
                }
            }

            UpdateCamera();
            if (running && CaptureFrames)
            {
                captureTimer += Time.deltaTime;
                if (captureTimer >= FrameIntervalSeconds)
                {
                    captureTimer = 0f;
                    CaptureFrame(FramesDirectory, "f" + frameIndex.ToString("D4") + ".png");
                    frameIndex++;
                }
            }
        }

        private void UpdateCamera()
        {
            if (TestCamera == null || Player == null) return;
            Vector3 playerPos = Player.transform.position;
            Vector3 focus = playerPos;
            if (Player.Ball != null)
                focus = (playerPos + Player.BallPosition) * 0.5f;
            Vector3 desired = new Vector3(
                focus.x * 0.55f + 10.5f, 6.2f, focus.z - 11.5f);
            if (!Application.isPlaying)
                TestCamera.transform.position = desired;
            else
                TestCamera.transform.position = Vector3.Lerp(
                    TestCamera.transform.position, desired, 1f - Mathf.Exp(-4f * Time.deltaTime));
            TestCamera.transform.LookAt(focus + Vector3.up * 0.8f);
        }

        private void CaptureFrame(string directory, string fileName)
        {
            if (TestCamera == null) return;
            Directory.CreateDirectory(directory);
            if (frameRenderTexture == null ||
                frameRenderTexture.width != FrameWidth || frameRenderTexture.height != FrameHeight)
            {
                if (frameRenderTexture != null) { frameRenderTexture.Release(); Destroy(frameRenderTexture); }
                frameRenderTexture = new RenderTexture(FrameWidth, FrameHeight, 24, RenderTextureFormat.ARGB32);
            }
            if (frameTexture == null ||
                frameTexture.width != FrameWidth || frameTexture.height != FrameHeight)
            {
                if (frameTexture != null) Destroy(frameTexture);
                frameTexture = new Texture2D(FrameWidth, FrameHeight, TextureFormat.RGBA32, false);
            }
            RenderTexture previous = RenderTexture.active;
            RenderTexture previousTarget = TestCamera.targetTexture;
            try
            {
                TestCamera.targetTexture = frameRenderTexture;
                TestCamera.Render();
                RenderTexture.active = frameRenderTexture;
                frameTexture.ReadPixels(new Rect(0, 0, FrameWidth, FrameHeight), 0, 0);
                frameTexture.Apply();
                File.WriteAllBytes(Path.Combine(directory, fileName), EncodePng(frameTexture));
            }
            catch (Exception exception)
            {
                Debug.LogWarning("[TF_PLAYABLE] frame capture failed: " + exception.Message);
            }
            finally
            {
                TestCamera.targetTexture = previousTarget;
                RenderTexture.active = previous;
            }
        }


        // Manual PNG encoder (Unity 6 removed Texture2D.EncodeToPNG and this
        // project targets a build without ImageConversion available).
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
                using (DeflateStream deflate = new DeflateStream(ms, CompressionMode.Compress, true))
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
                ihdr[8] = 8;  // bit depth
                ihdr[9] = 6;  // RGBA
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
            for (int i = 0; i < data.Length; i++) crc = Crc32Update(crc, data[i]);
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

        // ------------------------------------------------------------------
        // Scenario plumbing
        // ------------------------------------------------------------------

        private IEnumerator RunAllScenarios()
        {
            if (running) yield break;
            // Pump the inner suite manually so an exception in any scenario
            // is caught here (yield inside try/catch is not legal C#) and
            // still produces results.json via FinishSuite.
            IEnumerator inner = RunAllScenariosInner();
            Exception suiteError = null;
            while (suiteError == null)
            {
                object current = null;
                bool moved;
                try
                {
                    moved = inner.MoveNext();
                    if (moved) current = inner.Current;
                }
                catch (Exception exception)
                {
                    suiteError = exception;
                    moved = false;
                }
                if (!moved) break;
                yield return current;
            }
            if (suiteError != null)
            {
                Diag("SUITE EXCEPTION: " + suiteError);
                FinishSuite();
                running = false;
            }
        }

        private IEnumerator RunAllScenariosInner()
        {
            if (running) yield break;
            running = true;
            suiteStartedRealtime = Time.realtimeSinceStartup;
            results.Clear();
            frameIndex = 0;
            captureTimer = 0f;
            if (CaptureFrames)
            {
                Directory.CreateDirectory(FramesDirectory);
                Directory.CreateDirectory(StillsDirectory);
                foreach (string stale in Directory.GetFiles(FramesDirectory, "*.png"))
                    File.Delete(stale);
            }
            Debug.Log("[TF_PLAYABLE] scenario suite started");

            yield return ScenarioReceiveAndTurn();
            yield return ScenarioTurnWithBall();
            yield return ScenarioDribbleAtSpeed();
            yield return ScenarioChangeDirection();
            yield return ScenarioBeatObstacle();
            yield return ScenarioPassToTarget();
            yield return ScenarioOneTwoReturn();
            yield return ScenarioSprintOntoBall();
            yield return ScenarioCutInsideToShootLane();
            yield return ScenarioShootAtGoal();
            yield return ScenarioAutonomousPlay();

            FinishSuite();
            running = false;
        }

        private void FinishSuite()
        {
            int passed = 0;
            float total = 0f;
            for (int i = 0; i < results.Count; i++)
            {
                if (results[i].Passed) passed++;
                total += results[i].Duration;
            }
            var file = new ResultsFile
            {
                Scenarios = results.ToArray(),
                AllPassed = passed == results.Count && results.Count == 11,
                PassedCount = passed,
                TotalDurationSeconds = total,
                GeneratedAtUtc = DateTime.UtcNow.ToString("o")
            };
            Diag("FinishSuite: passed=" + passed + "/" + results.Count +
                ", writing " + ResultsPath);
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(ResultsPath));
                File.WriteAllText(ResultsPath, JsonUtility.ToJson(file, true));
            }
            catch (Exception exception)
            {
                Diag("FinishSuite write failed: " + exception);
                // Fall back to a minimal hand-built JSON so CI validation can
                // still report how far the suite got.
                try
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(ResultsPath));
                    File.WriteAllText(ResultsPath,
                        "{\"AllPassed\":false,\"PassedCount\":" + passed +
                        ",\"TotalDurationSeconds\":" + total +
                        ",\"Scenarios\":[],\"GeneratedAtUtc\":\"" +
                        DateTime.UtcNow.ToString("o") + "\"}");
                    Diag("FinishSuite fallback JSON written.");
                }
                catch (Exception fallbackException)
                {
                    Diag("FinishSuite fallback write also failed: " + fallbackException);
                }
            }
            Debug.Log("[TF_PLAYABLE] suite finished: " + passed + "/" + results.Count +
                " passed. Results: " + ResultsPath);
#if UNITY_EDITOR
            UnityEditor.EditorApplication.isPlaying = false;
#endif
        }

        private void RecordScenario(string name, bool passed, string detail)
        {
            var result = new ScenarioResult
            {
                Name = name,
                Passed = passed,
                Detail = detail,
                MaxSpeed = Player != null ? Player.MaxSpeedObserved : 0f,
                DribbleTouches = Player != null ? Player.DribbleTouchCount : 0,
                MaxBallSeparation = Player != null ? Player.MaxBallSeparation : 0f,
                Duration = Time.time - scenarioStartedAt
            };
            results.Add(result);
            int index = results.Count;
            CaptureFrame(StillsDirectory,
                "scenario-" + index.ToString("00") + "-" + Slug(name) + ".png");
            Debug.Log("[TF_PLAYABLE] SCENARIO " + index + " " + (passed ? "PASS" : "FAIL") +
                " " + name + " | " + detail);
        }

        private static string Slug(string name)
        {
            // Artifact upload rejects ':' ',' '|' and friends in file names.
            var sb = new System.Text.StringBuilder(name.Length);
            foreach (char c in name.ToLowerInvariant())
                sb.Append((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-'
                    ? c : '-');
            return sb.ToString();
        }

        private IEnumerator WaitCondition(Func<bool> condition, float timeoutSeconds)
        {
            waitSuccess = false;
            float elapsed = 0f;
            while (elapsed < timeoutSeconds)
            {
                if (condition()) { waitSuccess = true; yield break; }
                elapsed += Time.deltaTime;
                yield return null;
            }
        }

        private IEnumerator Pause(float seconds)
        {
            yield return new WaitForSeconds(seconds);
        }

        private void ResetActors(Vector3 playerPos, Vector3 playerFacing,
            Vector3 ballPos, Vector3 ballVelocity, bool owned,
            Vector3 opponentA, Vector3 opponentB, Vector3 teammate)
        {
            patrolOpponentA = false;
            returnArmed = false;
            minOpponentDistance = float.MaxValue;
            minSpeedDuringCut = float.MaxValue;
            scenarioStartedAt = Time.time;
            if (OpponentA != null) OpponentA.position = opponentA;
            if (OpponentB != null) OpponentB.position = opponentB;
            if (Teammate != null) Teammate.position = teammate;
            Player.AiEnabled = false;
            Player.ResetForScenario();
            Player.Teleport(playerPos, playerFacing);
            Player.SetBallState(ballPos, ballVelocity, owned);
            UpdateCamera(true);
            UpdateCameraImmediate();
        }

        // Scenario setup where the ball belongs at the player's feet.
        // Move the footballer first, then derive the ball from the new pose.
        private void ResetActorsInFront(Vector3 playerPos, Vector3 playerFacing,
            float ballAhead, Vector3 ballVelocity, bool owned,
            Vector3 opponentA, Vector3 opponentB, Vector3 teammate)
        {
            ResetActors(playerPos, playerFacing, playerPos, Vector3.zero, false,
                opponentA, opponentB, teammate);
            Vector3 forward = Player.Facing;
            forward.y = 0f;
            if (forward.sqrMagnitude < 0.001f) forward = Vector3.forward;
            forward.Normalize();
            Vector3 ballPos = Player.transform.position + forward * ballAhead +
                Vector3.up * PlayableFootballerController.BallRadius;
            Player.SetBallState(ballPos, ballVelocity, owned);
        }

        private void UpdateCamera(bool snap)
        {
            UpdateCamera();
        }

        private void UpdateCameraImmediate()
        {
            if (TestCamera == null || Player == null) return;
            Vector3 focus = Player.transform.position;
            if (Player.Ball != null) focus = (focus + Player.BallPosition) * 0.5f;
            TestCamera.transform.position = new Vector3(focus.x * 0.55f + 10.5f, 6.2f, focus.z - 11.5f);
            TestCamera.transform.LookAt(focus + Vector3.up * 0.8f);
        }

        private bool BallControlled()
        {
            if (Player == null || Player.Ball == null) return false;
            if (!Player.HasBall) return false;
            Vector3 toBall = Player.BallPosition - Player.transform.position;
            toBall.y = 0f;
            return toBall.magnitude < 1.6f;
        }

        private bool BallNear(Vector3 point, float radius)
        {
            if (Player == null || Player.Ball == null) return false;
            Vector3 ball = Player.BallPosition;
            float dx = ball.x - point.x;
            float dz = ball.z - point.z;
            return dx * dx + dz * dz <= radius * radius;
        }

        // ------------------------------------------------------------------
        // Scenarios 1-10 (match the brief) + autonomous AI check
        // ------------------------------------------------------------------

        private IEnumerator ScenarioReceiveAndTurn()
        {
            ResetActors(new Vector3(0f, 0f, 0f), Vector3.forward,
                new Vector3(-5f, 0.9f, -5f), new Vector3(4.95f, -0.4f, 4.95f), false,
                new Vector3(14f, 0f, 6f), new Vector3(-14f, 0f, 10f), new Vector3(10f, 0f, -8f));
            Player.CommandReceive(Vector3.forward, false);
            yield return WaitCondition(() => Player.HasBall, 7f);
            bool received = waitSuccess;
            if (received)
            {
                Player.CommandDribbleTo(new Vector3(0f, 0f, 6f), PlayableSpeedMode.Jog);
                yield return WaitCondition(() => Player.transform.position.z > 4.5f, 6f);
            }
            RecordScenario("Receive ball and turn upfield", received && BallControlled(),
                "possession gained=" + received +
                ", controlled=" + BallControlled() +
                ", last event=" + Player.LastEvent);
            yield return Pause(0.5f);
        }

        private IEnumerator ScenarioTurnWithBall()
        {
            ResetActorsInFront(new Vector3(0f, 0f, -2f),
                Vector3.back, 0.45f, Vector3.zero, true,
                new Vector3(14f, 0f, 6f), new Vector3(-14f, 0f, 10f), new Vector3(10f, 0f, -8f));
            Player.CommandDribbleTo(new Vector3(0f, 0f, 9f), PlayableSpeedMode.Run);
            yield return WaitCondition(() =>
                Vector3.Dot(Player.Facing, Vector3.forward) > 0.65f && Player.Speed > 2.8f, 6f);
            bool turned = waitSuccess;
            RecordScenario("180 degree turn with ball", turned && Player.HasBall,
                "facing achieved=" + turned + ", speed=" + Player.Speed.ToString("0.0") +
                ", retained=" + Player.HasBall);
            yield return Pause(0.5f);
        }

        private IEnumerator ScenarioDribbleAtSpeed()
        {
            ResetActorsInFront(new Vector3(0f, 0f, -10f),
                Vector3.forward, 0.45f, Vector3.zero, true,
                new Vector3(15f, 0f, 4f), new Vector3(-15f, 0f, 12f), new Vector3(12f, 0f, -12f));
            Player.CommandDribbleTo(new Vector3(0f, 0f, 16f), PlayableSpeedMode.Sprint);
            yield return WaitCondition(() => Player.transform.position.z > 15f, 9f);
            bool reached = waitSuccess;
            bool ok = reached && Player.DribbleTouchCount >= 4 &&
                Player.MaxBallSeparation < 2.8f && Player.BallSeparationTime < 0.6f &&
                Player.MaxSpeedObserved > 5.2f && Player.HasBall;
            RecordScenario("Dribble at speed", ok,
                "reached=" + reached + ", touches=" + Player.DribbleTouchCount +
                ", max separation=" + Player.MaxBallSeparation.ToString("0.00") + " m" +
                ", lost-control time=" + Player.BallSeparationTime.ToString("0.00") + " s" +
                ", top speed=" + Player.MaxSpeedObserved.ToString("0.0") + " m/s" +
                ", foot slip=" + Player.EstimatedFootSlipRatio.ToString("0.00"));
            yield return Pause(0.5f);
        }

        private IEnumerator ScenarioChangeDirection()
        {
            ResetActorsInFront(new Vector3(0f, 0f, -8f),
                Vector3.forward, 0.45f, Vector3.zero, true,
                new Vector3(15f, 0f, 6f), new Vector3(-15f, 0f, -2f), new Vector3(-12f, 0f, 12f));
            Player.CommandDribbleTo(new Vector3(0f, 0f, 2f), PlayableSpeedMode.Run);
            yield return WaitCondition(() => Player.transform.position.z > 1.2f, 6f);
            bool firstLeg = waitSuccess;
            minSpeedDuringCut = Player.Speed;
            Player.CommandDribbleTo(new Vector3(9f, 0f, 2f), PlayableSpeedMode.Run);
            float cutStart = Time.time;
            yield return WaitCondition(() =>
            {
                if (Time.time - cutStart > 0.25f)
                    minSpeedDuringCut = Mathf.Min(minSpeedDuringCut, Player.Speed);
                return Player.transform.position.x > 8f;
            }, 7f);
            bool secondLeg = waitSuccess;
            bool cutContinuously = minSpeedDuringCut > 0.9f;
            RecordScenario("Change direction at pace", firstLeg && secondLeg && Player.HasBall && cutContinuously,
                "legs=" + firstLeg + "/" + secondLeg +
                ", lowest speed in cut=" + minSpeedDuringCut.ToString("0.0") + " m/s" +
                ", touches=" + Player.DribbleTouchCount + ", retained=" + Player.HasBall +
                ", end=(" + Player.transform.position.x.ToString("0.0") + "," +
                Player.transform.position.z.ToString("0.0") + ")");
            yield return Pause(0.5f);
        }

        private IEnumerator ScenarioBeatObstacle()
        {
            ResetActorsInFront(new Vector3(-2f, 0f, -6f),
                Vector3.forward, 0.45f, Vector3.zero, true,
                new Vector3(0f, 0f, 3f), new Vector3(-15f, 0f, 14f), new Vector3(13f, 0f, -10f));
            patrolOpponentA = true;
            Player.CommandDribbleTo(new Vector3(1f, 0f, 13f), PlayableSpeedMode.Sprint);
            yield return WaitCondition(() => Player.transform.position.z > 11.5f, 9f);
            bool passed = waitSuccess;
            patrolOpponentA = false;
            bool ok = passed && Player.HasBall && minOpponentDistance > 0.75f;
            RecordScenario("Beat the obstacle mannequin", ok,
                "passed=" + passed + ", closest approach=" +
                minOpponentDistance.ToString("0.00") + " m" +
                ", touches=" + Player.DribbleTouchCount + ", retained=" + Player.HasBall +
                ", last event=" + Player.LastEvent);
            yield return Pause(0.5f);
        }

        private IEnumerator ScenarioPassToTarget()
        {
            ResetActorsInFront(new Vector3(-4f, 0f, 0f),
                Vector3.forward, 0.45f, Vector3.zero, true,
                new Vector3(15f, 0f, 10f), new Vector3(-15f, 0f, 12f), new Vector3(12f, 0f, -8f));
            Vector3 target = new Vector3(7f, PlayableFootballerController.BallRadius, 7f);
            bool launched = Player.CommandPassTo(target, PlayablePassStyle.InsideFoot, 1f);
            float arrivalSpeed = -1f;
            yield return WaitCondition(() =>
            {
                if (arrivalSpeed < 0f && BallNear(target, 1.3f))
                    arrivalSpeed = new Vector2(Player.BallVelocity.x, Player.BallVelocity.z).magnitude;
                return arrivalSpeed >= 0f;
            }, 7f);
            bool arrived = arrivalSpeed >= 0f;
            bool ok = launched && arrived && arrivalSpeed < 13f;
            RecordScenario("Pass into the target zone", ok,
                "launched=" + launched + ", arrived=" + arrived +
                ", arrival speed=" + (arrived ? arrivalSpeed.ToString("0.0") : "-") +
                " m/s, ball at " + Player.BallPosition);
            yield return Pause(0.5f);
        }

        private IEnumerator ScenarioOneTwoReturn()
        {
            ResetActorsInFront(new Vector3(-3f, 0f, -2f),
                Vector3.forward, 0.45f, Vector3.zero, true,
                new Vector3(-13f, 0f, 8f), new Vector3(14f, 0f, 0f), new Vector3(4f, 0f, 3f));
            bool launched = Player.CommandPassTo(
                new Vector3(4f, PlayableFootballerController.BallRadius, 3f),
                PlayablePassStyle.InsideFoot, 0.95f);
            returnArmed = true;
            yield return WaitCondition(() => !Player.HasBall, 3f);
            Player.CommandDribbleTo(new Vector3(0f, 0f, 10f), PlayableSpeedMode.Sprint);
            yield return WaitCondition(() => Player.HasBall && Player.transform.position.z > 6.5f, 10f);
            bool rejoined = waitSuccess;
            RecordScenario("One-two: pass, return, receive in motion", launched && rejoined && Player.HasBall,
                "pass launched=" + launched + ", rejoined play=" + rejoined +
                ", player z=" + Player.transform.position.z.ToString("0.0") +
                ", possessions=" + Player.PossessionsGained +
                ", last event=" + Player.LastEvent);
            yield return Pause(0.5f);
        }

        private IEnumerator ScenarioSprintOntoBall()
        {
            ResetActors(new Vector3(-6f, 0f, -4f), Vector3.forward,
                new Vector3(-2f, PlayableFootballerController.BallRadius, 4f),
                new Vector3(3.2f, 0f, 8.4f), false,
                new Vector3(14f, 0f, 10f), new Vector3(-14f, 0f, 2f), new Vector3(11f, 0f, -9f));
            Player.CommandReceive(Vector3.forward, false);
            yield return WaitCondition(() => Player.HasBall && Player.transform.position.z > 11f, 9f);
            bool ok = waitSuccess && Player.HasBall;
            RecordScenario("Sprint onto a moving ball", ok,
                "controlled=" + ok + ", top speed=" + Player.MaxSpeedObserved.ToString("0.0") +
                " m/s, touches=" + Player.DribbleTouchCount +
                ", last event=" + Player.LastEvent);
            yield return Pause(0.5f);
        }

        private IEnumerator ScenarioCutInsideToShootLane()
        {
            ResetActorsInFront(new Vector3(-8f, 0f, 5f),
                Vector3.forward, 0.45f, Vector3.zero, true,
                new Vector3(-4f, 0f, 10f), new Vector3(13f, 0f, 16f), new Vector3(-13f, 0f, -6f));
            Player.CommandDribbleTo(new Vector3(-1f, 0f, 15f), PlayableSpeedMode.Sprint);
            yield return WaitCondition(() =>
                Vector3.Distance(Player.transform.position, Player.AttackGoalPosition) < 16f, 9f);
            bool inLane = waitSuccess;
            bool inside = Player.transform.position.x > OpponentA.position.x - 1.5f;
            bool ok = inLane && inside && Player.HasBall;
            RecordScenario("Cut inside into the shooting lane", ok,
                "in lane=" + inLane + ", inside of marker=" + inside +
                ", player x=" + Player.transform.position.x.ToString("0.0") +
                ", touches=" + Player.DribbleTouchCount + ", retained=" + Player.HasBall);
            yield return Pause(0.5f);
        }

        private IEnumerator ScenarioShootAtGoal()
        {
            ResetActorsInFront(new Vector3(1.5f, 0f, 13f),
                Vector3.forward, 0.45f, Vector3.zero, true,
                new Vector3(-1.6f, 0f, 26.5f), new Vector3(-12f, 0f, 8f), new Vector3(12f, 0f, 2f));
            Vector3 target = new Vector3(2.8f, 1.7f, Player.AttackGoalPosition.z);
            bool kicked = Player.CommandShootAt(target, 1.05f);
            yield return WaitCondition(() => Player.LastShotScored, 6f);
            bool scored = waitSuccess;
            RecordScenario("Shoot and score", kicked && scored,
                "kicked=" + kicked + ", goal=" + scored +
                ", crossing speed=" + Player.LastShotCrossingSpeed.ToString("0.0") +
                " m/s, last event=" + Player.LastEvent);
            yield return Pause(0.7f);
        }

        private IEnumerator ScenarioAutonomousPlay()
        {
            ResetActors(new Vector3(-9f, 0f, -7f), Vector3.forward,
                new Vector3(-1f, PlayableFootballerController.BallRadius, -2f),
                new Vector3(1.5f, 0f, 2.0f), false,
                new Vector3(2f, 0f, 6f), new Vector3(-2f, 0f, 24f), new Vector3(6f, 0f, 4f));
            Player.AiEnabled = true;
            float elapsed = 0f;
            while (elapsed < 26f)
            {
                if (Player.DecisionsEvaluated >= 4 &&
                    (Player.PossessionsGained > 0 || Player.PassesExecuted > 0))
                    break;
                elapsed += Time.deltaTime;
                yield return null;
            }
            bool ok = Player.DecisionsEvaluated >= 4 &&
                (Player.PossessionsGained > 0 || Player.PassesExecuted > 0);
            RecordScenario("Autonomous play (decision engine live)", ok,
                "decisions=" + Player.DecisionsEvaluated +
                ", possessions=" + Player.PossessionsGained +
                ", passes=" + Player.PassesExecuted +
                ", last decision=" + Player.CurrentDecisionAction +
                " (" + Player.CurrentDecisionReason + ")");
            Player.AiEnabled = false;
            yield return Pause(0.5f);
        }
    }
}
