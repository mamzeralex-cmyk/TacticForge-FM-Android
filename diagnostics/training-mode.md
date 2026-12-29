# Training mode (APK entry scene)

Scene `Assets/Scenes/Training.unity` (built by
`Unity3D/Assets/Editor/TrainingSceneBuilder.cs` during `BuildAndroid`;
match scene stays second in the build, match code untouched):
pitch slice, one goal at z=20, one ball, one reference footballer,
close side tracking camera, `TrainingModeController` cycle
(stand -> sprint to ball -> receive -> dribble straight -> dribble
with turn -> stop/settle -> shoot -> idle, loop) and exactly two
buttons: PAUSE and СНАЧАЛА.

## Run clips chosen from measurements

Source: `diagnostics/locomotion-comparison/comparison.csv`
(Sports_Male_02 retarget, Unity AnimationMode sampling):

| Clip | Blend slot (MoveZ) | Matched speed | Arm abd. mean | Torso lean mean |
|---|---:|---:|---:|---:|
| KayKit Running_A | 3.87 (=5.38/1.39) | 5.38 m/s | 57.7 deg | 14.6 deg |
| KayKit Running_B | 5.32 (=7.39/1.39) | 7.39 m/s | 54.3 deg | 12.4 deg |

Both clips are in-place; the blend position encodes the measured
no-skate matched speed and the playable controller plays them at 1x
(`MeasuredSprintClipSpeed = 7.39` disables the legacy Ara run-only
retime for this scene only).

## Pose corrections and their verification

`TrainingRunPoseFix` applies the match RUN FIX constants per frame
while running (skipped during receive/shoot action clips):

- arms: lateral abduction keeps 40% at full amount, peak cap 20 deg
  (measured ~55-58 deg mean -> near 10-12 deg mean, <=20 deg peak);
- torso: spine chain rotated back toward 8 deg lean (jog) / 15 deg
  (sprint);
- legs: thigh abduction keeps 45%, peak cap 15 deg (legs stay near
  the sagittal plane; knee flexion untouched).

Verification: `scripts/ci/test_training_mode.py` asserts the measured
CSV values above and every correction constant/wiring token in CI.
On-device visual verification is pending the training APK run itself
(no emulator/device in the build sandbox), same status as the earlier
selected-player corrections in `diagnostics/selected-player/measurements.md`.
