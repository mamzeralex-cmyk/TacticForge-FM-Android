# Selected player locomotion measurements

Selected player: HOME #9, Rocketbox Sports_Male_02 with the orange ground ring (the only player on the KayKit controller; the other 21 keep the main KinemIQ controller FootballerLocomotion).

Clip metrics on Sports_Male_02 are from diagnostics/locomotion-comparison/comparison.csv (Unity editor AnimationMode sampling):

| Clip | Slot | Matched speed (no skate) | Step at touchdown | Touchdown offset | Stance | Min foot height | Knee amplitude | Arm abduction mean | Elbow flexion mean | Torso lean mean |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| KayKit Running_A | Jog (0.62) | 5.38 m/s | 0.64 m | 16.2 %leg | 0.122 s | +2.6 cm | 70.3 deg | 57.7 deg | 63.8 deg | 14.6 deg |
| KayKit Running_B | Sprint (1.00) | 7.39 m/s | 0.53 m | 13.3 %leg | 0.078 s | +3.2 cm | 104.6 deg | 54.3 deg | 64.8 deg | 12.4 deg |

Runtime corrections enabled for the selected player (same systems as the other 21):
- Leg IK foot planting (SolveTwoBoneLeg + distance-driven gait phase): stance feet are planted at ground height, stance fraction ramps 0.62 -> 0.44 with speed and is reach-limited; this removes clip stride skate during acceleration, braking and turns.
- RUN FIX: upper-arm lateral abduction scaled to 40% and hard-capped at 20 deg at full run amount (KayKit ~55 deg -> ~20 deg); torso lean excess rotated back toward 8 deg (jog) / 15 deg (sprint).
- Body lean setters active (speed/acceleration based), layered on the Animator torso.
- Turn handling: WalkTurnRate 280 deg/s, RunTurnRate 145 deg/s scaled by agility, plus the existing turn-pivot foot plant for 90/180 degree turns and direction reversal; dribble support-foot lock covers movement with the ball.
- Transitions: MoveSpeed parameter damped (0.12 s) across Idle 0.00 / Walk 0.22 / Running_A 0.62 / Running_B 1.00; gait phase is distance-driven so stride cadence follows actual velocity, not clip playback.
- The selected player never enters the reduced-motion LOD path, so IK/foot planting is always active for him.

Status: clip metrics measured in Unity; runtime mechanisms verified by code inspection and the 14 CI validators. On-device visual verification (acceleration, braking, 90/180 turns, stop, reversal, with/without ball) is pending the APK below - no emulator/device is available in the build sandbox.

## Biomechanics tuning for the selected player (comparisonModel only)

Root causes found in the Animator -> gait/IK chain and fixed for HOME #9 only (the other 21 players keep the previous generic values):

1. Clip phase vs IK leg phase drift: the KayKit torso/arm animation ran at fixed clip speed while the IK legs followed actual travelled distance, so arms fell out of contralateral sync with the legs. Fix: Animator playback speed is retimed to the measured gait cadence (speed / stride length, clamped 0.8-1.75) and arm swing / elbow flex are driven from the same gait phase, blended in above walk speed. Elbow base flexes 30 -> 84 deg toward sprint; arms hang at ~6 deg abduction instead of the clip's winged carriage.
2. Flat-footed stance roll (+2.5 / -3.5 deg): replaced for the selected player with a phase roll - heel strike (+13 deg) at jog speeds fading by 30% stance, forefoot plant (-14 deg) at sprint speeds, plantarflexion to -27 deg through toe-off; swing recovers from toe-off pitch to a heel-strike-ready (jog) or forefoot-ready (sprint) landing posture.
3. Generic stride length: replaced with a cadence-targeted stride (step frequency 1.9 -> 4.3 steps/s with speed, +28% cadence when cutting, turning or on the ball), so speed = stride x cadence again and the body never outruns the legs. Stance fraction ramps 0.58 -> 0.36 (flight phase at run/sprint), shortened further while maneuvering.
4. Rigid pelvis/torso (KayKit Running_A has zero authored yaw): gait-synced pelvis yaw (+/-8.5 deg) and roll (+/-3.2 deg) are applied before the leg IK solves so the planted foot stays fixed while the pelvis rotates over it; shoulders counter-rotate (-/+7 deg) through the body-lean channel.
5. Maneuvering states reuse the existing systems, now reached by the selected player with the tuned gait: turn pivot foot plant for 78+ deg heading changes (90/180 deg turns, reversals), braking preparation before the pivot lock, dribble support-foot lock and inside/outside-foot touch selection for play with the ball.

Verification status: clip metrics measured in Unity (comparison.csv); mechanisms verified by code inspection and the 14 CI validators (test_unity3d_rocketbox_comparison now also pins the selected-only tuning tokens). In-game visual verification of acceleration, braking, 90/180 deg turns, stop, reversal and dribbling is pending the APK below - no emulator/device exists in the build sandbox.
