#!/usr/bin/env python3
"""Regression checks for the GLES3 3D match RenderTexture fallback."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTROLLER = ROOT / "Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs"
BUILDER = ROOT / "Unity3D/Assets/Editor/UnityPrototypeBuilder.cs"
FOOTBALLER_VALIDATOR = ROOT / "scripts/ci/validate_footballer_prototype.py"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)
    print("PASS: " + message)


require(CONTROLLER.is_file(), "3D match controller exists")
source = CONTROLLER.read_text(encoding="utf-8")
builder = BUILDER.read_text(encoding="utf-8")
footballer_validator = FOOTBALLER_VALIDATOR.read_text(encoding="utf-8")

for token, message in [
    ("private RenderTexture mobileMatchRenderTexture", "owns a manual mobile match RenderTexture"),
    ("new RenderTexture(", "allocates a reduced-resolution color/depth target"),
    ("renderWidth, renderHeight, 24, RenderTextureFormat.Default", "uses a color and depth format supported by the GLES3 fallback"),
    ("Mathf.RoundToInt(screenWidth * MobileRenderScale)", "scales render width from the mobile scale"),
    ("Mathf.RoundToInt(screenHeight * MobileRenderScale)", "scales render height from the mobile scale"),
    ("broadcastCameraComponent.targetTexture = mobileMatchRenderTexture", "routes the match camera into the reduced-resolution target"),
    ("GUI.DrawTexture(", "upscales the 3D image through IMGUI"),
    ("Event.current.type == EventType.Repaint", "presents the image only during repaint events"),
    ("RenderScalePresentMarker.Auto()", "profiles the final render-texture presentation"),
    ("ReleaseMobileMatchRenderTexture();", "releases the render target during controller teardown"),
    ("mobileMatchRenderTexture.IsCreated()", "recovers if Android loses the render-texture backing resource"),
    ("candidate.Create()", "checks whether the GPU can allocate the reduced-resolution target"),
    ("falling back to native-resolution camera rendering", "preserves direct rendering when target allocation fails"),
    ("Screen.height / (float)camera.targetTexture.height", "converts projected player height back to display pixels"),
    ("FarPlayerVisualScaleIntervalSeconds = 0.25f", "limits far-player screen-scale checks to four times per second"),
    ("private const float MobileRenderScale = 0.70f", "renders the GLES3 match at 70% linear resolution to reduce 3D pixel work by 51%"),
    ("Application.targetFrameRate = 30", "requests a 30 FPS mobile presentation target"),
    ("EnsureMobileMatchRenderTexture()", "checks render-target size/context changes at runtime"),
]:
    require(token in source, message)

destroy_start = source.index("private void OnDestroy()")
destroy_end = source.index("private void SetMatchSpeed(", destroy_start)
require("ReleaseMobileMatchRenderTexture();" in source[destroy_start:destroy_end],
        "teardown detaches and releases the active RenderTexture")
update_start = source.index("private void Update()")
update_end = source.index("private void ", update_start + 1)
require("EnsureMobileMatchRenderTexture()" in source[update_start:update_end],
        "the update loop repairs a lost target and follows display-size changes")
require("mobileMatchRenderTextureCreationFailed" in source and
        "screenSizeChanged" in source,
        "failed allocation is throttled until the screen size changes")

require("GraphicsDeviceType.OpenGLES3" in builder,
        "the existing Mali-compatible OpenGL ES 3 graphics API lock is preserved")
require("GraphicsDeviceType.Vulkan" not in builder,
        "the fix does not silently switch the Android graphics API to Vulkan")

draw_index = source.index("GUI.DrawTexture(")
hud_index = source.index("GUI.Box(", source.index("private void OnGUI()"))
require(draw_index < hud_index,
        "the 3D image is drawn before the native-resolution match HUD")

require(
    "private const int MobilePlayerShadowBudget = 0;" in source,
    "the baseline Android profile assigns no real-time skinned-player shadow casters",
)
require(
    "directional.shadows = LightShadows.None;" in source and
    "QualitySettings.shadows = ShadowQuality.Disable;" in source,
    "both the directional light and global quality settings disable shadow-map rendering",
)
require(
    "QualitySettings.shadows = ShadowQuality.HardOnly;" not in source,
    "BuildLighting cannot silently re-enable the expensive directional shadow map",
)


player_lighting = source.split("private void ConfigurePlayerVisualLighting(", 1)[1].split(
    "private void BuildAnatomicalFootballerVisual(", 1
)[0]
require(
    "renderer.receiveShadows = false;" in player_lighting and
    "ShadowCastingMode.Off" in player_lighting and
    "ShadowCastingMode.On" not in player_lighting,
    "all player renderers disable both shadow casting and shadow reception",
)


require(
    '"MobilePlayerShadowBudget = 0;" in source' in footballer_validator and
    '"MobileShadowDistance = 0f;" in source' in footballer_validator and
    '"directional.shadows = LightShadows.None;" in source' in footballer_validator and
    '"QualitySettings.shadows = ShadowQuality.Disable;" in source' in footballer_validator and
    "only the four active players nearest the ball cast shadows" not in footballer_validator,
    "the APK asset preflight validator matches the shadow-free Android rendering profile",
)

print("Unity 3D GLES3 render-scale validator passed.")
