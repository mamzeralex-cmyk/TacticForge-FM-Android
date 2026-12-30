# Player model source — Quaternius "Smooth Male Casual" (committed, CC0)

The Unity player figure is the **Smooth_Male_Casual** character from
Quaternius' "Animated Men Characters" pack (February 2019), committed
directly to this repository so the Android build does not depend on
external downloads.

- Author: Quaternius (https://quaternius.com, patreon.com/quaternius)
- Pack: "Animated Men Characters - Feb 2019", file `Smooth_Male_Casual.fbx`
- License: **CC0 1.0 Universal** (see `LICENSE.txt` in this folder,
  verified 2026-12-30). No attribution required.
- Mirror used for download (GitHub): `beep2bleep/FreeAssetsByKenneyNLandQuaternius`
  (git blob `c6deb5e928add99663ef96da2d37612337955782`, 2,122,332 bytes),
  a community archive of the Quaternius free packs.

## Measured proportions (source bind pose, Blender round-trip)

- Height 1.80 units after uniform whole-model scaling (see below).
- Head (Head-dominant vertices): **14.9% of height** (0.852..1.001).
- Hip joint (LeftUpLeg origin): 44.5% of height; thigh flesh top 50.9%.
- Fingertips reach mid-thigh height (chain-length measure, arms hang to
  ≈0.36 of height); neck is visible between chest top (0.850) and head.
- 7,932 triangles, 3,980 vertices, single skinned mesh, T-pose bind.

## Derivation of the committed FBX (no proportion changes)

Converted with headless Blender 4.2 (`bpy`), 2026-12-30:

- Bone **names** mapped to Mixamo convention so Unity's Humanoid
  auto-mapping assigns every required bone correctly
  (`Abdomen->Spine`, `Torso->Chest`, `UpperArm.L->LeftArm`,
  `LowerArm.L->LeftForeArm`, `Palm.L->LeftHand`, `UpperLeg.L->LeftUpLeg`,
  `LowerLeg.L->LeftLeg`, `Foot.L->LeftFoot`, ...).
- The `Foot.*` bones were parented to the shin end bones
  (`LowerLeg.*_end`) keeping head/tail/roll — in the source FBX they hung
  directly off the rig root, which would detach the feet during IK.
  World placement of every bone is unchanged.
- All bundled animation takes and the source texture/material were
  stripped; one plain white material is bound instead. The runtime
  applies team-kit geometry-band tints (skin/shirt/shorts/socks/boots)
  over it. The game animates via committed CC0 locomotion clips
  exported from this same Quaternius pack (Man_Idle / Man_Walk /
  Man_Run retargeted onto this rig's bone names; see
  Assets/Art/FootballerAnimations/README.txt).
- The **whole model was uniformly scaled once** (global FBX scale
  0.372, height 4.84 -> 1.80 units). No vertex, bone-position or
  proportion editing of any kind.
- Committed FBX SHA-256:
  `53ff8846c9bd8ad0874085e12f2eaa9c0ccbfb40dba4fa227919083ffe17ea6f`
  (295,836 bytes).

Visual verification (Blender Cycles renders of the source run/idle
actions and of the exported bind pose) was done before integration;
renders were inspected frame by frame for proportion sanity.
