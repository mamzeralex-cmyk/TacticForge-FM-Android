TacticForge FM locomotion clips (committed, CC0).

Files in Locomotion/:
  TF_Locomotion_Idle.fbx  - from Quaternius "Man_Idle"
  TF_Locomotion_Walk.fbx  - from Quaternius "Man_Walk"
  TF_Locomotion_Run.fbx   - from Quaternius "Man_Run"

Source pack: LowPoly Models by @Quaternius, "Smooth Male Casual"
(Animated Men Characters), released under CC0 1.0 Universal. See
License_Quaternius_Men_CC0.txt in this folder and
Assets/Art/QuaterniusMan/SOURCE.md for the model provenance.

The clips were retargeted by world-space bone matching (Blender) from
the pack's original skeleton onto the shipped footballer rig (identical
bone names as QuaterniusMan.fbx). They are in-place treadmill cycles;
Unity imports them Humanoid CopyFromOther against the model's own
Avatar with root motion locked, so match physics remains the only
source of translation.

Measured authored stance speeds on the shipped 1.8012 m rig (Blender
FK, ankle height windows): Walk 1.236 m/s, Run 3.642 m/s. The blend
tree thresholds are these speeds divided by 7.0 m/s, and the runtime
scales Animator playback by velocity/authored speed so stance feet do
not skate. Pinned SHA-256 values are enforced by
scripts/ci/download_footballer_locomotion.sh in CI.

SHA-256:
  TF_Locomotion_Idle.fbx  c5e7fd224f203722d9a0ed60d0d1703b46dfe8df274731d7ddd4d1db81ec2e66
  TF_Locomotion_Walk.fbx  56c0794079b4f022301886b685c3a8627bda88ce42fa4df6c712f1bf8c3923e2
  TF_Locomotion_Run.fbx   8248082af895f8127110885468223e0be450941cf3c09a63bb1ad18a37b5ba70
