#!/usr/bin/env python3
"""Prepare the straight-run CMU mocap segment used by training mode.

Source: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu),
subject 09 trial 01 ("run"), BVH conversion by B. Hahne (cgspeed),
mirrored at github.com/una-dinosauria/cmu-mocap (data/009/09_01.bvh).

CMU usage rights: the data is free for research and commercial projects
worldwide; direct resale of the data itself is not permitted. Requested
citation: "The data used in this project was obtained from
mocap.cs.cmu.edu. The database was created with funding from NSF
EIA-0196217." (see Assets/Art/CmuRun/SOURCE.txt).

Processing (deterministic, no Unity involved):
  * drop frame 0 of the file (synthetic T-pose added by the converter)
    and keep absolute frames 35..120 (86 frames at 120 Hz, 0.7083 s):
    one full stride containing a right-foot touchdown (abs frame 43)
    and a left-foot touchdown (abs frame 86);
  * prune the leaf finger/thumb subtrees (no humanoid use);
  * scale offsets and root positions from converter units to
    centimetres (x5.64444) so Unity's BVH importer (cm) yields metres:
    converter unit = 5.64444 cm (hip height 18.0 units ~= 1.016 m).

Touchdown frames were picked from the FK height/speed series of the
midfoot point: first frame with height < 0.08 m and horizontal speed
dropping below ~0.8 m/s (right: abs 43, h=0.064 m, v=0.57 m/s;
left: abs 86, h=0.056 m, v=0.63 m/s).

Usage: prepare_cmu_run.py <path-to-09_01.bvh> [out-dir]
Default out-dir: scripts/mocap (next to this script). BVH -> FBX
for Unity is a separate step: scripts/mocap/bvh_to_fbx.py.
"""
import json
import math
import re
import sys
from pathlib import Path

SEG_START, SEG_END = 35, 120          # absolute frame indices (0 = T-pose)
RIGHT_TOUCH_ABS, LEFT_TOUCH_ABS = 43, 86
SCALE_TO_CM = 5.64444                 # converter unit -> cm
UNIT_TO_M = 0.0564444                 # converter unit -> m (0.1 x cm factor)
DROP_ROOTS = {"LeftFingerBase", "LThumb", "RightFingerBase", "RThumb"}
FT = 0.0083333                        # 120 Hz


def parse_bvh(text):
    hier, motion = text.split("MOTION", 1)
    toks = re.findall(r"[A-Za-z][A-Za-z0-9]*|[-\d.]+|[{}]", hier)
    joints = []

    def block(idx, parent):
        assert toks[idx] in ("ROOT", "JOINT"), toks[idx]
        idx += 1
        name = toks[idx]; idx += 1
        assert toks[idx] == "{"; idx += 1
        joint = {"name": name, "parent": parent, "offset": [0.0] * 3,
                 "channels": [], "children": []}
        joints.append(joint)
        my = len(joints) - 1
        while toks[idx] != "}":
            t = toks[idx]
            if t == "OFFSET":
                joint["offset"] = [float(toks[idx + 1]), float(toks[idx + 2]),
                                   float(toks[idx + 3])]
                idx += 4
            elif t == "CHANNELS":
                n = int(toks[idx + 1])
                joint["channels"] = toks[idx + 2:idx + 2 + n]
                idx += 2 + n
            elif t == "JOINT":
                child, idx = block(idx, my)
                joint["children"].append(child)
            elif t == "End":
                idx += 4  # End Site { OFFSET ... }
                while toks[idx - 1] != "}":
                    idx += 1
            else:
                raise AssertionError(f"unexpected token {t!r} in {name}")
        return my, idx + 1

    assert toks[0] == 'HIERARCHY'
    root, _ = block(1, -1)
    lines = [l for l in motion.splitlines()
             if l.strip() and not l.strip().startswith(("Frames:", "Frame Time:"))]
    frames = [[float(x) for x in l.split()] for l in lines]
    return joints, root, frames


def rot(axis, deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    if axis == "X":
        return [[1, 0, 0], [0, c, -s], [0, s, c]]
    if axis == "Y":
        return [[c, 0, s], [0, 1, 0], [-s, 0, c]]
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]]


def mul(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(3)) for j in range(3)]
            for i in range(3)]


def apply(M, v):
    return [sum(M[i][k] * v[k] for k in range(3)) for i in range(3)]


def fk(joints, vals):
    # BVH local transform: T(offset) * R(channels in listed order).
    pos = {}
    ci = 0
    # joints list is in DFS order == channel order in the file.
    for j in joints:
        trans = [0.0, 0.0, 0.0]
        local = [[1.0 if i == k else 0.0 for k in range(3)] for i in range(3)]
        for ch in j["channels"]:
            v = vals[ci]; ci += 1
            if ch.endswith("position"):
                trans[{"Xposition": 0, "Yposition": 1, "Zposition": 2}[ch]] = v
            else:
                local = mul(local, rot(ch[0], v))
        if j["parent"] < 0:
            wp = list(trans)
            wr = local
        else:
            pp, pr = pos[joints[j["parent"]]["name"]]
            off = [j["offset"][k] + trans[k] for k in range(3)]
            wp = [pp[k] + x for k, x in enumerate(apply(pr, off))]
            wr = mul(pr, local)
        pos[j["name"]] = (wp, wr)
    return pos


def main():
    src = Path(sys.argv[1])
    outdir = Path(sys.argv[2]) if len(sys.argv) > 2 else \
        Path(__file__).resolve().parent
    outdir.mkdir(parents=True, exist_ok=True)
    joints, root, frames = parse_bvh(src.read_text())
    by_name = {j["name"]: j for j in joints}
    idx_of = {j["name"]: i for i, j in enumerate(joints)}

    dropped = set()
    def drop(i):
        dropped.add(i)
        for c in joints[i]["children"]:
            drop(c)
    for n in DROP_ROOTS:
        if n in by_name:
            drop(idx_of[n])
    kept = [i for i in range(len(joints)) if i not in dropped]
    chan_index = []
    ci = 0
    starts = {}
    for j in joints:
        starts[id(j)] = ci
        ci += len(j["channels"])
    total = ci
    for i in kept:
        s = starts[id(joints[i])]
        chan_index.extend(range(s, s + len(joints[i]["channels"])))

    seg = frames[SEG_START:SEG_END + 1]
    assert len(seg) == 86, len(seg)

    # --- write trimmed BVH (cm units) -------------------------------------
    def joint_text(i, depth):
        j = joints[i]
        kind = "ROOT" if j["parent"] < 0 else "JOINT"
        lines = [f"{kind} {j['name']}", "\t" * depth + "{"]
        off = [v * SCALE_TO_CM for v in j["offset"]]
        lines.append("\t" * depth + "OFFSET " + " ".join(f"{v:.5f}" for v in off))
        lines.append("\t" * depth + f"CHANNELS {len(j['channels'])} " +
                     " ".join(j["channels"]))
        for c in j["children"]:
            if c in dropped:
                continue
            lines.extend(joint_text(c, depth + 1))
        lines.append("\t" * depth + "}")
        return lines

    out = ["HIERARCHY"]
    out.extend(joint_text(root, 1))
    out.append("MOTION")
    out.append(f"\tFrames: {len(seg)}")
    out.append(f"\tFrame Time: {FT}")
    for f in seg:
        vals = []
        for i in kept:
            s = starts[id(joints[i])]
            for k, ch in enumerate(joints[i]["channels"]):
                v = f[s + k]
                if ch.endswith("position"):
                    v *= SCALE_TO_CM
                vals.append(v)
        out.append(" ".join(f"{v:.4f}" for v in vals))
    (outdir / "CmuRunStraight.bvh").write_text("\n".join(out) + "\n")

    # --- analysis on the segment (metres) ---------------------------------
    def midpoint(p, a, b):
        pa, pb = p[a][0], p[b][0]
        return [(pa[k] + pb[k]) / 2 * UNIT_TO_M for k in range(3)]

    track = []
    for f in seg:
        p = fk(joints, f)
        track.append({
            "hips": [v * UNIT_TO_M for v in p["Hips"][0]],
            "spine1": [v * UNIT_TO_M for v in p["Spine1"][0]],
            "Lfoot": midpoint(p, "LeftFoot", "LeftToeBase"),
            "Rfoot": midpoint(p, "RightFoot", "RightToeBase"),
        })
    ground = min(min(t["Lfoot"][1], t["Rfoot"][1]) for t in track)
    for t in track:
        for k in t:
            t[k][1] -= ground
    r0, r1 = track[0]["hips"], track[-1]["hips"]
    travel = [round(r1[k] - r0[k], 3) for k in range(3)]
    duration = (len(seg) - 1) * FT
    speed = math.hypot(travel[0], travel[2]) / duration
    lat = max(t["hips"][0] for t in track) - min(t["hips"][0] for t in track)
    leans = []
    for t in track:
        v = [t["spine1"][k] - t["hips"][k] for k in range(3)]
        n = math.sqrt(sum(x * x for x in v)) or 1.0
        leans.append(math.degrees(math.acos(max(-1.0, min(1.0, v[1] / n)))))
    slips = []
    for side in ("Lfoot", "Rfoot"):
        pts = [t[side] for t in track]
        for i in range(1, len(pts)):
            vx = (pts[i][0] - pts[i - 1][0]) / FT
            vz = (pts[i][2] - pts[i - 1][2]) / FT
            spd = math.hypot(vx, vz)
            if pts[i][1] < 0.05 and spd < 1.0:
                slips.append(spd)
    contacts = [
        {"foot": "Right", "segment_frame": RIGHT_TOUCH_ABS - SEG_START,
         "time_s": round((RIGHT_TOUCH_ABS - SEG_START) * FT, 4)},
        {"foot": "Left", "segment_frame": LEFT_TOUCH_ABS - SEG_START,
         "time_s": round((LEFT_TOUCH_ABS - SEG_START) * FT, 4)},
    ]
    # sanity: touchdown frames are low and slow in the segment series
    for c in contacts:
        t = track[c["segment_frame"]]
        h = t["Rfoot" if c["foot"] == "Right" else "Lfoot"][1]
        assert h < 0.09, (c, h)

    analysis = {
        "source": "CMU Graphics Lab Motion Capture Database, subject 09 "
                  "trial 01 (run), BVH conversion by B. Hahne (cgspeed)",
        "source_file": "data/009/09_01.bvh (una-dinosauria/cmu-mocap mirror)",
        "segment_frames_original": [SEG_START, SEG_END],
        "segment_frame_count": len(seg),
        "frame_time_s": FT,
        "duration_s": round(duration, 4),
        "root_travel_m": travel,
        "native_speed_mps": round(speed, 3),
        "lateral_range_m": round(lat, 3),
        "torso_lean_mean_deg": round(sum(leans) / len(leans), 2),
        "torso_lean_max_deg": round(max(leans), 2),
        "stance_slide_mean_mps": round(sum(slips) / len(slips), 3) if slips else None,
        "stance_slide_max_mps": round(max(slips), 3) if slips else None,
        "contacts": contacts,
        "units": "centimetres (converter units x5.64444)",
        "license": "CMU: free for research and commercial projects "
                   "worldwide; no direct resale of the data. Citation: "
                   "The data used in this project was obtained from "
                   "mocap.cs.cmu.edu. The database was created with "
                   "funding from NSF EIA-0196217.",
    }
    (outdir / "analysis.json").write_text(json.dumps(analysis, indent=2) + "\n")
    print(json.dumps(analysis, indent=2))


if __name__ == "__main__":
    main()
