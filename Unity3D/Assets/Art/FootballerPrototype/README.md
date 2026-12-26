# TacticForge FM footballer model

This folder contains the provenance and licence for the shared full-roster player model.

The Android CI workflow downloads the **rigged** FBX from Grab3D into this folder:
`ManBaseCharacterRigged.fbx`.

The model is imported as a Humanoid with its source skeleton and skinning intact.
The generated prefab is instantiated for all 22 active footballers and all 12
substitutes. Each instance has its own transform hierarchy and match animation
pivots, while Unity shares the source mesh and materials rather than copying the
143,899-vertex mesh for every player.

The match controller drives the imported skeleton directly for running, turning,
dribbling, first touch, challenges, aerial actions and shooting. Imported source
walk/run clips are retained as source material but are not played over the match
controller.

Team kit tint is selected from the actual team or goalkeeper shirt material.
Where the source FBX exposes separate skin and hair material slots, deterministic
player-specific palettes are applied. Each player also receives the appropriate
socks, boots, boot details, crest, collar, sleeve trim and shirt numbers.

The gameplay Rigidbody, collision capsule, tactical positions and physics remain
separate from the visual hierarchy. The shared mesh is not duplicated for each
player, and hidden bench instances remain inactive until a substitution.

Source and licensing details are recorded in [LICENSE.txt](LICENSE.txt).
