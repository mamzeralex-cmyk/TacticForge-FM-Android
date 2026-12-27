#!/usr/bin/env python3
"""Regression checks for the on-device Unity 3D performance telemetry."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
MONITOR = ROOT / "Unity3D/Assets/Scripts/Runtime/TF3DPerformanceMonitor.cs"
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"

def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)

require(MONITOR.is_file(), "runtime performance monitor exists")
source = MONITOR.read_text(encoding="utf-8")
controller = CONTROLLER.read_text(encoding="utf-8")

# Match C# constructor calls; the previous pattern accidentally required
# literal backslashes before the parentheses and therefore matched nothing.
marker_initializers = re.findall(r"new ProfilerMarker\((.*?)\);", source, re.DOTALL)
require(len(marker_initializers) == 7,
        "all seven match subsystem markers are declared")
require(all("ProfilerRecorderOptions" not in initializer
            for initializer in marker_initializers),
        "ProfilerMarker constructors use the supported Unity 6000.7 overload")
for token, message in [
    ("ProfilerRecorder", "uses Unity ProfilerRecorder counters"),
    ("CPU Main Thread Frame Time", "records CPU main-thread frame time"),
    ("CPU Render Thread Frame Time", "records CPU render-thread frame time"),
    ("GC.Alloc", "records managed allocations"),
    ("p50", "reports median frame time"),
    ("p95", "reports 95th-percentile frame time"),
    ("worst", "reports worst frame time"),
    ("ProfilerMarker", "exposes named match subsystem markers"),
    ("GPU Frame Time", "records GPU frame time when available"),
    ("Draw Calls Count", "records rendered draw-call count"),
    ("SetPass Calls Count", "records rendered SetPass count"),
    ("TF3D.Player.VisualScale", "profiles far-player visual-scale updates"),
    ("TF3D.RenderScale.Present", "profiles reduced-resolution image presentation"),
    ("FormatCounter", "reports optional integer counters as values or n/a"),
    ("Dispose()", "disposes profiler recorders"),
]:
    require(token in source, message)
require("TF3DPerformanceMonitor" in controller and
        "AddComponent<TF3DPerformanceMonitor>" in controller,
        "monitor is attached to each generated match scene")

for recorder_name in ("playerLateRecorder", "playerFixedRecorder"):
    start = source.index(recorder_name + " = StartRecorder(")
    end = source.index(");", start)
    require("ProfilerRecorderOptions.SumAllSamplesInFrame" in source[start:end],
            recorder_name + " aggregates all 22 player samples in each frame")

for marker_name in (
    "PlayerLateUpdateMarker",
    "PlayerFixedUpdateMarker",
    "TacticalDecisionMarker",
    "CrowdUpdateMarker",
    "ShadowBudgetMarker",
    "VisualScaleMarker",
    "RenderScalePresentMarker",
):
    require(re.search(rf"StartRecorder\\(\\s*{marker_name}\\s*,", source) is not None,
            marker_name + " recorder binds directly to its ProfilerMarker instance")
require(re.search(r"private static ProfilerRecorder StartRecorder\\(\\s*ProfilerMarker marker,", source) is not None and
        re.search(r"ProfilerRecorder\\.StartNew\\(\\s*marker,\\s*120,\\s*options\\)", source) is not None,
        "custom marker recorders use Unity's ProfilerMarker-specific StartNew overload")

require("Time.fixedDeltaTime" not in source and
        "Time.timeScale" not in source and
        "SetActive(false)" not in source,
        "diagnostics do not change simulation speed or disable gameplay objects")
