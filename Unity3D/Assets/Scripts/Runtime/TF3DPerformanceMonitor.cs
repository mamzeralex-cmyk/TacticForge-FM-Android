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
        private string hudText = "TF3D PERF: collecting...";
        private GUIStyle hudStyle;
        private GUIContent hudContent;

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
            playerLateRecorder = StartRecorder(
                ProfilerCategory.Scripts, "TF3D.Player.LateUpdate");
            playerFixedRecorder = StartRecorder(
                ProfilerCategory.Scripts, "TF3D.Player.FixedUpdate");
            tacticalRecorder = StartRecorder(
                ProfilerCategory.Scripts, "TF3D.TacticalDecision");
            crowdRecorder = StartRecorder(
                ProfilerCategory.Scripts, "TF3D.CrowdUpdate");
            shadowRecorder = StartRecorder(
                ProfilerCategory.Scripts, "TF3D.ShadowBudget");
            visualScaleRecorder = StartRecorder(
                ProfilerCategory.Scripts, "TF3D.Player.VisualScale");
            renderScalePresentRecorder = StartRecorder(
                ProfilerCategory.Scripts, "TF3D.RenderScale.Present");
            gpuFrameRecorder = StartRecorder(
                ProfilerCategory.Internal, "GPU Frame Time");
            drawCallsRecorder = StartRecorder(
                ProfilerCategory.Render, "Draw Calls Count");
            setPassCallsRecorder = StartRecorder(
                ProfilerCategory.Render, "SetPass Calls Count");
            nextReportTime = Time.unscaledTime + ReportIntervalSeconds;
            hudContent = new GUIContent(hudText);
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
            float worst = sortedFrameTimes[sampleCount - 1];
            float fps = p50 > 0.001f ? 1000f / p50 : 0f;
            float mainMs = RecorderMilliseconds(mainThreadRecorder);
            float renderMs = RecorderMilliseconds(renderThreadRecorder);
            long gcBytes = gcAllocRecorder.Valid ? gcAllocRecorder.LastValue : -1L;
            float gpuMs = RecorderMilliseconds(gpuFrameRecorder);
            long drawCalls = drawCallsRecorder.Valid ? drawCallsRecorder.LastValue : -1L;
            long setPassCalls = setPassCallsRecorder.Valid ? setPassCallsRecorder.LastValue : -1L;

            hudText = "TF3D PERF | FPS~" + fps.ToString("0") +
                " | frame p50/p95/max " + p50.ToString("0.0") + "/" +
                p95.ToString("0.0") + "/" + worst.ToString("0.0") + "ms" +
                " | CPU main/render " + FormatMetric(mainMs) + "/" +
                FormatMetric(renderMs) + "ms | GPU " + FormatMetric(gpuMs) +
                "ms | draws/pass " + FormatCounter(drawCalls) + "/" +
                FormatCounter(setPassCalls) + " | GC " +
                (gcBytes >= 0 ? gcBytes.ToString() + "B" : "n/a");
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
            // Unity's CPU frame-time counters report nanoseconds.
            return recorder.Valid ? recorder.LastValue / 1000000f : -1f;
        }

        private static string FormatMetric(float value)
        {
            return value >= 0f ? value.ToString("0.00") : "n/a";
        }

        private static string FormatCounter(long value)
        {
            return value >= 0L ? value.ToString() : "n/a";
        }

        private void OnGUI()
        {
            if (hudContent == null)
                return;
            if (hudStyle == null)
            {
                hudStyle = new GUIStyle(GUI.skin.box);
                hudStyle.alignment = TextAnchor.MiddleLeft;
                hudStyle.fontSize = Mathf.Clamp(Screen.width / 105, 10, 14);
                hudStyle.normal.textColor = Color.white;
                hudStyle.padding = new RectOffset(8, 8, 3, 3);
            }
            GUI.Label(
                new Rect(8f, Screen.height - 34f, Screen.width - 16f, 26f),
                hudContent, hudStyle);
        }
    }
}
