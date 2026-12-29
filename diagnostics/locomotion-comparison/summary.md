# Locomotion comparison measurements

Source data: `tracks.json` from the Unity editor measurement (AnimationMode sampling, 73 frames per clip cycle). KinemIQ clips are the CC0 pack downloaded by `scripts/ci/download_footballer_locomotion.sh`; KayKit clips are the CC0 Rig_Medium Movement Basic set (https://kaylousberg.itch.io/kaykit-character-animations, file in `Unity3D/Assets/Art/KayKitMovement/`). Sports_Male_02 is the MIT Rocketbox model already in this repository. Angles in degrees; elbow/knee flexion is measured from straight (0 = straight). Stance slide ratio = stance ankle backward speed relative to the hips divided by the reference gait speed (1.0 = planted without skating).

| Source | Clip | Setup | Arm abd. mean/max | Elbow flex. mean/max | Knee flex. mean/max | Knee ampl. | Hip abd. mean/max | Torso lean mean/max | Contact h (cm) | Touchdown off. (%leg) | Step (m) | Step (%leg) | Slide ratio | Slide world (m/s) | Root travel (m) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| KinemIQ | Run_jog_forwards | NativeKinemIQ | 44.4/48.2 | 87.9/90.0 | 62.7/114.1 | 82.0 | -35.5/4.0 | 17.2/17.7 | 3.2 | 16.1 | 0.69 | 77.9 | 0.06 | 5.30 | 5.22 |
| KinemIQ | Run_jog_forwards | OldPlayer | 46.1/51.7 | 90.9/93.0 | 65.4/116.3 | 81.2 | -24.0/14.8 | 15.8/17.4 | 1.3 | 37.1 | 0.87 | 111.9 | 0.67 | 0.90 | 5.15 |
| KinemIQ | Run_jog_forwards | SportsMale02 | 38.5/40.4 | 87.5/89.6 | 56.3/107.7 | 82.0 | -12.9/1.9 | 12.4/18.0 | -1.6 | 2.7 | 0.26 | 33.2 | -0.08 | 5.96 | 5.14 |
| KinemIQ | Run_sprint | NativeKinemIQ | 38.9/43.9 | 87.9/89.6 | 63.0/97.9 | 67.8 | -35.2/85.9 | 33.9/34.2 | 4.8 | 21.6 | 0.54 | 60.8 | 0.98 | 0.56 | 5.67 |
| KinemIQ | Run_sprint | OldPlayer | 38.7/44.3 | 90.9/92.6 | 65.7/100.3 | 67.2 | -21.7/46.2 | 31.3/32.6 | 6.8 | 31.3 | 0.75 | 96.4 | 0.46 | 4.81 | 5.60 |
| KinemIQ | Run_sprint | SportsMale02 | 35.4/39.9 | 87.6/89.2 | 56.6/91.5 | 67.8 | -14.6/7.3 | 21.5/24.7 | -0.1 | 8.1 | 0.17 | 20.9 | 0.93 | 1.38 | 5.59 |
| KayKit | Running_A | NativeKayKit | 59.2/61.4 | 70.2/78.6 | 55.8/99.8 | 76.7 | 4.9/90.0 | 13.9/16.7 | 3.8 | 14.6 | 0.16 | 43.4 | 6.20 | 2.53 | 0.00 |
| KayKit | Running_A | OldPlayer | 56.7/59.2 | 67.2/75.6 | 54.7/96.4 | 71.9 | 22.7/68.0 | 15.5/20.5 | 10.0 | 12.6 | 0.53 | 67.9 | -2.25 | 4.26 | 0.00 |
| KayKit | Running_A | SportsMale02 | 57.7/60.3 | 63.8/72.2 | 48.2/87.6 | 70.3 | 0.0/0.0 | 14.6/18.6 | 4.9 | 26.1 | 0.52 | 65.0 | -2.07 | 5.07 | 0.00 |
| KayKit | Running_B | NativeKayKit | 56.7/75.6 | 71.1/95.1 | 65.9/126.3 | 104.6 | -12.0/0.0 | 11.3/11.8 | 2.0 | 7.8 | 0.09 | 23.2 | 29.67 | 5.97 | 0.00 |
| KayKit | Running_B | OldPlayer | 53.5/71.7 | 68.2/92.2 | 62.8/122.5 | 103.0 | -4.6/8.4 | 13.9/17.7 | 11.3 | 10.8 | 0.47 | 60.5 | 4.42 | 7.32 | 0.00 |
| KayKit | Running_B | SportsMale02 | 54.3/72.5 | 64.8/88.8 | 53.7/114.1 | 104.6 | 0.0/0.0 | 12.4/14.7 | 5.7 | 15.9 | 0.59 | 74.3 | 2.74 | 7.63 | 0.00 |

Video: `comparison.mp4` (phase-matched cycle, side view; red/yellow foot = ground contact, dots = recent foot trail).
