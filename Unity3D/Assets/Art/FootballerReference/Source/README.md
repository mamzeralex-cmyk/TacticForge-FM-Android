# Reference footballer — source model

One anatomical, fully rigged footballer generated for TacticForge FM.
This is the single reference player (HOME #9); the other 21 players are
unchanged until this model is approved.

## Files

- `../FootballerReference.fbx` — game asset (Unity Humanoid, medium detail):
  42,398 triangles, 69 joints with full finger chains, 20 materials
  (skin/face details, football shirt with number 9, shorts, socks, shoes,
  hair), 29 embedded animation clips (directional locomotion incl.
  walk-back/strafe, turns 45/90/180, jump chain, shoot/pass x4/receive/
  header x2/chest/tackles), textures embedded.
- `FootballerReference.glb` — same export in glTF binary (source/inspection).
- `generation-recipe.json` — exact generator preset, overrides, clip subset
  and measured triangle counts for the low/medium/high details.

## Provenance and licence

Generated headlessly with **Ara 3D Gen** (`olatunde85/3d-gen` @
`42bda7186fc14040c8381327139677881fa4aa6e`) from its **"The Footballer"**
preset, with the small overrides recorded in `generation-recipe.json`
(shirt number 9, solid kit colours, mid-thigh shorts via a one-line length
patch in the generator's loose-shorts garment).

Ara builds characters from the **MakeHuman** CC0 data set: anatomical base
mesh with morph targets, photo skin textures, eye/hair/teeth/tongue proxies
and a Mixamo-named skeleton that Unity maps to a Humanoid Avatar. The
generator's own export notes state that characters exported from Ara need
no attribution (CC0 data). MakeHuman system assets are CC0 as well.

## Anatomy / rig summary

- Baked from MakeHuman's human base mesh + targets (muscle/weight/age/gender
  morphs of the preset), not from primitives: head with eyes (geometry +
  iris texture), brows, lashes, nose, mouth, ears, hair cap; neck, torso,
  pelvis; arms with elbow/forearm and full hand + finger joints; legs with
  thigh/shin/foot/toe joints.
- Kit is real geometry: short-sleeve football shirt (collar/cuffs, front and
  back number), loose shorts with elastic waistband and drawstring, knee-high
  ribbed socks with top band, lace-up shoes.
- Skinning/deformation verified on the exported GLB by posing the embedded
  clips (run stride, shoot, pass, header, slide tackle, jump landing) —
  no limb stretching or mesh tearing; see `diagnostics/footballer-reference/`.

## Reproduction sketch

1. Clone Ara, `npm install`, assemble `vendor/mh` (MakeHuman data, sparse)
   and `vendor/sys` (MakeHuman system assets), `npm run build-assets`.
2. Apply the shorts-length patch from `generation-recipe.json`.
3. Export the preset with the recorded overrides and clip subset
   (FBX, embedded, root motion off).

Exact commands and the custom export script were run in the generator
checkout; the recipe above is sufficient to rebuild an equivalent asset.
