#!/usr/bin/env bash
set -euo pipefail

readonly URL="https://grab3d.com/dl/man-base-character-rigged/man-base-character-rigged.fbx"
readonly DEST="Unity3D/Assets/Art/FootballerPrototype/ManBaseCharacterRigged.fbx"
readonly TMP="${DEST}.download"

mkdir -p "$(dirname "$DEST")"
rm -f "$TMP"

echo "Downloading the CC0 rigged footballer source from Grab3D..."
curl --fail --location --retry 4 --retry-all-errors \
  --connect-timeout 30 --max-time 240 \
  --user-agent "TacticForgeFM-Android-UnityBuild/1.0" \
  "$URL" --output "$TMP"

python3 - "$TMP" <<'PY'
from pathlib import Path
import sys

path = Path(sys.argv[1])
data = path.read_bytes()
if not (2_000_000 <= len(data) <= 30_000_000):
    raise SystemExit(f"Unexpected FBX size: {len(data)} bytes")
if b"Kaydara FBX Binary" not in data[:128] and b"; FBX" not in data[:256]:
    raise SystemExit("Downloaded file does not have a recognized FBX header")
if data.lstrip().startswith((b"<!DOCTYPE", b"<html", b"{")):
    raise SystemExit("Download returned a web page instead of the FBX asset")
print(f"Verified rigged FBX: {len(data):,} bytes")
PY

mv "$TMP" "$DEST"

# GameCI derives semantic versions from git status. This build-time binary must
# remain ignored so the downloaded source does not make the checkout appear dirty.
if ! git check-ignore -q "$DEST"; then
  echo "Downloaded FBX is not ignored by git; refusing to enter Unity build." >&2
  exit 1
fi

echo "Footballer source ready at $DEST (git-ignored build input)"
