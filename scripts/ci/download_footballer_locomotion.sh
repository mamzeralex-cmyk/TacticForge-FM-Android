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

readonly IDLE_SHA256="2c1061e238c830825c13b0e02dba035feea076163fd08bb9aeff58156a9e896a"
readonly WALK_SHA256="cc245156a20e7e92131d5053e8d5cc16a7d97ff08eb2e60c77fb1de185290eb5"
readonly RUN_SHA256="0d30d1471fc5390554531525793b34d77d7df38b0737e12f5703ed0e2982ba6d"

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
