# TacticForge FM footballer prototype asset

This folder contains the provenance and licence for the first-build character test.

The Android CI workflow downloads the **rigged** FBX from Grab3D into this folder:
`ManBaseCharacterRigged.fbx`.

The source is the 1.80m CC0 Man Base Mesh. The rigged version includes a Humanoid
skeleton and source walk/run animations. It is intentionally used for one
showcase player only in build one. The existing runtime movement, dribble,
first-touch, challenge and kick systems drive the imported skeleton through
motion pivots; imported walk/run clips are retained as source material but are
not played over the match controller.

The neutral T-shirt and shorts are tinted to the active team's colours. Socks and
boots are added to the existing leg/foot bones. Later builds can replace the
neutral base kit with a custom football uniform and prepare lower LODs before
rolling the model out to all 22 players.

Source and licensing details are recorded in [LICENSE.txt](LICENSE.txt).
