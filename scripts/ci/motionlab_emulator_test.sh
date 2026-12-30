#!/usr/bin/env bash
# Motion Lab touch test on Android emulator (run in CI via
# reactivecircus/android-emulator-runner). Installs the CI-built APK, launches
# the game, taps the MOTION LAB HUD button (coordinates derived from the
# OnGUI layout formulas in PrototypeMatchController.cs), then taps lab
# controls. Activation and control actions are verified through the app's own
# [TF3D][MOTIONLAB] logcat markers; screenshots are saved to shots/.
set -u
PKG="com.tacticforge.fm3dprototype"
mkdir -p shots

notice() { echo "::notice title=MotionLab::$1"; }
fail() { echo "::error title=MotionLab::$1"; }

adb wait-for-device
adb shell svc power stayon true >/dev/null 2>&1 || true
adb shell input keyevent 224 >/dev/null 2>&1 || true

APK=$(find . -name '*.apk' -not -path './shots/*' | head -n 1)
if [ -z "$APK" ]; then
  fail "no APK found to install"
  exit 1
fi
notice "installing $APK"
adb install -r "$APK" || { fail "adb install failed"; exit 1; }
adb logcat -c >/dev/null 2>&1 || true

ACT=$(adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN \
  -c android.intent.category.LAUNCHER "$PKG" 2>/dev/null | tail -n 1 | tr -d '\r')
notice "launcher activity: $ACT"
if [ -n "$ACT" ]; then
  adb shell am start -W -n "$ACT" >/dev/null 2>&1 || true
fi
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || true

notice "waiting for match to initialise"
sleep 35
adb exec-out screencap -p > shots/pre_dialogs.png

# Dismiss Android immersive-mode system dialog ("Viewing full screen" / Got it)
# and the start dialog behind it (CONTINUE), detected from the screenshot.
python3 -m pip install --quiet pillow >/dev/null 2>&1 || true
GOTIT=$(python3 - <<'PY' 2>/dev/null || echo ""
from PIL import Image
im = Image.open('shots/pre_dialogs.png').convert('RGB')
w, h = im.size
px = im.load()
sx = sy = n = 0
for y in range(int(h * 0.15), int(h * 0.75), 4):
    for x in range(int(w * 0.4), w, 4):
        r, g, b = px[x, y]
        if b > 110 and b > r + 25 and g > r + 3:
            sx += x; sy += y; n += 1
if n > 30:
    print(f"{sx // n} {sy // n}")
PY
)
if [ -n "$GOTIT" ]; then
  notice "tapping Got it at $GOTIT"
  adb shell input tap $GOTIT
  sleep 3
fi
# The dimmed Unity Warning dialog behind it (ABORT/CONTINUE): detect its
# white bounding box from the screenshot and tap CONTINUE (lower-right).
adb exec-out screencap -p > shots/pre2.png
CONT=$(python3 - <<'PY' 2>/dev/null || echo ""
from PIL import Image
im = Image.open('shots/pre2.png').convert('RGB')
w, h = im.size
px = im.load()
x0, y0, x1, y1, n = w, h, 0, 0, 0
for y in range(0, h, 6):
    for x in range(0, w, 6):
        r, g, b = px[x, y]
        if r > 235 and g > 235 and b > 235:
            n += 1
            x0 = min(x0, x); y0 = min(y0, y)
            x1 = max(x1, x); y1 = max(y1, y)
if n * 36 > w * h * 0.02 and x1 > x0 and y1 > y0:
    print(f"{int(x0 + 0.87 * (x1 - x0))} {int(y0 + 0.85 * (y1 - y0))}")
PY
)
if [ -n "$CONT" ]; then
  notice "tapping Warning CONTINUE at $CONT"
  adb shell input tap $CONT
else
  notice "no Warning dialog detected in pre2.png"
fi
sleep 10
adb exec-out screencap -p > shots/post_warning.png
SECOND=$(python3 - <<'PY' 2>/dev/null || echo ""
from PIL import Image
im = Image.open('shots/post_warning.png').convert('RGB')
w, h = im.size
px = im.load()
x0, y0, x1, y1, n = w, h, 0, 0, 0
for y in range(0, h, 6):
    for x in range(0, w, 6):
        r, g, b = px[x, y]
        if r > 235 and g > 235 and b > 235:
            n += 1
            x0 = min(x0, x); y0 = min(y0, y)
            x1 = max(x1, x); y1 = max(y1, y)
if n * 36 > w * h * 0.02 and x1 > x0 and y1 > y0:
    print("dialog")
PY
)
if [ -n "$SECOND" ]; then
  fail "second system dialog after Warning CONTINUE (likely Unity graphics init failure on emulator) - see committed screenshots"
  cp shots/post_warning.png shots/lab_open.png
  exit 1
fi
sleep 15

# Wait until the frame is not mostly black (Unity still loading otherwise).
for attempt in 1 2 3 4; do
  adb exec-out screencap -p > shots/match.png
  NONBLACK=$(python3 - <<'PY' 2>/dev/null || echo 0
from PIL import Image
im = Image.open('shots/match.png').convert('RGB')
w, h = im.size
px = im.load()
lit = tot = 0
for y in range(0, h, 16):
    for x in range(0, w, 16):
        r, g, b = px[x, y]
        tot += 1
        if r + g + b > 60:
            lit += 1
print(lit * 100 // max(tot, 1))
PY
)
  notice "match frame non-black ratio: ${NONBLACK}% (attempt $attempt)"
  if [ "${NONBLACK:-0}" -gt 25 ]; then
    break
  fi
  sleep 15
done

# Derive tap coordinates from the actual screenshot dimensions (orientation-proof).
python3 -m pip install --quiet pillow >/dev/null 2>&1 || true
SIZE=$(python3 -c "
from PIL import Image
im = Image.open('shots/match.png')
print(f'{im.width}x{im.height}')
" 2>/dev/null || adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -n 1)
W=${SIZE%x*}; H=${SIZE#*x}
notice "screen ${W}x${H} (from screenshot)"

# Coordinates derived from the OnGUI layout in TF3DMotionLab.cs /
# PrototypeMatchController.cs (fractions of Screen.width/height).
eval "$(python3 - "$W" "$H" <<'PY'
import sys
W=float(sys.argv[1]); H=float(sys.argv[2])
panelW=min(0.44*W,560.0); rowH=max(36.0,0.052*H)
px=12.0; py=0.16*H
def btn(cx_frac_panel, row):
    return int(px+cx_frac_panel), int(py+row*rowH+0.425*rowH)
spw=(panelW-20)/4.0
s35x,s35y=btn(10+2.5*spw,0.95)
sidex,sidey=btn(10+1.5*((panelW-20)/2.0),1.95)
tw=(panelW-20)/5.0
paux,pauy=btn(10+3.5*tw,2.95)
stpx,stpy=btn(10+4.5*tw,2.95)
backx,backy=int(px+panelW/2.0), int(py+7.1*rowH+0.425*rowH)
print(f"SPEED35_X={s35x} SPEED35_Y={s35y}")
print(f"SIDE_X={sidex} SIDE_Y={sidey}")
print(f"PAUSE_X={paux} PAUSE_Y={pauy}")
print(f"STEP_X={stpx} STEP_Y={stpy}")
print(f"BACK_X={backx} BACK_Y={backy}")
PY
)"
LAB_X=$(( W * 795 / 1000 ))
notice "lab button x=$LAB_X speed35=$SPEED35_X,$SPEED35_Y side=$SIDE_X,$SIDE_Y pause=$PAUSE_X,$PAUSE_Y step=$STEP_X,$STEP_Y back=$BACK_X,$BACK_Y"

lab_open=0
for frac in 165 180 195 210 225 240 260 280; do
  y=$(( H * frac / 1000 ))
  notice "tap MOTION LAB candidate y=$y"
  adb shell input tap "$LAB_X" "$y"
  sleep 3
  if adb logcat -d 2>/dev/null | grep -q "MOTIONLAB] activated"; then
    lab_open=1
    notice "lab activated (logcat marker found)"
    break
  fi
done
adb exec-out screencap -p > shots/lab_open.png

if [ "$lab_open" != "1" ]; then
  fail "Motion Lab did not activate after tapping the HUD button candidates"
  adb logcat -d 2>/dev/null | grep -i "MOTIONLAB" | tail -n 20 || true
  exit 1
fi

sleep 4
notice "tap speed 3.5 m/s"
adb shell input tap "$SPEED35_X" "$SPEED35_Y"
sleep 5
adb exec-out screencap -p > shots/lab_speed35.png

notice "tap Side camera"
adb shell input tap "$SIDE_X" "$SIDE_Y"
sleep 5
adb exec-out screencap -p > shots/lab_side.png

notice "tap Pause then Step twice"
adb shell input tap "$PAUSE_X" "$PAUSE_Y"
sleep 2
adb shell input tap "$STEP_X" "$STEP_Y"
sleep 1
adb shell input tap "$STEP_X" "$STEP_Y"
sleep 1
adb exec-out screencap -p > shots/lab_step.png

notice "tap BACK TO MATCH"
adb shell input tap "$BACK_X" "$BACK_Y"
sleep 3
adb exec-out screencap -p > shots/lab_back.png

echo "=== Motion Lab logcat markers ==="
MARKERS=$(adb logcat -d 2>/dev/null | grep "MOTIONLAB" || true)
echo "$MARKERS"
echo "$MARKERS" | while IFS= read -r line; do
  [ -n "$line" ] && echo "::notice title=MotionLabLog::$line"
done

ok=1
for need in "activated player" "speed=3.5" "camera=side" "paused=true" "step" "deactivated"; do
  if ! echo "$MARKERS" | grep -q "$need"; then
    fail "missing logcat marker: $need"
    ok=0
  fi
done
if [ "$ok" != "1" ]; then
  exit 1
fi
notice "Motion Lab touch test passed: lab opened, speed/camera/pause/step/back verified via logcat markers"
