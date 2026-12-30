# Player model A source — KayKit Adventurers "Knight" (committed, CC0)

The Unity "model A" player figure is the **Knight** character from the
KayKit Adventurers Character Pack, committed directly to this repository
so the Android build does not depend on external downloads.

- Source repository: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
- Files: `Knight.fbx` (derived, see below) + `knight_texture.png`
  (1024x1024 atlas, unmodified from the pack).
- License: CC0 (see `LICENSE.txt` in this folder — created/distributed by
  Kay Lousberg, 13/03/2023; free for personal, educational and commercial
  projects, no attribution required).
- Original download (2026-12-30, via the GitHub git-blob API):
  `Knight.fbx` 20,659,324 bytes, SHA-256
  `b25e35cc7eaaa3c7c103f10a4f41fde1cbd81936fede9aa9ae4efbd29d40ba1b`
  (most of that size was ~75 embedded animation takes).

## Proportions fix (2026-12-30, model A)

The committed `Knight.fbx` is a Blender 4.2 re-export of the original
with corrected adult-ish proportions baked into the mesh and rig
(not runtime bone scaling):

- Piecewise vertical warp of all body vertices and bone positions:
  legs stretched so the hips sit at 45.0% of height, head region
  compressed so the head mesh spans 22.5% of height (was ~47%).
- Non-skinned accessories (helmet, cape, swords, shields) removed;
  animation takes stripped. Body remains 4,148 triangles / 6 skinned
  parts / one atlas material.
- Derived file SHA-256:
  `7ffe98d0b0245ff055c4b85ca697887200234f30bd2750d39af73e8d03b3c89d`
  (463,740 bytes).

Team identity is produced at runtime by geometry-based tint bands
(skin/shirt/shorts/hair/boots) over the atlas texture. The atlas is a
luminance (greyscale) gradient map, so the tint multiply preserves the
painted shading while applying team/GK colors.
