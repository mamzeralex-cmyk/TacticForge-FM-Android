using System;
using Unity.Profiling;
using UnityEngine;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Lightweight on-device performance telemetry for the standalone Android match.
    /// It observes performance only: it never changes physics, time scale or quality.
    /// </summary>
    public sealed class TF3DPerformanceMonitor : MonoBehaviour
    {
        public static readonly ProfilerMarker PlayerLateUpdateMarker =
            new ProfilerMarker(ProfilerCategory.Scripts, "TF3D.Player.LateUpdate");
        public static readonly ProfilerMarker PlayerFixedUpdateMarker =
            new ProfilerMarker(ProfilerCategory.Scripts, "TF3D.Player.FixedUpdate");
        public static readonly ProfilerMarker TacticalDecisionMarker =
            new ProfilerMarker(ProfilerCategory.Scripts, "TF3D.TacticalDecision");
        public static readonly ProfilerMarker CrowdUpdateMarker =
            new ProfilerMarker(ProfilerCategory.Scripts, "TF3D.CrowdUpdate");
        public static readonly ProfilerMarker ShadowBudgetMarker =
            new ProfilerMarker(ProfilerCategory.Scripts, "TF3D.ShadowBudget");
        public static readonly ProfilerMarker VisualScaleMarker =
            new ProfilerMarker(ProfilerCategory.Scripts, "TF3D.Player.VisualScale");
        public static readonly ProfilerMarker RenderScalePresentMarker =
            new ProfilerMarker(ProfilerCategory.Scripts, "TF3D.RenderScale.Present");

        private const int SampleCapacity = 300;
        private const float ReportIntervalSeconds = 15f;
        private readonly float[] frameTimes = new float[SampleCapacity];
        private readonly float[] sortedFrameTimes = new float[SampleCapacity];
        private int sampleCount;
        private int writeIndex;
        private float nextReportTime;
        private float nextHudRefreshTime;
        private string hudText = "FPS -- | collecting";
        private GUIStyle hudStyle;
        private GUIContent hudContent;
        private string buildCommitShort = "nogit";
        private GUIContent diagnosticContent;

        private ProfilerRecorder mainThreadRecorder;
        private ProfilerRecorder renderThreadRecorder;
        private ProfilerRecorder gcAllocRecorder;
        private ProfilerRecorder playerLateRecorder;
        private ProfilerRecorder playerFixedRecorder;
        private ProfilerRecorder tacticalRecorder;
        private ProfilerRecorder crowdRecorder;
        private ProfilerRecorder shadowRecorder;
        private ProfilerRecorder visualScaleRecorder;
        private ProfilerRecorder renderScalePresentRecorder;
        private ProfilerRecorder gpuFrameRecorder;
        private ProfilerRecorder drawCallsRecorder;
        private ProfilerRecorder setPassCallsRecorder;

        private void OnEnable()
        {
            mainThreadRecorder = StartRecorder(
                ProfilerCategory.Internal, "CPU Main Thread Frame Time");
            renderThreadRecorder = StartRecorder(
                ProfilerCategory.Internal, "CPU Render Thread Frame Time");
            gcAllocRecorder = StartRecorder(
                ProfilerCategory.Memory, "GC.Alloc",
                ProfilerRecorderOptions.SumAllSamplesInFrame);
            // The same marker runs once for every active footballer. Sum all
            // samples in the frame so this reports the full 22-player cost.
            playerLateRecorder = StartRecorder(
                PlayerLateUpdateMarker, "TF3D.Player.LateUpdate",
                ProfilerRecorderOptions.SumAllSamplesInFrame);
            // Aggregate the 22 Rigidbody/player simulation callbacks.
            playerFixedRecorder = StartRecorder(
                PlayerFixedUpdateMarker, "TF3D.Player.FixedUpdate",
                ProfilerRecorderOptions.SumAllSamplesInFrame);
            tacticalRecorder = StartRecorder(
                TacticalDecisionMarker, "TF3D.TacticalDecision");
            crowdRecorder = StartRecorder(
                CrowdUpdateMarker, "TF3D.CrowdUpdate");
            shadowRecorder = StartRecorder(
                ShadowBudgetMarker, "TF3D.ShadowBudget");
            visualScaleRecorder = StartRecorder(
                VisualScaleMarker, "TF3D.Player.VisualScale");
            renderScalePresentRecorder = StartRecorder(
                RenderScalePresentMarker, "TF3D.RenderScale.Present");
            gpuFrameRecorder = StartRecorder(
                ProfilerCategory.Internal, "GPU Frame Time");
            drawCallsRecorder = StartRecorder(
                ProfilerCategory.Render, "Draw Calls Count");
            setPassCallsRecorder = StartRecorder(
                ProfilerCategory.Render, "SetPass Calls Count");
            nextReportTime = Time.unscaledTime + ReportIntervalSeconds;
            hudContent = new GUIContent(hudText);
            // Commit stamp written by UnityPrototypeBuilder at build time.
            // Absent in editor checkouts that were never built: show "nogit".
            TextAsset buildInfo = Resources.Load<TextAsset>("TF3D/BuildInfo");
            buildCommitShort = buildInfo != null ? buildInfo.text.Trim() : "nogit";
            if (buildCommitShort.Length == 0)
                buildCommitShort = "nogit";
            diagnosticContent = new GUIContent(
                BuildDiagnosticText("--", -1f, -1f, -1f, -1f));
        }

        private static ProfilerRecorder StartRecorder(
            ProfilerCategory category, string marker,
            ProfilerRecorderOptions options = ProfilerRecorderOptions.Default)
        {
            try
            {
                ProfilerRecorder recorder = ProfilerRecorder.StartNew(
                    category, marker, 120, options);
                return recorder.Valid ? recorder : default(ProfilerRecorder);
            }
            catch (Exception exception)
            {
                Debug.LogWarning("[TF3D][PERF] Recorder unavailable: " +
                    marker + "; " + exception.Message);
                return default(ProfilerRecorder);
            }
        }

        private static ProfilerRecorder StartRecorder(
            ProfilerMarker marker, string markerName,
            ProfilerRecorderOptions options = ProfilerRecorderOptions.Default)
        {
            try
            {
                ProfilerRecorder recorder = ProfilerRecorder.StartNew(
                    marker, 120, options);
                return recorder.Valid ? recorder : default(ProfilerRecorder);
            }
            catch (Exception exception)
            {
                Debug.LogWarning("[TF3D][PERF] Recorder unavailable: " +
                    markerName + "; " + exception.Message);
                return default(ProfilerRecorder);
            }
        }

        private static void DisposeRecorder(ref ProfilerRecorder recorder)
        {
            if (recorder.Valid)
                recorder.Dispose();
            recorder = default(ProfilerRecorder);
        }

        private void OnDisable()
        {
            DisposeRecorder(ref mainThreadRecorder);
            DisposeRecorder(ref renderThreadRecorder);
            DisposeRecorder(ref gcAllocRecorder);
            DisposeRecorder(ref playerLateRecorder);
            DisposeRecorder(ref playerFixedRecorder);
            DisposeRecorder(ref tacticalRecorder);
            DisposeRecorder(ref crowdRecorder);
            DisposeRecorder(ref shadowRecorder);
            DisposeRecorder(ref visualScaleRecorder);
            DisposeRecorder(ref renderScalePresentRecorder);
            DisposeRecorder(ref gpuFrameRecorder);
            DisposeRecorder(ref drawCallsRecorder);
            DisposeRecorder(ref setPassCallsRecorder);
        }

        private void Update()
        {
            float frameTime = Time.unscaledDeltaTime * 1000f;
            if (frameTime > 0f && frameTime < 1000f)
            {
                frameTimes[writeIndex] = frameTime;
                writeIndex = (writeIndex + 1) % SampleCapacity;
                sampleCount = Math.Min(sampleCount + 1, SampleCapacity);
            }

            if (Time.unscaledTime >= nextHudRefreshTime)
            {
                nextHudRefreshTime = Time.unscaledTime + 1f;
                RefreshHudText();
            }

            if (Time.unscaledTime >= nextReportTime)
            {
                nextReportTime = Time.unscaledTime + ReportIntervalSeconds;
                ReportWindow();
            }
        }

        private void RefreshHudText()
        {
            if (sampleCount == 0)
                return;
            CopyAndSortSamples();
            float p50 = Percentile(0.50f);
            float p95 = Percentile(0.95f);
            float fps = p50 > 0.001f ? 1000f / p50 : 0f;

            // Keep the on-screen chip compact; the complete CPU/GPU/GC breakdown
            // remains in the periodic [TF3D][PERF][15S] device log.
            hudText = "FPS " + fps.ToString("0") +
                " | p95 " + p95.ToString("0") + "ms\n" +
                "CPU " + FormatHudMetric(mainThreadRecorder) +
                " GPU " + FormatHudMetric(gpuFrameRecorder) +
                " PLAY " + FormatHudMetric(playerLateRecorder);
            if (hudContent != null)
                hudContent.text = hudText;
        }

        private void ReportWindow()
        {
            if (sampleCount == 0)
                return;
            CopyAndSortSamples();
            float p50 = Percentile(0.50f);
            float p95 = Percentile(0.95f);
            float worst = sortedFrameTimes[sampleCount - 1];
            Debug.Log("[TF3D][PERF][15S] samples=" + sampleCount +
                "; frame_p50_ms=" + p50.ToString("F2") +
                "; frame_p95_ms=" + p95.ToString("F2") +
                "; frame_worst_ms=" + worst.ToString("F2") +
                "; cpu_main_ms=" + FormatMetric(RecorderMilliseconds(mainThreadRecorder)) +
                "; cpu_render_ms=" + FormatMetric(RecorderMilliseconds(renderThreadRecorder)) +
                "; gc_alloc_bytes_last_frame=" +
                (gcAllocRecorder.Valid ? gcAllocRecorder.LastValue.ToString() : "n/a") +
                "; gpu_ms=" + FormatMetric(RecorderMilliseconds(gpuFrameRecorder)) +
                "; draw_calls=" + FormatCounter(drawCallsRecorder.Valid ? drawCallsRecorder.LastValue : -1L) +
                "; setpass_calls=" + FormatCounter(setPassCallsRecorder.Valid ? setPassCallsRecorder.LastValue : -1L) +
                "; player_visual_scale_ms=" + FormatMetric(RecorderMilliseconds(visualScaleRecorder)) +
                "; render_scale_present_ms=" + FormatMetric(RecorderMilliseconds(renderScalePresentRecorder)) +
                "; player_late_ms=" + FormatMetric(RecorderMilliseconds(playerLateRecorder)) +
                "; player_fixed_ms=" + FormatMetric(RecorderMilliseconds(playerFixedRecorder)) +
                "; tactics_ms=" + FormatMetric(RecorderMilliseconds(tacticalRecorder)) +
                "; crowd_ms=" + FormatMetric(RecorderMilliseconds(crowdRecorder)) +
                "; shadow_budget_ms=" + FormatMetric(RecorderMilliseconds(shadowRecorder)) +
                "; active_players=22; target_fps=30.");
        }

        private void CopyAndSortSamples()
        {
            Array.Copy(frameTimes, sortedFrameTimes, sampleCount);
            Array.Sort(sortedFrameTimes, 0, sampleCount);
        }

        private float Percentile(float percentile)
        {
            int index = Mathf.Clamp(
                Mathf.CeilToInt(percentile * sampleCount) - 1, 0, sampleCount - 1);
            return sortedFrameTimes[index];
        }

        private static float RecorderMilliseconds(ProfilerRecorder recorder)
        {
            // Unity's frame-time ProfilerRecorder counters report nanoseconds.
            return recorder.Valid ? recorder.LastValue / 1000000f : -1f;
        }

        private static string FormatHudMetric(ProfilerRecorder recorder)
        {
            float milliseconds = RecorderMilliseconds(recorder);
            return milliseconds >= 0f ? milliseconds.ToString("0") : "--";
        }

        private static string FormatMetric(float value)
        {
            return value >= 0f ? value.ToString("0.00") : "n/a";
        }

        private static string FormatCounter(long value)
        {
            return value >= 0L ? value.ToString() : "n/a";
        }

        // Pose diagnostic line shown directly under the FPS chip in every
        // build (editor and player alike, never editor-gated): running commit,
        // current locomotion clip for the ball owner and live elbow/knee
        // interior angles (180 = straight joint). Display only; the values are
        // read from animated bones and never feed back into gameplay or pose.
        public void SetPoseDiagnostic(float moveSpeed01, float elbowLeft,
            float elbowRight, float kneeLeft, float kneeRight)
        {
            if (diagnosticContent == null)
                return;
            diagnosticContent.text = BuildDiagnosticText(
                ClipLabelForSpeed(moveSpeed01),
                elbowLeft, elbowRight, kneeLeft, kneeRight);
        }

        private string BuildDiagnosticText(string clipLabel, float elbowLeft,
            float elbowRight, float kneeLeft, float kneeRight)
        {
            return "build " + buildCommitShort + " | " + clipLabel +
                " | elb " + FormatDiagnosticAngle(elbowLeft) + "/" +
                FormatDiagnosticAngle(elbowRight) +
                " kn " + FormatDiagnosticAngle(kneeLeft) + "/" +
                FormatDiagnosticAngle(kneeRight);
        }

        private static string FormatDiagnosticAngle(float degrees)
        {
            return degrees >= 0f ? Mathf.RoundToInt(degrees).ToString() : "--";
        }

        // Midpoint bands of the importer blend thresholds
        // (Idle 0.00 / Walk 0.22 / Run 0.62 / Sprint 1.00).
        private static string ClipLabelForSpeed(float moveSpeed01)
        {
            if (moveSpeed01 < 0.11f)
                return "Idle_relaxed";
            if (moveSpeed01 < 0.42f)
                return "Walk_forwards";
            if (moveSpeed01 < 0.81f)
                return "Run_jog_forwards";
            return "Run_sprint";
        }

        public void DrawHudOverlay()
        {
            if (hudContent == null || Event.current.type != EventType.Repaint)
                return;
            if (hudStyle == null)
            {
                hudStyle = new GUIStyle(GUI.skin.box);
                hudStyle.alignment = TextAnchor.MiddleCenter;
                hudStyle.fontSize = Mathf.Clamp(Screen.width / 82, 10, 13);
                hudStyle.fontStyle = FontStyle.Bold;
                hudStyle.normal.textColor = Color.white;
                hudStyle.padding = new RectOffset(8, 8, 3, 3);
            }

            // The score and match-speed panels occupy the upper corners. This
            // compact chip sits in the clear centre gap on landscape displays.
            float width = Mathf.Clamp(Screen.width * 0.22f, 190f, 230f);
            GUI.Label(
                new Rect((Screen.width - width) * 0.5f, 8f, width, 44f),
                hudContent, hudStyle);

            // Separate diagnostic line directly under the FPS chip so it can
            // never be clipped by the performance plaque rect above.
            if (diagnosticContent != null)
            {
                float diagnosticWidth = Mathf.Clamp(Screen.width * 0.34f, 250f, 430f);
                GUI.Label(
                    new Rect((Screen.width - diagnosticWidth) * 0.5f, 56f,
                        diagnosticWidth, 22f),
                    diagnosticContent, hudStyle);
            }
        }
    }
}
