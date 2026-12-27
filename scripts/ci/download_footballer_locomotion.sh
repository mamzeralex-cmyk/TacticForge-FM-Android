#!/usr/bin/env bash
set -euo pipefail

readonly URL="https://github.com/Kinemiq/free-game-animations/releases/download/v1.0/KinemIQ_Free_Animations_CC0_FBX.zip"
readonly SHA256="4ecea37e2117a762c8d2be10c7e0f06d9c7c9005af0f9caa64c8ce5d424efb0e"
readonly DEST="Unity3D/Assets/Art/FootballerAnimations/Locomotion"
readonly TMP="/tmp/tacticforge-locomotion-cc0.zip"

rm -f "$TMP"
mkdir -p "$DEST"
find "$DEST" -maxdepth 1 -type f -name '*.fbx' -delete

echo "Downloading CC0 Humanoid locomotion clips..."
curl --fail --location --retry 4 --retry-all-errors \
  --connect-timeout 30 --max-time 240 \
  --user-agent "TacticForgeFM-Android-UnityBuild/1.0" \
  "$URL" --output "$TMP"

echo "$SHA256  $TMP" | sha256sum --check --status || {
  echo "CC0 locomotion archive SHA-256 mismatch." >&2
  exit 1
}

python3 - "$TMP" "$DEST" <<'PY'
from pathlib import Path
import sys
import zipfile

archive = Path(sys.argv[1])
destination = Path(sys.argv[2])
total_bytes = 0
written = []
mannequin_written = False
with zipfile.ZipFile(archive) as bundle:
    for item in bundle.infolist():
        if item.is_dir() or Path(item.filename).suffix.lower() != ".fbx":
            continue
        name = Path(item.filename).name
        if item.file_size <= 1024 or item.file_size > 20_000_000:
            raise SystemExit(f"Unexpected animation FBX size: {name} ({item.file_size})")
        total_bytes += item.file_size
        if total_bytes > 100_000_000:
            raise SystemExit("Animation archive exceeded the 100 MB extraction limit")
        target = destination / name
        target.write_bytes(bundle.read(item))
        if name.lower() == "kinemiq_mannequin.fbx":
            mannequin_written = True
        else:
            written.append(name)

if not mannequin_written:
    raise SystemExit("KinemIQ_Mannequin.fbx reference Humanoid skeleton is missing")
if len(written) < 4:
    raise SystemExit(f"Expected at least four locomotion FBX clips, found {len(written)}")
print(f"Extracted reference mannequin and {len(written)} CC0 animation FBX files:")
print("  - KinemIQ_Mannequin.fbx (reference Humanoid Avatar)")
for name in sorted(written):
    print(f"  - {name}")
PY

rm -f "$TMP"
echo "CC0 locomotion clips ready for Unity Humanoid retargeting."
