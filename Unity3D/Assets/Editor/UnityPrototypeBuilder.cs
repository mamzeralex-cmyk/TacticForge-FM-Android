using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.Rendering;

namespace TacticForge.Unity3D.Editor
{
    public static class UnityPrototypeBuilder
    {
        private const string ScenePath = "Assets/Scenes/3DMatchPrototype.unity";
        private const string ApkPath = "Builds/Android/TacticForge3DPrototype.apk";

        [MenuItem("TacticForge/3D Prototype/Generate Match Scene")]
        public static void GenerateMatchScene()
        {
            Directory.CreateDirectory("Assets/Scenes");

            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            GameObject matchRoot = new GameObject("TacticForge 3D Match");
            matchRoot.AddComponent<PrototypeMatchController>();

            if (!EditorSceneManager.SaveScene(scene, ScenePath))
                throw new System.Exception("Could not save the 3D prototype scene: " + ScenePath);

            EditorBuildSettings.scenes = new[]
            {
                new EditorBuildSettingsScene(ScenePath, true)
            };

            AssetDatabase.SaveAssets();
            Debug.Log("TacticForge 3D prototype scene generated: " + ScenePath);
        }

        public static void BuildAndroid()
        {
            try
            {
                FootballerPrototypeAssetImporter.Prepare();
                GenerateMatchScene();

                bool switched = EditorUserBuildSettings.SwitchActiveBuildTarget(
                    BuildTargetGroup.Android, BuildTarget.Android);
                if (!switched)
                    throw new System.Exception("Unity could not switch the active build target to Android.");

                // Avoid the Vulkan path on older Mali-G76 Android drivers. Player and
                // stadium surfaces use compact Built-in lit shaders; the pitch uses a
                // direct-color mobile fragment shader. Validate on OpenGL ES 3.
                PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android, false);
                PlayerSettings.SetGraphicsAPIs(
                    BuildTarget.Android, new[] { GraphicsDeviceType.OpenGLES3 });

                GraphicsDeviceType[] configuredApis =
                    PlayerSettings.GetGraphicsAPIs(BuildTarget.Android);
                if (configuredApis == null || configuredApis.Length != 1 ||
                    configuredApis[0] != GraphicsDeviceType.OpenGLES3)
                {
                    throw new System.Exception(
                        "Android graphics API configuration must contain OpenGLES3 only.");
                }

                Debug.Log("[TF3D] Android graphics API locked to OpenGLES3.");

                PlayerSettings.productName = "TacticForge FM 3D Prototype";
                PlayerSettings.SetApplicationIdentifier(
                    BuildTargetGroup.Android, "com.tacticforge.fm3dprototype");
                PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;
                PlayerSettings.allowedAutorotateToPortrait = false;
                PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
                PlayerSettings.allowedAutorotateToLandscapeLeft = true;
                PlayerSettings.allowedAutorotateToLandscapeRight = true;
                PlayerSettings.SetScriptingBackend(
                    BuildTargetGroup.Android, ScriptingImplementation.IL2CPP);
                // ARM64 for phones; x86_64 included so the same APK runs natively
                // on the CI Android emulator (Motion Lab touch test, no ABI translation).
                PlayerSettings.Android.targetArchitectures =
                    AndroidArchitecture.ARM64 | AndroidArchitecture.x86_64;
                PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel26;
                PlayerSettings.stripEngineCode = true;
                PlayerSettings.SetManagedStrippingLevel(
                    BuildTargetGroup.Android, ManagedStrippingLevel.Medium);

                Directory.CreateDirectory(Path.GetDirectoryName(ApkPath));

                BuildPlayerOptions options = new BuildPlayerOptions
                {
                    scenes = new[] { ScenePath },
                    locationPathName = ApkPath,
                    target = BuildTarget.Android,
                    options = BuildOptions.None
                };

                BuildReport report = BuildPipeline.BuildPlayer(options);
                if (report.summary.result != BuildResult.Succeeded)
                {
                    // Persist step errors into the workspace so CI can surface them
                    // (the container stdout / Editor.log are not accessible afterwards).
                    var errorLog = new System.Text.StringBuilder();
                    errorLog.AppendLine("error: Android build failed: " +
                        report.summary.result + ", errors: " + report.summary.totalErrors);
                    foreach (BuildStep step in report.steps)
                    {
                        foreach (BuildStepMessage message in step.messages)
                        {
                            errorLog.AppendLine("error: [" + step.name + "] " +
                                message.content.Replace("\r", " ").Replace("\n", " | "));
                        }
                    }
                    File.WriteAllText("build-errors.log", errorLog.ToString());
                    Debug.LogError("Android build failed: " + report.summary.result +
                        ", errors: " + report.summary.totalErrors);
                    EditorApplication.Exit(1);
                    return;
                }

                Debug.Log("Android APK created: " + ApkPath +
                    " (" + report.summary.totalSize + " bytes)");
                EditorApplication.Exit(0);
            }
            catch (System.Exception exception)
            {
                try
                {
                    File.WriteAllText("build-errors.log",
                        "error: " + exception.ToString()
                            .Replace("\r", " ").Replace("\n", " | "));
                }
                catch
                {
                    // Preserve the original failure path if the log write itself fails.
                }
                Debug.LogException(exception);
                EditorApplication.Exit(1);
            }
        }
    }
}
