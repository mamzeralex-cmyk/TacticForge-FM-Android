# Player model B source — CesiumMan (committed, CC BY 4.0)

The Unity "model B" player figure is the **CesiumMan** character,
committed directly to this repository so the Android build does not
depend on external downloads.

- Model: CesiumMan, donated by Cesium (Basemark) for glTF testing.
- License: **Creative Commons Attribution 4.0 International (CC BY 4.0)**,
  as stated in `2.0/CesiumMan/README.md` of the Khronos glTF Sample Models
  repository (read and verified 2026-12-30):
  http://creativecommons.org/licenses/by/4.0/
- Source repository:
  https://github.com/KhronosGroup/glTF-Sample-Models/tree/main/2.0/CesiumMan
  (`glTF-Binary/CesiumMan.glb`, SHA-256
  `659349b0a374b73d61070039bc8601401bbdeacbece4f3680fb4bfd41b0`;
  the committed FBX is a converted derivative, see below).
- Attribution: CesiumMan model © Cesium (Basemark), CC BY 4.0. The Cesium
  name/logo and trademarks are not used in the game.
- Committed FBX SHA-256:
  `618ef14d6329a96aaca341c883122d89f24f714b4fc1417f51c5e7c3cd7df759`
  (264,268 bytes).

## Derivation (GLB -> FBX, done 2026-12-30)

Converted with headless Blender 4.2 (`bpy`):

- glTF binary imported, skeleton bones renamed to Mixamo names
  (`Hips`, `Spine`, `Spine1`, `Neck`, `Head`, `LeftArm`... `LeftToeBase`)
  so Unity's Humanoid auto-mapping retargets the existing locomotion clips.
- Helmet/head vertices scaled toward the head joint (factor ~0.73) so the
  head is 17.3% of body height (adult proportions; legs 47.8%).
- Materials/textures removed; the runtime applies flat team-kit geometry
  tints over a plain material instead.
- Exported as FBX with no animation takes (rig + skinned mesh only):
  4,672 triangles, single mesh, 19 bones.
