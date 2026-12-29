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

## Step-locked dribbling (training only)

`PlayableFootballerController.StepLockedDribbleEnabled` is set only by
`TrainingSceneBuilder`. In this mode the legacy distance-timer touches
are off:

- A dribble impulse fires only on a detected swing-foot contact
  (`TryTrainingStepTouch`): the midfoot point (ankle->toe) is low,
  inside the pocket ahead of the body, moving forward relative to the
  root and closing on the ball; feet alternate. The impulse matches
  the current run velocity along the dribble lane plus a small lead
  (smaller in turns), so between steps the ball travels with the
  player instead of rolling away on its own.
- If the ball gets loose (>1.0 m from the root), the player runs to
  the predicted intercept point from behind along the dribble lane
  and slows near it (`TrainingRecovering` / `TrainingRecoveryCount`),
  regaining control with a foot touch instead of running past it.
  Inside 1.0 m the player never demands more than ball pace + 0.75 m/s,
  and turn pace is capped (3.4 m/s past 55 deg, 2.2 m/s past 100 deg).
- Speed/step sync is unchanged: measured-clip blend slots with 1x
  playback; training stance slip is now measured from real foot-point
  world velocity (`EstimatedFootSlipRatio`) instead of the legacy
  nominal-speed estimate.

Measurements (recorded for every touch in all modes):
`Last/Mean/MaxTouchFootBallDistance` (foot point to ball centre at the
touch), `MaxFootBallDistanceDuringDribble` (nearest foot while owned
and moving) and the existing `MaxBallSeparation` (root to ball).
CI surfaces legacy-mode values in the "Dribble at speed" scenario
detail and training-mode values as `TRAINING_MEASURE` from
`TrainingSceneBuilder.RunTrainingMeasurement`
(`diagnostics/training-mode/results.json`, same single workflow run,
before the one APK step).
