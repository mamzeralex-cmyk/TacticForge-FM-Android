#!/usr/bin/env bash
# Locomotion clips are committed CC0 Quaternius FBXs exported from the same
# "Smooth Male Casual" pack as the footballer model (Man_Idle / Man_Walk /
# Man_Run retargeted onto the shipped rig). They live in the repository, so
# this step only verifies integrity before Unity asset import. The legacy
# external clip archive is no longer downloaded: its clips could not be
# measured against this rig, which caused cadence/stride mismatch.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="$ROOT/Unity3D/Assets/Art/FootballerAnimations/Locomotion"

readonly IDLE_SHA256="c5e7fd224f203722d9a0ed60d0d1703b46dfe8df274731d7ddd4d1db81ec2e66"
readonly WALK_SHA256="56c0794079b4f022301886b685c3a8627bda88ce42fa4df6c712f1bf8c3923e2"
readonly RUN_SHA256="8248082af895f8127110885468223e0be450941cf3c09a63bb1ad18a37b5ba70"

for name in TF_Locomotion_Idle.fbx TF_Locomotion_Walk.fbx TF_Locomotion_Run.fbx; do
  if [[ ! -s "$DEST/$name" ]]; then
    echo "Committed locomotion clip is missing or empty: $DEST/$name" >&2
    exit 1
  fi
done

echo "$IDLE_SHA256  $DEST/TF_Locomotion_Idle.fbx" | sha256sum --check --status || {
  echo "TF_Locomotion_Idle.fbx SHA-256 mismatch." >&2
  exit 1
}
echo "$WALK_SHA256  $DEST/TF_Locomotion_Walk.fbx" | sha256sum --check --status || {
  echo "TF_Locomotion_Walk.fbx SHA-256 mismatch." >&2
  exit 1
}
echo "$RUN_SHA256  $DEST/TF_Locomotion_Run.fbx" | sha256sum --check --status || {
  echo "TF_Locomotion_Run.fbx SHA-256 mismatch." >&2
  exit 1
}

echo "Verified committed CC0 locomotion clips:"
echo "  - TF_Locomotion_Idle.fbx (Man_Idle, Quaternius Smooth Male Casual, CC0)"
echo "  - TF_Locomotion_Walk.fbx (Man_Walk, authored stance speed 1.236 m/s)"
echo "  - TF_Locomotion_Run.fbx (Man_Run, authored stance speed 3.642 m/s)"
