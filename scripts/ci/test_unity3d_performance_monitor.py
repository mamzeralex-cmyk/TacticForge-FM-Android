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
require(len(marker_initializers) == 5,
        "all five match subsystem markers are declared")
require(all("ProfilerRecorderOptions" not in initializer
            for initializer in marker_initializers),
        "ProfilerMarker constructors use the supported Unity 6000.7 overload")
for token, message in [
    ("ProfilerRecorder", "uses Unity ProfilerRecorder counters"),
    ("CPU Main Thread Frame Time", "records CPU main-thread frame time"),
    ("CPU Render Thread Frame Time", "records CPU render-thread frame time"),
    ("GPU Frame Time", "attempts optional GPU frame-time counter"),
    ("gpu_frame_ms=", "reports GPU frame time or n/a when unsupported"),
    ("GC.Alloc", "records managed allocations"),
    ("p50", "reports median frame time"),
    ("p95", "reports 95th-percentile frame time"),
    ("worst", "reports worst frame time"),
    ("ProfilerMarker", "exposes named match subsystem markers"),
    ("Dispose()", "disposes profiler recorders"),
]:
    require(token in source, message)
require("TF3DPerformanceMonitor" in controller and
        "AddComponent<TF3DPerformanceMonitor>" in controller,
        "monitor is attached to each generated match scene")
require("Time.fixedDeltaTime" not in source and
        "Time.timeScale" not in source and
        "SetActive(false)" not in source,
        "diagnostics do not change simulation speed or disable gameplay objects")
