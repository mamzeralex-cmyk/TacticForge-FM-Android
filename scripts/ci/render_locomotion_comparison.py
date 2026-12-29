#!/usr/bin/env python3
"""Render the locomotion comparison video and summary table.

Reads diagnostics/locomotion-comparison/tracks.json produced by the Unity
editor measurement (LocomotionMeasurement) and renders a phase-matched
side-view skeleton comparison: KinemIQ vs KayKit, each on its native
skeleton, the old footballer and Sports_Male_02. Also writes summary.md
with the measured metrics. Uses Pillow for frames and ffmpeg (if present)
for the mp4; without ffmpeg it falls back to an animated GIF.
"""
from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError as exc:  # pragma: no cover - environment dependent
    raise SystemExit("Pillow is required: python3 -m pip install pillow") from exc


SEGMENTS = [
    {
        "title": "Jog phase: KinemIQ Run_jog_forwards vs KayKit Running_A",
        "rows": [("KinemIQ", "Run_jog_forwards", "Jog"), ("KayKit", "Running_A", "Run A")],
    },
    {
        "title": "Sprint phase: KinemIQ Run_sprint vs KayKit Running_B",
        "rows": [("KinemIQ", "Run_sprint", "Sprint"), ("KayKit", "Running_B", "Run B")],
    },
]
PANELS = ["Native", "OldPlayer", "SportsMale02"]
PANEL_LABELS = {"Native": "Native", "OldPlayer": "Old", "SportsMale02": "Sports"}

BONES = [
    "hips", "chest", "head",
    "shoulderL", "elbowL", "wristL",
    "shoulderR", "elbowR", "wristR",
    "hipL", "kneeL", "ankleL", "toeL",
    "hipR", "kneeR", "ankleR", "toeR",
]
EDGES = [
    ("hips", "chest", (235, 238, 245), 4),
    ("chest", "head", (235, 238, 245), 4),
    ("shoulderL", "elbowL", (255, 170, 60), 3),
    ("elbowL", "wristL", (255, 170, 60), 3),
    ("shoulderR", "elbowR", (80, 180, 255), 3),
    ("elbowR", "wristR", (80, 180, 255), 3),
    ("hipL", "kneeL", (120, 230, 140), 3),
    ("kneeL", "ankleL", (120, 230, 140), 3),
    ("ankleL", "toeL", (120, 230, 140), 3),
    ("hipR", "kneeR", (255, 110, 180), 3),
    ("kneeR", "ankleR", (255, 110, 180), 3),
    ("ankleR", "toeR", (255, 110, 180), 3),
]

WIDTH, HEIGHT = 1280, 760
TITLE_H = 42
MARGIN = 8
GAP = 8


def setup_name(source: str, panel: str) -> str:
    if panel == "Native":
        return "NativeKayKit" if source == "KayKit" else "NativeKinemIQ"
    return panel


def fmt(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}"


def write_summary(tracks: list[dict], summary_path: Path) -> None:
    lines = [
        "# Locomotion comparison measurements",
        "",
        "Source data: `tracks.json` from the Unity editor measurement "
        "(AnimationMode sampling, 73 frames per clip cycle). KinemIQ clips are "
        "the CC0 pack downloaded by `scripts/ci/download_footballer_locomotion.sh`; "
        "KayKit clips are the CC0 Rig_Medium Movement Basic set "
        "(https://kaylousberg.itch.io/kaykit-character-animations, file in "
        "`Unity3D/Assets/Art/KayKitMovement/`). Sports_Male_02 is the MIT "
        "Rocketbox model already in this repository. Angles in degrees; "
        "elbow/knee flexion is measured from straight (0 = straight). "
        "Stance slide ratio = stance ankle backward speed relative to the hips "
        "divided by the reference gait speed (1.0 = planted without skating).",
        "",
        "| Source | Clip | Setup | Arm abd. mean/max | Elbow flex. mean/max | "
        "Knee flex. mean/max | Knee ampl. | Hip abd. mean/max | Torso lean mean/max | "
        "Contact h (cm) | Touchdown off. (%leg) | Step (m) | Step (%leg) | "
        "Slide ratio | Slide world (m/s) | Root travel (m) |",
        "|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for track in tracks:
        m = track["metrics"]
        lines.append(
            f"| {track['source']} | {track['clip']} | {track['setup']} | "
            f"{fmt(m['armAbductionMean'])}/{fmt(m['armAbductionMax'])} | "
            f"{fmt(m['elbowFlexionMean'])}/{fmt(m['elbowFlexionMax'])} | "
            f"{fmt(m['kneeFlexionMean'])}/{fmt(m['kneeFlexionMax'])} | "
            f"{fmt(m['kneeAmplitude'])} | "
            f"{fmt(m['hipAbductionMean'])}/{fmt(m['hipAbductionMax'])} | "
            f"{fmt(m['torsoLeanMean'])}/{fmt(m['torsoLeanMax'])} | "
            f"{fmt(m['contactHeightMeanCm'])} | "
            f"{fmt(m['touchdownOffsetPctLeg'])} | "
            f"{fmt(m['stepLengthMeanM'], 2)} | {fmt(m['stepLengthPctLeg'])} | "
            f"{fmt(m['stanceSlideRatio'], 2)} | "
            f"{fmt(m['stanceSlideWorldSpeed'], 2)} | "
            f"{fmt(m['rootTravelM'], 2)} |"
        )
    lines.append("")
    lines.append("Video: `comparison.mp4` (phase-matched cycle, side view; "
                 "red/yellow foot = ground contact, dots = recent foot trail).")
    lines.append("")
    summary_path.parent.mkdir(parents=True, exist_ok=True)
    summary_path.write_text("\n".join(lines), encoding="utf-8")


def forward_xz(frame: dict) -> tuple[float, float]:
    f = frame.get("forward") or {"x": 0.0, "z": 1.0}
    fx, fz = float(f["x"]), float(f["z"])
    length = math.hypot(fx, fz)
    if length < 1e-6:
        return (0.0, 1.0)
    return (fx / length, fz / length)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tracks", required=True, help="tracks.json from Unity measurement")
    parser.add_argument("--out", default="diagnostics/locomotion-comparison/comparison.mp4")
    parser.add_argument("--summary", default="diagnostics/locomotion-comparison/summary.md")
    parser.add_argument("--fps", type=int, default=24)
    parser.add_argument("--max-frames-per-segment", type=int, default=72)
    parser.add_argument("--no-video", action="store_true", help="only write the summary")
    args = parser.parse_args()

    data = json.loads(Path(args.tracks).read_text(encoding="utf-8"))
    tracks: list[dict] = data["tracks"]
    index = {(t["source"], t["clip"], t["setup"]): t for t in tracks}

    missing = []
    for segment in SEGMENTS:
        for source, clip, _label in segment["rows"]:
            for panel in PANELS:
                if (source, clip, setup_name(source, panel)) not in index:
                    missing.append(f"{source}/{clip}/{setup_name(source, panel)}")
    if missing:
        raise SystemExit("Missing tracks: " + ", ".join(missing))

    summary_path = Path(args.summary)
    write_summary(tracks, summary_path)
    print(f"summary written: {summary_path}")
    if args.no_video:
        return 0

    panel_w = (WIDTH - 2 * MARGIN - 2 * GAP) // 3
    panel_h = (HEIGHT - TITLE_H - 2 * MARGIN - GAP) // 2

    # One common scale for every panel so body sizes stay comparable.
    max_height = 0.0
    max_abs_x = 0.0
    for track in tracks:
        for frame in track["frames"]:
            hips = frame["hips"]
            fx, fz = forward_xz(frame)
            for bone in BONES:
                point = frame[bone]
                max_height = max(max_height, float(point["y"]))
                rel_x = (float(point["x"]) - float(hips["x"])) * fx + (
                    float(point["z"]) - float(hips["z"])
                ) * fz
                max_abs_x = max(max_abs_x, abs(rel_x))
    scale = min(panel_w / (2 * max_abs_x + 0.5), panel_h / (max_height + 0.45))
    if scale <= 0:
        scale = 120.0

    try:
        font = ImageFont.load_default()
    except Exception:  # pragma: no cover - default font always exists in Pillow
        font = None

    def project(track: dict, frame: dict, bone: str, box: tuple[int, int, int, int]) -> tuple[float, float]:
        x0, y0, w, h = box
        hips = frame["hips"]
        point = frame[bone]
        fx, fz = forward_xz(frame)
        rel_x = (float(point["x"]) - float(hips["x"])) * fx + (
            float(point["z"]) - float(hips["z"])
        ) * fz
        ground_y = y0 + h - 24
        return (x0 + w / 2 + rel_x * scale, ground_y - float(point["y"]) * scale)

    def draw_track(draw: ImageDraw.ImageDraw, track: dict, frame_idx: int,
                   box: tuple[int, int, int, int]) -> None:
        frames = track["frames"]
        frame = frames[min(frame_idx, len(frames) - 1)]
        # recent ankle trail (relative to the hips, so it reads as a foot path)
        for back in range(10, 0, -1):
            trail_idx = frame_idx - back
            if trail_idx < 0:
                continue
            trail = frames[min(trail_idx, len(frames) - 1)]
            for bone in ("ankleL", "ankleR"):
                px, py = project(track, trail, bone, box)
                r = 2
                draw.ellipse([px - r, py - r, px + r, py + r], fill=(105, 112, 130))
        for bone_a, bone_b, color, width in EDGES:
            pa = project(track, frame, bone_a, box)
            pb = project(track, frame, bone_b, box)
            draw.line([pa, pb], fill=color, width=width)
        for bone in BONES:
            px, py = project(track, frame, bone, box)
            contact = (bone in ("ankleL", "toeL") and frame.get("contactL")) or (
                bone in ("ankleR", "toeR") and frame.get("contactR")
            )
            if contact:
                r = 5
                draw.ellipse([px - r, py - r, px + r, py + r], fill=(255, 60, 50),
                             outline=(255, 220, 80), width=1)
            else:
                r = 3
                draw.ellipse([px - r, py - r, px + r, py + r], fill=(240, 244, 255))

    frame_paths: list[Path] = []
    in_memory_frames: list[Image.Image] = []
    frames_per_segment = max(1, args.max_frames_per_segment)
    with tempfile.TemporaryDirectory(prefix="locomotion-frames-") as tmp:
        tmp_dir = Path(tmp)
        frame_number = 0
        for segment in SEGMENTS:
            for idx in range(frames_per_segment):
                image = Image.new("RGB", (WIDTH, HEIGHT), (16, 18, 24))
                draw = ImageDraw.Draw(image)
                draw.text((10, 12), segment["title"] + "   (red/yellow foot = contact)",
                          fill=(235, 238, 245), font=font)
                for row_i, (source, clip, clip_label) in enumerate(segment["rows"]):
                    for col_i, panel in enumerate(PANELS):
                        track = index[(source, clip, setup_name(source, panel))]
                        x0 = MARGIN + col_i * (panel_w + GAP)
                        y0 = TITLE_H + MARGIN + row_i * (panel_h + GAP)
                        box = (x0, y0, panel_w, panel_h)
                        draw.rectangle([x0, y0, x0 + panel_w - 1, y0 + panel_h - 1],
                                       fill=(24, 27, 35), outline=(70, 76, 92), width=1)
                        ground_y = y0 + panel_h - 24
                        draw.line([(x0 + 4, ground_y), (x0 + panel_w - 5, ground_y)],
                                  fill=(120, 130, 150), width=2)
                        draw_track(draw, track, idx, box)
                        label = f"{source} {clip_label} | {PANEL_LABELS[panel]}"
                        draw.text((x0 + 8, y0 + 6), label, fill=(235, 238, 245), font=font)
                frame_path = tmp_dir / f"frame_{frame_number:04d}.png"
                image.save(frame_path)
                frame_paths.append(frame_path)
                frame_number += 1

        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        ffmpeg = shutil.which("ffmpeg")
        if ffmpeg:
            pattern = str(tmp_dir / "frame_%04d.png")
            cmd = [
                ffmpeg, "-y", "-framerate", str(args.fps), "-i", pattern,
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", str(out_path),
            ]
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            print(f"video written: {out_path} ({len(frame_paths)} frames)")
        else:
            gif_path = out_path.with_suffix(".gif")
            frames = [Image.open(p) for p in frame_paths]
            if frames:
                frames[0].save(gif_path, save_all=True, append_images=frames[1:],
                               duration=int(1000 / max(1, args.fps)), loop=0)
            print(f"WARNING: ffmpeg not found; wrote GIF instead: {gif_path}")
            for frame in in_memory_frames:
                frame.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
