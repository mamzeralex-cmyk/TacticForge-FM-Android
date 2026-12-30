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
  TF_Locomotion_Idle.fbx  2c1061e238c830825c13b0e02dba035feea076163fd08bb9aeff58156a9e896a
  TF_Locomotion_Walk.fbx  1ea517f1caacef07b9c822c8c02bb23bbc8e099a67f4378f059a9dcd31a6a7a1
  TF_Locomotion_Run.fbx   e90156f01f888f16fb77e0a1ee8576e22d8243a76e05abd4eb923bd2e1e68b5f
