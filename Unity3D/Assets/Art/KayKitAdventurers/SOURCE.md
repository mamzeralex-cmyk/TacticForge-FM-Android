# Player model source — KayKit Adventurers "Knight" (committed, CC0)

The Unity player figure is the **Knight** character from the KayKit
Adventurers Character Pack, committed directly to this repository so the
Android build does not depend on external downloads.

- Source repository: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
- Files: `Knight.fbx` (Characters/fbx) + `knight_texture.png` (1024x1024 atlas)
- License: CC0 (see `LICENSE.txt` in this folder — created/distributed by
  Kay Lousberg, 13/03/2023; free for personal, educational and commercial
  projects, no attribution required).
- Retrieved 2026-12-30 via the GitHub git-blob API. `Knight.fbx` SHA-256:
  `b25e35cc7eaaa3c7c103f10a4f41fde1cbd81936fede9aa9ae4efbd29d40ba1b`
  (20,659,324 bytes; the size is mostly ~75 embedded animation takes, which
  the importer tolerates — only the rigged body mesh is used at runtime).

## Why this model

The previous figure (`ManBaseCharacterRigged.fbx`, ~144k vertices) made
22 players far too heavy to render on a phone. The Knight's skinned body
(body/head/arms/legs) is **4,148 triangles / 3,716 vertices** with a single
material, which fits the low-poly budget (<= 8,000 triangles). The FBX also
contains non-skinned accessories (helmet, cape, swords, shields); the
importer strips every non-skinned renderer so only the body renders.

Team identity is produced at runtime by geometry-based tint bands
(skin/shirt/shorts/hair/boots) over the atlas texture, exactly as with the
previous model. The atlas is a luminance (greyscale) gradient map, so the
tint multiply preserves the painted shading while applying team/GK colors.
