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
                WriteSceneBuildInfo();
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
                PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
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
                Debug.LogException(exception);
                EditorApplication.Exit(1);
            }
        }

        // Stamps the short commit being built into Resources/TF3D/BuildInfo.txt
        // so the always-visible on-phone pose diagnostic line can show which
        // build is running. Best-effort only: a missing git binary or detached
        // checkout must never fail the APK build.
        private static void WriteSceneBuildInfo()
        {
            try
            {
                string projectRoot = Path.GetDirectoryName(Application.dataPath);
                string sha = "nogit";
                System.Diagnostics.ProcessStartInfo startInfo =
                    new System.Diagnostics.ProcessStartInfo
                    {
                        FileName = "git",
                        Arguments = "rev-parse --short=7 HEAD",
                        WorkingDirectory = projectRoot,
                        RedirectStandardOutput = true,
                        RedirectStandardError = true,
                        UseShellExecute = false,
                        CreateNoWindow = true
                    };
                using (System.Diagnostics.Process process =
                    System.Diagnostics.Process.Start(startInfo))
                {
                    string output = process.StandardOutput.ReadToEnd().Trim();
                    process.WaitForExit(5000);
                    if (process.ExitCode == 0 && output.Length > 0)
                        sha = output;
                }

                string directory = Path.Combine(
                    Application.dataPath, "Resources", "TF3D");
                Directory.CreateDirectory(directory);
                File.WriteAllText(
                    Path.Combine(directory, "BuildInfo.txt"), sha);
                AssetDatabase.ImportAsset(
                    "Assets/Resources/TF3D/BuildInfo.txt",
                    ImportAssetOptions.ForceUpdate);
            }
            catch (System.Exception exception)
            {
                Debug.LogWarning("[TF3D][BUILD] Scene build-info write skipped: " +
                    exception.Message);
            }
        }
    }
}
