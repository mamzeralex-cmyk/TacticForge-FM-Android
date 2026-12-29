using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;
using UnityMeshSimplifier;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Imports and validates the shared CC0 rigged footballer used by every
    /// active player and reserve. The source FBX is reduced once in the Editor;
    /// all match instances then share the same mobile-budget skinned mesh.
    /// </summary>
    public static class FootballerPrototypeAssetImporter
    {
        private const string ModelAssetPath =
            "Assets/Art/FootballerPrototype/ManBaseCharacterRigged.fbx";
        private const string PrefabAssetPath =
            "Assets/Resources/TF3D/FootballerPrototype.prefab";
        private const string MobileMeshAssetPath =
            "Assets/Resources/TF3D/FootballerPrototypeMobileMesh.asset";

        // Microsoft Rocketbox Sports_Male_02 (MIT, see
        // Assets/Art/RocketboxSports/LICENSE.txt): one comparison player only.
        // The source FBX mesh measures 4095 vertices / 8146 triangles, inside
        // the 10k triangle budget for a shared 22-player match model.
        private const string RocketboxModelAssetPath =
            "Assets/Art/RocketboxSports/Sports_Male_02.fbx";
        private const string RocketboxPrefabAssetPath =
            "Assets/Resources/TF3D/RocketboxSportsComparison.prefab";
        private const long MaxComparisonModelTriangles = 10000L;

        // Reference footballer (Ara 3D Gen / MakeHuman CC0, see
        // Assets/Art/FootballerReference/Source/README.md): the single
        // anatomical selected player (HOME #9). Medium detail exports at
        // 42,398 triangles / 69 joints; the cap only guards against
        // accidentally importing the 132k-triangle high detail.
        private const string ReferenceModelAssetPath =
            "Assets/Art/FootballerReference/FootballerReference.fbx";
        private const string ReferencePrefabAssetPath =
            "Assets/Resources/TF3D/FootballerReference.prefab";
        private const string ReferencePlayableControllerPath =
            "Assets/Resources/TF3D/FootballerReferencePlayable.controller";
        // Training-mode controller: same Humanoid action states, but the
        // run/sprint slots are the measured KayKit Running_A/Running_B clips
        // (see diagnostics/locomotion-comparison). Built only for the
        // training scene; the match keeps the playable controller above.
        internal const string ReferenceTrainingControllerPath =
            "Assets/Resources/TF3D/FootballerReferenceTraining.controller";
        private const long MaxReferenceModelTriangles = 60000L;

        // The source FBX currently imports at 143,899 vertices per player.
        // 16k retains useful body/kit silhouette at broadcast-camera pixel sizes.
        private const int MaxMobileFootballerVertices = 16000;
        private const float MobileMeshQuality = 0.06f;

        public static void Prepare()
        {
            if (!File.Exists(ModelAssetPath))
                throw new FileNotFoundException(
                    "The downloaded CC0 rigged footballer FBX is missing.", ModelAssetPath);

            AssetDatabase.ImportAsset(ModelAssetPath, ImportAssetOptions.ForceUpdate);
            ModelImporter importer = AssetImporter.GetAtPath(ModelAssetPath) as ModelImporter;
            if (importer == null)
                throw new InvalidOperationException(
                    "Unity did not recognize the footballer FBX as a ModelImporter.");

            importer.animationType = ModelImporterAnimationType.Human;
            importer.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            importer.optimizeGameObjects = false;
            importer.importAnimation = true;
            importer.importBlendShapes = true;
            importer.importCameras = false;
            importer.importLights = false;
            // Runtime kit-region segmentation reads bind-pose vertices and rebuilds
            // submeshes once per shared source mesh. Read/Write must be enabled.
            importer.isReadable = true;
            importer.meshCompression = ModelImporterMeshCompression.Off;
            importer.SaveAndReimport();

            GameObject importedModel =
                AssetDatabase.LoadAssetAtPath<GameObject>(ModelAssetPath);
            Avatar avatar = AssetDatabase.LoadAllAssetsAtPath(ModelAssetPath)
                .OfType<Avatar>()
                .FirstOrDefault(candidate =>
                    candidate != null && candidate.isValid && candidate.isHuman);
            if (avatar == null && importedModel != null)
            {
                Animator sourceAnimator =
                    importedModel.GetComponentInChildren<Animator>(true);
                if (sourceAnimator != null)
                    avatar = sourceAnimator.avatar;
            }
            if (importedModel == null || avatar == null ||
                !avatar.isValid || !avatar.isHuman)
                throw new InvalidOperationException(
                    "Unity could not create a valid Humanoid Avatar from the downloaded FBX.");

            RuntimeAnimatorController locomotionController =
                FootballerLocomotionAnimationImporter.Prepare(avatar);
            if (locomotionController == null)
                throw new InvalidOperationException(
                    "Humanoid locomotion controller was not created; refusing a fallback-only APK.");

            GameObject wrapper = new GameObject("FootballerPrototype");
            try
            {
                GameObject instance = PrefabUtility.InstantiatePrefab(importedModel) as GameObject;
                if (instance == null)
                    throw new InvalidOperationException(
                        "Unity could not instantiate the downloaded footballer model.");
                instance.name = "Rigged Man Base";
                instance.transform.SetParent(wrapper.transform, false);

                Animator animator = instance.GetComponentInChildren<Animator>(true);
                if (animator == null)
                    animator = instance.AddComponent<Animator>();
                animator.avatar = avatar;
                animator.runtimeAnimatorController = locomotionController;
                animator.applyRootMotion = false;
                animator.cullingMode = AnimatorCullingMode.CullCompletely;

                RequireHumanoidRig(animator);

                SkinnedMeshRenderer[] skinned =
                    instance.GetComponentsInChildren<SkinnedMeshRenderer>(true);
                if (skinned.Length != 1)
                    throw new InvalidOperationException(
                        "Mobile footballer import expects exactly one skinned renderer; found " +
                        skinned.Length + ".");

                SkinnedMeshRenderer renderer = skinned[0];
                Mesh sourceMesh = renderer.sharedMesh;
                if (sourceMesh == null || !sourceMesh.isReadable)
                    throw new InvalidOperationException(
                        "Imported skinned mesh is missing or not CPU-readable.");

                int sourceVertices = sourceMesh.vertexCount;
                long sourceTriangles = CountTriangles(sourceMesh);
                if (sourceVertices < 5000 || sourceTriangles < 1000)
                    throw new InvalidOperationException(
                        "Imported footballer model is incomplete: vertices=" +
                        sourceVertices + ", triangles=" + sourceTriangles + ".");

                HashSet<Transform> uniqueBones = new HashSet<Transform>();
                if (renderer.bones != null)
                {
                    for (int boneIndex = 0; boneIndex < renderer.bones.Length; boneIndex++)
                    {
                        if (renderer.bones[boneIndex] != null)
                            uniqueBones.Add(renderer.bones[boneIndex]);
                    }
                }
                if (uniqueBones.Count < 15)
                    throw new InvalidOperationException(
                        "Imported Humanoid skeleton is incomplete: uniqueBones=" +
                        uniqueBones.Count + ".");

                Mesh optimizedMesh = CreateMobileOptimizedMesh(sourceMesh);
                renderer.sharedMesh = optimizedMesh;

                animator.enabled = false;
                Directory.CreateDirectory("Assets/Resources/TF3D");
                PrefabUtility.UnpackPrefabInstance(
                    instance, PrefabUnpackMode.Completely, InteractionMode.AutomatedAction);
                GameObject savedPrefab =
                    PrefabUtility.SaveAsPrefabAsset(wrapper, PrefabAssetPath);
                if (savedPrefab == null)
                    throw new InvalidOperationException(
                        "Unity failed to save the generated footballer prefab.");

                AssetDatabase.SaveAssets();
                AssetDatabase.Refresh();

                GameObject verifiedPrefab =
                    AssetDatabase.LoadAssetAtPath<GameObject>(PrefabAssetPath);
                Animator verifiedAnimator = verifiedPrefab != null
                    ? verifiedPrefab.GetComponentInChildren<Animator>(true) : null;
                SkinnedMeshRenderer verifiedRenderer = verifiedPrefab != null
                    ? verifiedPrefab.GetComponentInChildren<SkinnedMeshRenderer>(true) : null;
                if (verifiedAnimator == null || verifiedAnimator.avatar == null ||
                    !verifiedAnimator.avatar.isValid || !verifiedAnimator.avatar.isHuman ||
                    verifiedAnimator.runtimeAnimatorController == null ||
                    verifiedAnimator.runtimeAnimatorController.name != "FootballerLocomotion" ||
                    verifiedRenderer == null || verifiedRenderer.sharedMesh == null ||
                    verifiedRenderer.sharedMesh.vertexCount > MaxMobileFootballerVertices ||
                    verifiedRenderer.sharedMesh.bindposes.Length != sourceMesh.bindposes.Length)
                    throw new InvalidOperationException(
                        "Saved footballer prefab failed post-save Humanoid, skinning or mobile vertex-budget validation.");

                long mobileTriangles = CountTriangles(verifiedRenderer.sharedMesh);
                float triangleReduction = sourceTriangles > 0
                    ? (1f - mobileTriangles / (float)sourceTriangles) * 100f : 0f;
                Debug.Log("[TF3D][MODEL_IMPORT] Mobile mesh budget passed: sourceVertices=" +
                    sourceVertices + "; mobileVertices=" + verifiedRenderer.sharedMesh.vertexCount +
                    "; sourceTriangles=" + sourceTriangles +
                    "; mobileTriangles=" + mobileTriangles +
                    "; triangleReduction=" + triangleReduction.ToString("0.0") + "%; " +
                    "bindposes=" + verifiedRenderer.sharedMesh.bindposes.Length +
                    "; skinWeights=" + verifiedRenderer.sharedMesh.boneWeights.Length + ".");
                Debug.Log("[TF3D][MODEL_IMPORT] Valid CC0 Humanoid prototype prepared: " +
                    "uniqueBones=" + uniqueBones.Count +
                    ", skinnedRenderers=1, avatar=" + verifiedAnimator.avatar.name +
                    ", prefab=" + PrefabAssetPath + ".");
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(wrapper);
            }
        }

        /// <summary>
        /// Imports the MIT-licensed Microsoft Rocketbox Sports_Male_02 avatar
        /// as a second Humanoid prefab driven by the KayKit locomotion
        /// controller. Used for exactly one selected comparison player; every
        /// other player keeps the main KinemIQ locomotion controller.
        /// </summary>
        public static void PrepareComparisonModel()
        {
            if (!File.Exists(RocketboxModelAssetPath))
                throw new FileNotFoundException(
                    "The Rocketbox comparison FBX is missing.", RocketboxModelAssetPath);

            ConfigureRocketboxTextureImporters();

            AssetDatabase.ImportAsset(RocketboxModelAssetPath, ImportAssetOptions.ForceUpdate);
            ModelImporter importer = AssetImporter.GetAtPath(RocketboxModelAssetPath) as ModelImporter;
            if (importer == null)
                throw new InvalidOperationException(
                    "Unity did not recognize the Rocketbox FBX as a ModelImporter.");

            importer.animationType = ModelImporterAnimationType.Human;
            importer.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            importer.optimizeGameObjects = false;
            importer.importAnimation = true;
            importer.importBlendShapes = false;
            importer.importCameras = false;
            importer.importLights = false;
            importer.meshCompression = ModelImporterMeshCompression.Off;
            importer.SaveAndReimport();

            GameObject importedModel =
                AssetDatabase.LoadAssetAtPath<GameObject>(RocketboxModelAssetPath);
            Avatar avatar = AssetDatabase.LoadAllAssetsAtPath(RocketboxModelAssetPath)
                .OfType<Avatar>()
                .FirstOrDefault(candidate =>
                    candidate != null && candidate.isValid && candidate.isHuman);
            if (avatar == null && importedModel != null)
            {
                Animator sourceAnimator =
                    importedModel.GetComponentInChildren<Animator>(true);
                if (sourceAnimator != null)
                    avatar = sourceAnimator.avatar;
            }
            if (importedModel == null || avatar == null ||
                !avatar.isValid || !avatar.isHuman)
                throw new InvalidOperationException(
                    "Unity could not create a valid Humanoid Avatar from the Rocketbox FBX (Bip01 rig).");

            RuntimeAnimatorController locomotionController =
                AssetDatabase.LoadAssetAtPath<RuntimeAnimatorController>(
                    "Assets/Resources/TF3D/FootballerLocomotionKayKit.controller");
            if (locomotionController == null)
                locomotionController = FootballerLocomotionAnimationImporter.PrepareKayKit(avatar);
            if (locomotionController == null)
                throw new InvalidOperationException(
                    "Humanoid locomotion controller is missing for the Rocketbox comparison model.");

            GameObject wrapper = new GameObject("RocketboxSportsComparison");
            try
            {
                GameObject instance = PrefabUtility.InstantiatePrefab(importedModel) as GameObject;
                if (instance == null)
                    throw new InvalidOperationException(
                        "Unity could not instantiate the Rocketbox comparison model.");
                instance.name = "Rocketbox Sports Male 02";
                instance.transform.SetParent(wrapper.transform, false);

                Animator animator = instance.GetComponentInChildren<Animator>(true);
                if (animator == null)
                    animator = instance.AddComponent<Animator>();
                animator.avatar = avatar;
                animator.runtimeAnimatorController = locomotionController;
                animator.applyRootMotion = false;
                animator.cullingMode = AnimatorCullingMode.CullCompletely;

                RequireHumanoidRig(animator);
                FixRocketboxMaterials(instance);
                LogHumanoidMapping(animator);

                SkinnedMeshRenderer[] skinned =
                    instance.GetComponentsInChildren<SkinnedMeshRenderer>(true);
                if (skinned.Length == 0)
                    throw new InvalidOperationException(
                        "Rocketbox comparison model has no skinned renderer.");

                long triangles = 0;
                for (int i = 0; i < skinned.Length; i++)
                {
                    if (skinned[i].sharedMesh == null)
                        throw new InvalidOperationException(
                            "Rocketbox comparison mesh is missing.");
                    triangles += CountTriangles(skinned[i].sharedMesh);
                }
                if (triangles > MaxComparisonModelTriangles)
                    throw new InvalidOperationException(
                        "Rocketbox comparison model exceeds the triangle budget: triangles=" +
                        triangles + ", maximum=" + MaxComparisonModelTriangles + ".");

                animator.enabled = false;
                PrefabUtility.UnpackPrefabInstance(
                    instance, PrefabUnpackMode.Completely, InteractionMode.AutomatedAction);
                GameObject savedPrefab =
                    PrefabUtility.SaveAsPrefabAsset(wrapper, RocketboxPrefabAssetPath);
                if (savedPrefab == null)
                    throw new InvalidOperationException(
                        "Unity failed to save the Rocketbox comparison prefab.");

                AssetDatabase.SaveAssets();
                AssetDatabase.Refresh();

                GameObject verifiedPrefab =
                    AssetDatabase.LoadAssetAtPath<GameObject>(RocketboxPrefabAssetPath);
                Animator verifiedAnimator = verifiedPrefab != null
                    ? verifiedPrefab.GetComponentInChildren<Animator>(true) : null;
                if (verifiedAnimator == null || verifiedAnimator.avatar == null ||
                    !verifiedAnimator.avatar.isValid || !verifiedAnimator.avatar.isHuman ||
                    verifiedAnimator.runtimeAnimatorController == null ||
                    verifiedAnimator.runtimeAnimatorController.name != "FootballerLocomotionKayKit")
                    throw new InvalidOperationException(
                        "Saved Rocketbox comparison prefab failed post-save Humanoid validation.");

                Debug.Log("[TF3D][MODEL_IMPORT] Rocketbox comparison model prepared: " +
                    "triangles=" + triangles + ", skinnedRenderers=" + skinned.Length +
                    ", avatar=" + verifiedAnimator.avatar.name +
                    ", prefab=" + RocketboxPrefabAssetPath + ".");
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(wrapper);
            }
        }

        public static void PrepareReferenceFootballer()
        {
            if (!File.Exists(ReferenceModelAssetPath))
                throw new FileNotFoundException(
                    "The reference footballer FBX is missing.", ReferenceModelAssetPath);

            AssetDatabase.ImportAsset(ReferenceModelAssetPath, ImportAssetOptions.ForceUpdate);
            ModelImporter importer = AssetImporter.GetAtPath(ReferenceModelAssetPath) as ModelImporter;
            if (importer == null)
                throw new InvalidOperationException(
                    "Unity did not recognize the reference footballer FBX as a ModelImporter.");

            importer.animationType = ModelImporterAnimationType.Human;
            importer.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            importer.optimizeGameObjects = false;
            importer.importAnimation = true;
            importer.importBlendShapes = false;
            importer.importCameras = false;
            importer.importLights = false;
            importer.isReadable = true;
            importer.meshCompression = ModelImporterMeshCompression.Off;
            // Reimports internally (untouched clipAnimations first, explicit
            // takes with frame ranges only as fallback) and applies loop
            // flags to the materialised clips.
            ConfigureReferenceClipAnimations(importer);

            GameObject importedModel =
                AssetDatabase.LoadAssetAtPath<GameObject>(ReferenceModelAssetPath);
            Avatar avatar = AssetDatabase.LoadAllAssetsAtPath(ReferenceModelAssetPath)
                .OfType<Avatar>()
                .FirstOrDefault(candidate =>
                    candidate != null && candidate.isValid && candidate.isHuman);
            if (avatar == null && importedModel != null)
            {
                Animator sourceAnimator =
                    importedModel.GetComponentInChildren<Animator>(true);
                if (sourceAnimator != null)
                    avatar = sourceAnimator.avatar;
            }
            if (importedModel == null || avatar == null ||
                !avatar.isValid || !avatar.isHuman)
                throw new InvalidOperationException(
                    "Unity could not create a valid Humanoid Avatar from the reference footballer FBX.");

            RuntimeAnimatorController locomotionController =
                BuildReferencePlayableController(
                    ReferencePlayableControllerPath, false);
            if (locomotionController == null)
                throw new InvalidOperationException(
                    "Playable Humanoid controller could not be built for the reference footballer.");

            GameObject wrapper = new GameObject("FootballerReference");
            try
            {
                GameObject instance = PrefabUtility.InstantiatePrefab(importedModel) as GameObject;
                if (instance == null)
                    throw new InvalidOperationException(
                        "Unity could not instantiate the reference footballer model.");
                instance.name = "Reference Footballer";
                instance.transform.SetParent(wrapper.transform, false);

                Animator animator = instance.GetComponentInChildren<Animator>(true);
                if (animator == null)
                    animator = instance.AddComponent<Animator>();
                animator.avatar = avatar;
                animator.runtimeAnimatorController = locomotionController;
                animator.applyRootMotion = false;
                animator.cullingMode = AnimatorCullingMode.CullCompletely;

                RequireHumanoidRig(animator);
                LogHumanoidMapping(animator);

                SkinnedMeshRenderer[] skinned =
                    instance.GetComponentsInChildren<SkinnedMeshRenderer>(true);
                if (skinned.Length == 0)
                    throw new InvalidOperationException(
                        "Reference footballer has no skinned renderer.");

                long triangles = 0;
                for (int i = 0; i < skinned.Length; i++)
                {
                    if (skinned[i].sharedMesh == null)
                        throw new InvalidOperationException(
                            "Reference footballer mesh is missing.");
                    triangles += CountTriangles(skinned[i].sharedMesh);
                }
                if (triangles <= 0 || triangles > MaxReferenceModelTriangles)
                    throw new InvalidOperationException(
                        "Reference footballer triangle count is outside the expected medium-detail budget: triangles=" +
                        triangles + ", maximum=" + MaxReferenceModelTriangles + ".");

                animator.enabled = false;
                PrefabUtility.UnpackPrefabInstance(
                    instance, PrefabUnpackMode.Completely, InteractionMode.AutomatedAction);
                GameObject savedPrefab =
                    PrefabUtility.SaveAsPrefabAsset(wrapper, ReferencePrefabAssetPath);
                if (savedPrefab == null)
                    throw new InvalidOperationException(
                        "Unity failed to save the reference footballer prefab.");

                AssetDatabase.SaveAssets();
                AssetDatabase.Refresh();

                GameObject verifiedPrefab =
                    AssetDatabase.LoadAssetAtPath<GameObject>(ReferencePrefabAssetPath);
                Animator verifiedAnimator = verifiedPrefab != null
                    ? verifiedPrefab.GetComponentInChildren<Animator>(true) : null;
                if (verifiedAnimator == null || verifiedAnimator.avatar == null ||
                    !verifiedAnimator.avatar.isValid || !verifiedAnimator.avatar.isHuman ||
                    verifiedAnimator.runtimeAnimatorController == null ||
                    verifiedAnimator.runtimeAnimatorController.name != "FootballerReferencePlayable")
                    throw new InvalidOperationException(
                        "Saved reference footballer prefab failed post-save Humanoid validation.");

                Debug.Log("[TF3D][MODEL_IMPORT] Reference footballer prepared: " +
                    "triangles=" + triangles + ", skinnedRenderers=" + skinned.Length +
                    ", avatar=" + verifiedAnimator.avatar.name +
                    ", prefab=" + ReferencePrefabAssetPath + ".");
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(wrapper);
            }
        }

        // The Ara FBX carries every clip as a separate take, but Unity only
        // materialises AnimationClip assets for the takes listed in
        // clipAnimations. Without this assignment the reimport produces a
        // valid Avatar and mesh with zero clips (observed in CI: the demo
        // builder found an empty clip list). Locomotion takes loop; football
        // actions are one-shots whose contact fractions the runtime polls.
        // Exact AnimStack names inside FootballerReference.fbx (verified by
        // parsing the FBX Takes section). Used as a fallback when Unity does
        // not surface defaultClipAnimations for this exporter output.
        internal static readonly string[] ReferenceClipTakeNames =
        {
            "Idle", "Walk", "Run", "Walk backwards", "Strafe left", "Strafe right",
            "Turn left 45\u00B0", "Turn right 45\u00B0",
            "Turn left 90\u00B0", "Turn right 90\u00B0",
            "Turn left 180\u00B0", "Turn right 180\u00B0",
            "Jump start", "Jump (in air)", "Jump land", "Running jump",
            "Shoot (football)", "Pass (straight)",
            "Side pass left (inside foot)", "Side pass forward (inside foot)",
            "Side pass right (inside foot)", "Receive ball (inside foot)",
            "Header", "Jumping header", "Chest control",
            "Slide tackle", "Standing tackle", "Bounce ball", "Siu celebration"
        };

        // Blender's FBX exporter names multi-action takes "<Armature>|<Action>".
        // Normalise once so every lookup below works for both the original
        // Ara takes ("Idle") and the Blender takes ("Armature|Idle").
        internal static string StripTakePrefix(string clipName)
        {
            if (string.IsNullOrEmpty(clipName))
                return clipName;
            int separator = clipName.IndexOf('|');
            return separator >= 0 && separator + 1 < clipName.Length
                ? clipName.Substring(separator + 1)
                : clipName;
        }

        private static bool IsLoopingReferenceTake(string takeName)
        {
            takeName = StripTakePrefix(takeName);
            return takeName == "Idle" || takeName == "Walk" || takeName == "Run" ||
                takeName.Contains("Walk backwards") ||
                takeName.Contains("Strafe left") || takeName.Contains("Strafe right");
        }

        // Clip materialisation for the reference FBX, with full diagnostics.
        // Evidence from CI runs 52464069118 / 52465355548:
        //  * The FBX itself is valid: an independent ufbx parse finds all 29
        //    animation stacks, each with a layer and sane durations.
        //  * Manually assigning clipAnimations built from take names alone
        //    (no firstFrame/lastFrame) materialised ZERO clips in Unity
        //    6000.7, and defaultClipAnimations came back empty. A rewritten
        //    FBX with uncompressed arrays was worse (invalid avatar), so the
        //    original exporter file is kept verbatim.
        //  * The KayKit FBX, whose importer settings are never touched beyond
        //    animationType/importAnimation, imports its clips fine (see
        //    FootballerLocomotionAnimationImporter.PrepareKayKitAvatar).
        // So: reimport untouched first and count the clips; only if that
        // yields none, fall back to explicit clipAnimations WITH frame
        // ranges from ModelImporter.GetTakeInfos() (30 fps duration table
        // as last resort). Loop flags are applied to the imported clips.
        internal static void ConfigureReferenceClipAnimations(ModelImporter importer)
        {
            LogReferenceTakeDiagnostics(importer);
            importer.SaveAndReimport();
            int clipCount = CountReferenceClips();
            Debug.Log("[TF3D][MODEL_IMPORT] Reference FBX clips after untouched reimport: " +
                clipCount + ".");
            if (clipCount == 0)
            {
                ModelImporterClipAnimation[] manual =
                    BuildManualReferenceClipAnimations(importer);
                importer.clipAnimations = manual;
                importer.SaveAndReimport();
                clipCount = CountReferenceClips();
                Debug.Log("[TF3D][MODEL_IMPORT] Reference FBX clips after manual " +
                    "clipAnimations reimport: " + clipCount + ".");
            }
            ApplyReferenceLoopSettings();
            if (clipCount == 0)
                Debug.LogWarning("[TF3D][MODEL_IMPORT] Reference FBX still produced zero " +
                    "AnimationClips; see take diagnostics above.");
        }

        private static int CountReferenceClips()
        {
            return AssetDatabase.LoadAllAssetsAtPath(ReferenceModelAssetPath)
                .OfType<AnimationClip>()
                .Count(clip => clip != null &&
                    !clip.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase));
        }

        private static void LogReferenceTakeDiagnostics(ModelImporter importer)
        {
            try
            {
                ModelImporterClipAnimation[] defaults = importer.defaultClipAnimations;
                Debug.Log("[TF3D][MODEL_IMPORT] defaultClipAnimations count=" +
                    (defaults != null ? defaults.Length.ToString() : "<null>") + ": " +
                    (defaults != null
                        ? string.Join(", ",
                            System.Array.ConvertAll(defaults, take => take.name))
                        : "<null>"));
            }
            catch (Exception exception)
            {
                Debug.LogWarning("[TF3D][MODEL_IMPORT] defaultClipAnimations read failed: " +
                    exception.Message);
            }
            try
            {
                Dictionary<string, float[]> ranges = ReadTakeRanges(importer);
                if (ranges == null)
                {
                    Debug.Log("[TF3D][MODEL_IMPORT] GetTakeInfos unavailable.");
                }
                else
                {
                    List<string> lines = new List<string>();
                    foreach (KeyValuePair<string, float[]> pair in ranges)
                        lines.Add(pair.Key + "[" + pair.Value[0] + ".." + pair.Value[1] + "]");
                    Debug.Log("[TF3D][MODEL_IMPORT] GetTakeInfos count=" + ranges.Count +
                        ": " + string.Join(", ", lines));
                }
            }
            catch (Exception exception)
            {
                Debug.LogWarning("[TF3D][MODEL_IMPORT] GetTakeInfos failed: " +
                    exception.GetType().Name + " " + exception.Message);
            }
        }

        // Reads ModelImporter.GetTakeInfos() via reflection (member types vary
        // across Unity versions) into name -> [firstFrame, lastFrame].
        // Returns null when the API is unavailable.
        private static Dictionary<string, float[]> ReadTakeRanges(ModelImporter importer)
        {
            System.Reflection.MethodInfo method =
                typeof(ModelImporter).GetMethod("GetTakeInfos");
            if (method == null)
                return null;
            System.Collections.IEnumerable items =
                method.Invoke(importer, null) as System.Collections.IEnumerable;
            if (items == null)
                return null;
            Dictionary<string, float[]> ranges = new Dictionary<string, float[]>();
            foreach (object item in items)
            {
                if (item == null)
                    continue;
                string name = ReadTakeMember(item, "name") as string;
                if (string.IsNullOrEmpty(name))
                    continue;
                ranges[name] = new[]
                {
                    ReadTakeFloat(item, "firstFrame"),
                    ReadTakeFloat(item, "lastFrame")
                };
            }
            return ranges;
        }

        private static object ReadTakeMember(object target, string memberName)
        {
            Type type = target.GetType();
            System.Reflection.PropertyInfo property = type.GetProperty(memberName,
                System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.Instance);
            if (property != null)
                return property.GetValue(target, null);
            System.Reflection.FieldInfo field = type.GetField(memberName,
                System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.Instance);
            return field != null ? field.GetValue(target) : null;
        }

        private static float ReadTakeFloat(object target, string memberName)
        {
            object value = ReadTakeMember(target, memberName);
            return value == null ? 0f : System.Convert.ToSingle(value);
        }

        // Durations (seconds) of the 29 reference takes, measured with an
        // independent FBX parse; only used for frame ranges when
        // GetTakeInfos() cannot supply them (FBX CustomFrameRate is 30).
        private static readonly Dictionary<string, float> ReferenceTakeDurationsSeconds =
            new Dictionary<string, float>
            {
                { "Idle", 3.2f }, { "Walk", 1.066667f }, { "Run", 0.7333f },
                { "Walk backwards", 1.066667f },
                { "Strafe left", 0.9917f }, { "Strafe right", 0.9917f },
                { "Turn left 45°", 0.95f }, { "Turn right 45°", 0.95f },
                { "Turn left 90°", 0.95f }, { "Turn right 90°", 0.95f },
                { "Turn left 180°", 1.8f }, { "Turn right 180°", 1.8f },
                { "Jump start", 0.45f }, { "Jump (in air)", 0.8f },
                { "Jump land", 0.6f }, { "Running jump", 0.9f },
                { "Shoot (football)", 0.95f }, { "Pass (straight)", 0.7f },
                { "Side pass left (inside foot)", 0.75f },
                { "Side pass forward (inside foot)", 0.75f },
                { "Side pass right (inside foot)", 0.75f },
                { "Receive ball (inside foot)", 0.7f },
                { "Header", 0.8f }, { "Jumping header", 1.1f },
                { "Chest control", 0.9f }, { "Slide tackle", 1.25f },
                { "Standing tackle", 0.85f }, { "Bounce ball", 0.7f },
                { "Siu celebration", 2.4f }
            };

        private static ModelImporterClipAnimation[] BuildManualReferenceClipAnimations(
            ModelImporter importer)
        {
            Dictionary<string, float[]> ranges = null;
            try
            {
                ranges = ReadTakeRanges(importer);
            }
            catch (Exception exception)
            {
                Debug.LogWarning("[TF3D][MODEL_IMPORT] GetTakeInfos for manual ranges " +
                    "failed: " + exception.Message);
            }
            Debug.Log("[TF3D][MODEL_IMPORT] Building manual clipAnimations for " +
                ReferenceClipTakeNames.Length + " takes (GetTakeInfos ranges: " +
                (ranges != null ? ranges.Count.ToString() : "<unavailable>") + ").");
            ModelImporterClipAnimation[] manual =
                new ModelImporterClipAnimation[ReferenceClipTakeNames.Length];
            for (int i = 0; i < manual.Length; i++)
            {
                string takeName = ReferenceClipTakeNames[i];
                string effectiveTakeName = takeName;
                float firstFrame = 0f;
                float lastFrame;
                float[] range = null;
                if (ranges != null && ranges.TryGetValue(takeName, out range))
                {
                    // Exact take name present in the FBX.
                }
                else if (ranges != null &&
                    ranges.TryGetValue("Armature|" + takeName, out range))
                {
                    // Blender-exported takes carry the armature prefix.
                    effectiveTakeName = "Armature|" + takeName;
                }
                if (range != null)
                {
                    firstFrame = range[0];
                    lastFrame = range[1];
                }
                else if (ReferenceTakeDurationsSeconds.TryGetValue(
                    takeName, out float seconds))
                {
                    lastFrame = seconds * 30f;
                }
                else
                {
                    lastFrame = 30f;
                }
                ModelImporterClipAnimation clip = new ModelImporterClipAnimation
                {
                    name = effectiveTakeName,
                    takeName = effectiveTakeName,
                    loopTime = IsLoopingReferenceTake(takeName),
                    keepOriginalOrientation = true,
                    keepOriginalPositionXZ = true,
                    keepOriginalPositionY = true
                };
                TrySetClipFrame(ref clip, "firstFrame", firstFrame);
                TrySetClipFrame(ref clip, "lastFrame", lastFrame);
                manual[i] = clip;
                Debug.Log("[TF3D][MODEL_IMPORT] manual take " + effectiveTakeName +
                    ": frames " + firstFrame + ".." + lastFrame +
                    ", loop=" + clip.loopTime + ".");
            }
            return manual;
        }

        private static void TrySetClipFrame(
            ref ModelImporterClipAnimation clip, string propertyName, float value)
        {
            System.Reflection.PropertyInfo property =
                typeof(ModelImporterClipAnimation).GetProperty(propertyName);
            if (property == null)
            {
                Debug.LogWarning("[TF3D][MODEL_IMPORT] ModelImporterClipAnimation." +
                    propertyName + " not found; leaving default frame range.");
                return;
            }
            object boxed = clip;
            property.SetValue(boxed,
                System.Convert.ChangeType(value, property.PropertyType), null);
            clip = (ModelImporterClipAnimation)boxed;
        }

        // Ensures the locomotion takes loop. Works whether the clips came
        // from the untouched import or the manual fallback; failures are
        // logged, not fatal (the runtime also guards loop points).
        private static void ApplyReferenceLoopSettings()
        {
            foreach (AnimationClip clip in AssetDatabase
                .LoadAllAssetsAtPath(ReferenceModelAssetPath).OfType<AnimationClip>())
            {
                if (clip == null ||
                    clip.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase) ||
                    !IsLoopingReferenceTake(clip.name))
                    continue;
                try
                {
                    AnimationClipSettings settings =
                        AnimationUtility.GetAnimationClipSettings(clip);
                    if (!settings.loopTime)
                    {
                        settings.loopTime = true;
                        AnimationUtility.SetAnimationClipSettings(clip, settings);
                        Debug.Log("[TF3D][MODEL_IMPORT] loopTime enabled on imported " +
                            "clip " + clip.name + ".");
                    }
                }
                catch (Exception exception)
                {
                    Debug.LogWarning("[TF3D][MODEL_IMPORT] loopTime on " + clip.name +
                        " failed: " + exception.Message);
                }
            }
            AssetDatabase.SaveAssets();
        }

        private static AnimationClip FindReferenceClip(
            Dictionary<string, AnimationClip> clips, string exactName, string containsName)
        {
            if (exactName != null && clips.TryGetValue(exactName, out AnimationClip exact))
                return exact;
            if (containsName != null)
            {
                foreach (KeyValuePair<string, AnimationClip> pair in clips)
                {
                    if (pair.Key.IndexOf(containsName, StringComparison.OrdinalIgnoreCase) >= 0)
                        return pair.Value;
                }
            }
            return null;
        }

        // One Animator controller for the playable reference footballer:
        // a directional locomotion blend (idle / walk back / strafe L-R /
        // walk / run) driven by body-local velocity, plus one-shot football
        // action states triggered by the runtime ball logic. Sprint is the
        // Run clip retimed by Animator.speed (Ara ships no dedicated sprint
        // take; the recorded Run travels 3.653 m in 0.733 s ~= 4.98 m/s, so
        // 7.4 m/s needs a x1.49 retime, inside the runtime clamp).
        internal static RuntimeAnimatorController BuildReferencePlayableController(
            string controllerPath, bool useKayKitRunClips)
        {
            Dictionary<string, AnimationClip> clips =
                new Dictionary<string, AnimationClip>();
            foreach (AnimationClip clip in AssetDatabase
                .LoadAllAssetsAtPath(ReferenceModelAssetPath).OfType<AnimationClip>())
            {
                if (clip != null &&
                    !clip.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase))
                    clips[StripTakePrefix(clip.name)] = clip;
            }
            if (clips.Count == 0)
                throw new InvalidOperationException(
                    "Reference footballer FBX produced no AnimationClip assets after " +
                    "reimport; check ConfigureReferenceClipAnimations.");

            AnimationClip idle = FindReferenceClip(clips, "Idle", null);
            AnimationClip walk = FindReferenceClip(clips, "Walk", null);
            AnimationClip run = null;
            AnimationClip sprint = null;
            if (useKayKitRunClips)
            {
                // Measured run clips (diagnostics/locomotion-comparison):
                // Running_A/B have the better foot metrics (stance slide,
                // step length, min foot height) and their arm/torso excess is
                // removed at runtime by TrainingRunPoseFix. Both clips are
                // in-place; on the measured skeleton their no-skate matched
                // speeds are 5.38 / 7.39 m/s, so the blend positions below
                // are those speeds on the WalkClipSpeed scale used by the
                // PlayableFootballerController directional blend
                // (5.38/1.39 = 3.87, 7.39/1.39 = 5.32).
                List<AnimationClip> kaykitRunClips = AssetDatabase
                    .LoadAllAssetsAtPath(
                        "Assets/Art/KayKitMovement/Rig_Medium_MovementBasic.fbx")
                    .OfType<AnimationClip>()
                    .Where(clip => clip != null &&
                        !clip.name.StartsWith("__preview__",
                            StringComparison.OrdinalIgnoreCase))
                    .ToList();
                run = kaykitRunClips.FirstOrDefault(clip =>
                    string.Equals(clip.name, "Running_A",
                        StringComparison.OrdinalIgnoreCase));
                sprint = kaykitRunClips.FirstOrDefault(clip =>
                    string.Equals(clip.name, "Running_B",
                        StringComparison.OrdinalIgnoreCase));
                if (run == null || sprint == null)
                {
                    throw new InvalidOperationException(
                        "KayKit Running_A/Running_B clips are required for the " +
                        "training controller. Found: " +
                        string.Join(", ", kaykitRunClips
                            .Select(clip => clip.name).ToArray()) + ".");
                }
            }
            else
            {
                run = FindReferenceClip(clips, "Run", null);
            }
            AnimationClip walkBack = FindReferenceClip(clips, null, "Walk backwards");
            AnimationClip strafeLeft = FindReferenceClip(clips, null, "Strafe left");
            AnimationClip strafeRight = FindReferenceClip(clips, null, "Strafe right");
            AnimationClip receive = FindReferenceClip(clips, null, "Receive ball");
            AnimationClip passStraight = FindReferenceClip(clips, null, "Pass (straight)");
            AnimationClip passLeft = FindReferenceClip(clips, null, "Side pass left");
            AnimationClip passForward = FindReferenceClip(clips, null, "Side pass forward");
            AnimationClip passRight = FindReferenceClip(clips, null, "Side pass right");
            AnimationClip shoot = FindReferenceClip(clips, null, "Shoot");
            AnimationClip header = FindReferenceClip(clips, "Header", null);
            AnimationClip jumpHeader = FindReferenceClip(clips, null, "Jumping header");
            AnimationClip chest = FindReferenceClip(clips, null, "Chest control");
            AnimationClip slide = FindReferenceClip(clips, null, "Slide tackle");
            AnimationClip standing = FindReferenceClip(clips, null, "Standing tackle");
            AnimationClip turnL45 = FindReferenceClip(clips, null, "Turn left 45");
            AnimationClip turnR45 = FindReferenceClip(clips, null, "Turn right 45");
            AnimationClip turnL90 = FindReferenceClip(clips, null, "Turn left 90");
            AnimationClip turnR90 = FindReferenceClip(clips, null, "Turn right 90");
            AnimationClip turnL180 = FindReferenceClip(clips, null, "Turn left 180");
            AnimationClip turnR180 = FindReferenceClip(clips, null, "Turn right 180");
            AnimationClip jumpStart = FindReferenceClip(clips, null, "Jump start");
            AnimationClip jumpAir = FindReferenceClip(clips, null, "Jump (in air)");
            AnimationClip jumpLand = FindReferenceClip(clips, null, "Jump land");

            var requiredList = new System.Collections.Generic.List<AnimationClip>
            {
                idle, walk, run, walkBack, strafeLeft, strafeRight,
                receive, passStraight, passLeft, passForward, passRight, shoot,
                header, jumpHeader, chest, slide, standing,
                turnL45, turnR45, turnL90, turnR90, turnL180, turnR180,
                jumpStart, jumpAir, jumpLand
            };
            if (useKayKitRunClips)
                requiredList.Add(sprint);
            AnimationClip[] required = requiredList.ToArray();
            if (System.Array.TrueForAll(required, clip => clip == null) ||
                System.Array.Exists(required, clip => clip == null))
            {
                throw new InvalidOperationException(
                    "Reference footballer FBX is missing required playable clips. Found: " +
                    string.Join(", ", clips.Keys) + ".");
            }

            Directory.CreateDirectory("Assets/Resources/TF3D");
            if (File.Exists(controllerPath))
                AssetDatabase.DeleteAsset(controllerPath);

            AnimatorController controller =
                AnimatorController.CreateAnimatorControllerAtPath(controllerPath);
            controller.AddParameter("MoveSpeed", AnimatorControllerParameterType.Float);
            controller.AddParameter("MoveX", AnimatorControllerParameterType.Float);
            controller.AddParameter("MoveZ", AnimatorControllerParameterType.Float);
            controller.AddParameter("SpeedMs", AnimatorControllerParameterType.Float);
            string[] triggers =
            {
                "Receive", "ChestControl", "Pass", "PassLeft", "PassForward", "PassRight",
                "Shoot", "Header", "JumpHeader", "SlideTackle", "StandingTackle",
                "TurnLeft45", "TurnRight45", "TurnLeft90", "TurnRight90",
                "TurnLeft180", "TurnRight180", "Jump"
            };
            for (int i = 0; i < triggers.Length; i++)
                controller.AddParameter(triggers[i], AnimatorControllerParameterType.Trigger);

            BlendTree locomotion = new BlendTree
            {
                name = "TF Reference Locomotion",
                blendType = BlendTreeType.FreeformCartesian2D,
                useAutomaticThresholds = false
            };
            locomotion.blendParameter = "MoveX";
            locomotion.blendParameterY = "MoveZ";
            // MoveZ is forward speed / recorded Walk speed (1.39 m/s): Run sits
            // at 4.98/1.39 ~= 3.6. MoveX is lateral speed on the same scale;
            // strafe clips are short side-steps, retimed by the runtime.
            locomotion.AddChild(idle, new Vector2(0f, 0f));
            locomotion.AddChild(walkBack, new Vector2(0f, -1f));
            locomotion.AddChild(strafeLeft, new Vector2(-1f, 0f));
            locomotion.AddChild(strafeRight, new Vector2(1f, 0f));
            locomotion.AddChild(walk, new Vector2(0f, 1f));
            if (useKayKitRunClips)
            {
                // Running_A at its measured no-skate speed on the measured
                // skeleton (5.38 m/s -> 3.87), Running_B at 7.39 m/s -> 5.32.
                locomotion.AddChild(run, new Vector2(0f, 3.87f));
                locomotion.AddChild(sprint, new Vector2(0f, 5.32f));
            }
            else
            {
                locomotion.AddChild(run, new Vector2(0f, 3.6f));
            }
            AssetDatabase.AddObjectToAsset(locomotion, controller);

            AnimatorStateMachine machine = controller.layers[0].stateMachine;
            AnimatorState locomotionState = machine.AddState("Locomotion");
            locomotionState.motion = locomotion;
            locomotionState.speed = 1f;

            AddActionState(machine, locomotionState, "Receive", receive, "Receive", 0.10f);
            AddActionState(machine, locomotionState, "ChestControl", chest, "ChestControl", 0.10f);
            AddActionState(machine, locomotionState, "PassStraight", passStraight, "Pass", 0.10f);
            AddActionState(machine, locomotionState, "PassLeft", passLeft, "PassLeft", 0.10f);
            AddActionState(machine, locomotionState, "PassForward", passForward, "PassForward", 0.10f);
            AddActionState(machine, locomotionState, "PassRight", passRight, "PassRight", 0.10f);
            AddActionState(machine, locomotionState, "Shoot", shoot, "Shoot", 0.08f);
            AddActionState(machine, locomotionState, "Header", header, "Header", 0.10f);
            AddActionState(machine, locomotionState, "JumpHeader", jumpHeader, "JumpHeader", 0.10f);
            AddActionState(machine, locomotionState, "SlideTackle", slide, "SlideTackle", 0.08f);
            AddActionState(machine, locomotionState, "StandingTackle", standing, "StandingTackle", 0.10f);
            AddActionState(machine, locomotionState, "TurnLeft45", turnL45, "TurnLeft45", 0.12f);
            AddActionState(machine, locomotionState, "TurnRight45", turnR45, "TurnRight45", 0.12f);
            AddActionState(machine, locomotionState, "TurnLeft90", turnL90, "TurnLeft90", 0.12f);
            AddActionState(machine, locomotionState, "TurnRight90", turnR90, "TurnRight90", 0.12f);
            AddActionState(machine, locomotionState, "TurnLeft180", turnL180, "TurnLeft180", 0.14f);
            AddActionState(machine, locomotionState, "TurnRight180", turnR180, "TurnRight180", 0.14f);

            AnimatorState jumpStartState = AddActionState(
                machine, locomotionState, "JumpStart", jumpStart, "Jump", 0.10f);
            AnimatorState jumpAirState = machine.AddState("JumpAir");
            jumpAirState.motion = jumpAir;
            AnimatorState jumpLandState = machine.AddState("JumpLand");
            jumpLandState.motion = jumpLand;
            AnimatorStateTransition startToAir = jumpStartState.AddTransition(jumpAirState);
            startToAir.hasExitTime = true;
            startToAir.exitTime = 0.92f;
            startToAir.duration = 0.08f;
            startToAir.hasFixedDuration = true;
            AnimatorStateTransition airToLand = jumpAirState.AddTransition(jumpLandState);
            airToLand.hasExitTime = true;
            airToLand.exitTime = 0.85f;
            airToLand.duration = 0.08f;
            airToLand.hasFixedDuration = true;
            AnimatorStateTransition landToLocomotion =
                jumpLandState.AddTransition(locomotionState);
            landToLocomotion.hasExitTime = true;
            landToLocomotion.exitTime = 0.85f;
            landToLocomotion.duration = 0.18f;
            landToLocomotion.hasFixedDuration = true;

            machine.defaultState = locomotionState;
            AssetDatabase.SaveAssets();
            Debug.Log("[TF3D][ANIMATION] Reference playable controller built: " +
                "directional locomotion (idle/walkBack/strafeL/strafeR/walk/" +
                (useKayKitRunClips ? "KayKit Running_A@3.87/Running_B@5.32" : "run") + ") + " +
                "receive/pass x4/shoot/header x2/chest/slide/standing/turns x6/jump chain; " +
                "source clips=" + clips.Count + ", path=" + controllerPath + ".");
            return controller;
        }

        private static AnimatorState AddActionState(
            AnimatorStateMachine machine, AnimatorState locomotionState,
            string stateName, AnimationClip clip, string triggerParameter, float blendDuration)
        {
            AnimatorState state = machine.AddState(stateName);
            state.motion = clip;
            state.speed = 1f;
            AnimatorStateTransition enter = machine.AddAnyStateTransition(state);
            enter.canTransitionToSelf = false;
            enter.hasExitTime = false;
            enter.hasFixedDuration = true;
            enter.duration = blendDuration;
            enter.AddCondition(AnimatorConditionMode.If, 0f, triggerParameter);
            AnimatorStateTransition exit = state.AddTransition(locomotionState);
            exit.hasExitTime = true;
            exit.exitTime = 0.88f;
            exit.duration = 0.18f;
            exit.hasFixedDuration = true;
            return state;
        }

        private static void ConfigureRocketboxTextureImporters()
        {
            string[] texturePaths =
            {
                "Assets/Art/RocketboxSports/Textures/m301_body_color.png",
                "Assets/Art/RocketboxSports/Textures/m301_head_color.png",
                "Assets/Art/RocketboxSports/Textures/m301_body_normal.png",
                "Assets/Art/RocketboxSports/Textures/m301_head_normal.png",
                "Assets/Art/RocketboxSports/Textures/m301_body_specular.png",
                "Assets/Art/RocketboxSports/Textures/m301_head_specular.png"
            };
            for (int i = 0; i < texturePaths.Length; i++)
            {
                if (!File.Exists(texturePaths[i]))
                    throw new FileNotFoundException(
                        "Rocketbox comparison texture is missing.", texturePaths[i]);
                // Import explicitly first so the FBX material import below can
                // find the textures by name. In a fresh CI checkout the import
                // order of .fbx vs .png is not guaranteed; unresolved diffuse
                // textures leave the model pure white.
                AssetDatabase.ImportAsset(texturePaths[i], ImportAssetOptions.ForceUpdate);
                TextureImporter textureImporter =
                    AssetImporter.GetAtPath(texturePaths[i]) as TextureImporter;
                if (textureImporter == null)
                    continue;
                textureImporter.textureType =
                    texturePaths[i].Contains("_normal")
                        ? TextureImporterType.NormalMap
                        : TextureImporterType.Default;
                textureImporter.maxTextureSize = 1024;
                TextureImporterPlatformSettings androidSettings =
                    new TextureImporterPlatformSettings();
                androidSettings.name = "Android";
                androidSettings.overridden = true;
                androidSettings.maxTextureSize = 1024;
                androidSettings.format = TextureImporterFormat.ASTC_6x6;
                androidSettings.textureCompression =
                    TextureImporterCompression.Compressed;
                androidSettings.compressionQuality = 50;
                textureImporter.SetPlatformTextureSettings(androidSettings);
                textureImporter.SaveAndReimport();
            }
        }

        // The FBX materials (m301_body / m301_head) reference .tga textures by
        // long Windows paths, so Unity's name search can miss our committed
        // PNGs and leave the model white. Assign the maps explicitly to
        // material copies saved as assets; the prefab then always carries
        // resolved textures.
        private static void FixRocketboxMaterials(GameObject instance)
        {
            const string textureFolder = "Assets/Art/RocketboxSports/Textures/";
            Texture2D bodyColor = AssetDatabase.LoadAssetAtPath<Texture2D>(
                textureFolder + "m301_body_color.png");
            Texture2D headColor = AssetDatabase.LoadAssetAtPath<Texture2D>(
                textureFolder + "m301_head_color.png");
            Texture2D bodyNormal = AssetDatabase.LoadAssetAtPath<Texture2D>(
                textureFolder + "m301_body_normal.png");
            Texture2D headNormal = AssetDatabase.LoadAssetAtPath<Texture2D>(
                textureFolder + "m301_head_normal.png");
            Texture2D bodySpecular = AssetDatabase.LoadAssetAtPath<Texture2D>(
                textureFolder + "m301_body_specular.png");
            Texture2D headSpecular = AssetDatabase.LoadAssetAtPath<Texture2D>(
                textureFolder + "m301_head_specular.png");
            if (bodyColor == null || headColor == null ||
                bodyNormal == null || headNormal == null)
                throw new InvalidOperationException(
                    "Rocketbox comparison textures failed to import; refusing a white-textured model.");

            Directory.CreateDirectory("Assets/Art/RocketboxSports/Materials");
            SkinnedMeshRenderer[] renderers =
                instance.GetComponentsInChildren<SkinnedMeshRenderer>(true);
            for (int r = 0; r < renderers.Length; r++)
            {
                Material[] shared = renderers[r].sharedMaterials;
                Material[] fixedMaterials = new Material[shared.Length];
                for (int i = 0; i < shared.Length; i++)
                {
                    Material source = shared[i];
                    bool head = source != null &&
                        source.name.ToLowerInvariant().Contains("head");
                    Material material = source != null
                        ? new Material(source)
                        : new Material(Shader.Find("Standard"));
                    material.name = (source != null ? source.name : "RocketboxMaterial") +
                        (head ? "_HeadFixed" : "_BodyFixed");
                    material.color = Color.white;
                    Texture2D diffuse = head ? headColor : bodyColor;
                    Texture2D normal = head ? headNormal : bodyNormal;
                    Texture2D specular = head ? headSpecular : bodySpecular;
                    if (material.HasProperty("_MainTex"))
                        material.SetTexture("_MainTex", diffuse);
                    if (material.HasProperty("_BaseMap"))
                        material.SetTexture("_BaseMap", diffuse);
                    if (material.HasProperty("_BumpMap"))
                        material.SetTexture("_BumpMap", normal);
                    if (specular != null && material.HasProperty("_SpecGlossMap"))
                        material.SetTexture("_SpecGlossMap", specular);
                    string materialPath =
                        "Assets/Art/RocketboxSports/Materials/" + material.name + ".mat";
                    AssetDatabase.DeleteAsset(materialPath);
                    AssetDatabase.CreateAsset(material, materialPath);
                    fixedMaterials[i] = material;
                    Debug.Log("[TF3D][MODEL_IMPORT] Rocketbox material " + material.name +
                        ": diffuse=" + diffuse.name + ", normal=" + normal.name + ".");
                }
                renderers[r].sharedMaterials = fixedMaterials;
            }
        }

        private static void LogHumanoidMapping(Animator animator)
        {
            HumanBodyBones[] bones =
            {
                HumanBodyBones.Hips, HumanBodyBones.Spine, HumanBodyBones.Chest,
                HumanBodyBones.UpperChest, HumanBodyBones.Neck, HumanBodyBones.Head,
                HumanBodyBones.LeftShoulder, HumanBodyBones.LeftUpperArm,
                HumanBodyBones.LeftLowerArm, HumanBodyBones.LeftHand,
                HumanBodyBones.RightShoulder, HumanBodyBones.RightUpperArm,
                HumanBodyBones.RightLowerArm, HumanBodyBones.RightHand,
                HumanBodyBones.LeftUpperLeg, HumanBodyBones.LeftLowerLeg,
                HumanBodyBones.LeftFoot, HumanBodyBones.LeftToes,
                HumanBodyBones.RightUpperLeg, HumanBodyBones.RightLowerLeg,
                HumanBodyBones.RightFoot, HumanBodyBones.RightToes
            };
            for (int i = 0; i < bones.Length; i++)
            {
                Transform bone = animator.GetBoneTransform(bones[i]);
                Debug.Log("[TF3D][MODEL_IMPORT] Rocketbox humanoid " + bones[i] +
                    " -> " + (bone != null ? bone.name : "NULL") + ".");
            }
        }

        private static Mesh CreateMobileOptimizedMesh(Mesh sourceMesh)
        {
            if (sourceMesh.vertexCount <= MaxMobileFootballerVertices)
            {
                Debug.Log("[TF3D][MODEL_IMPORT] Source mesh already fits mobile budget: " +
                    sourceMesh.vertexCount + "/" + MaxMobileFootballerVertices + " vertices.");
                return sourceMesh;
            }

            MeshSimplifier simplifier = new MeshSimplifier(sourceMesh);
            SimplificationOptions options = simplifier.SimplificationOptions;
            options.PreserveBorderEdges = false;
            options.PreserveUVSeamEdges = false;
            options.PreserveUVFoldoverEdges = false;
            options.PreserveSurfaceCurvature = false;
            options.EnableSmartLink = true;
            options.MaxIterationCount = 300;
            options.Agressiveness = 8.0;
            simplifier.SimplificationOptions = options;
            simplifier.SimplifyMesh(MobileMeshQuality);

            Mesh optimizedMesh = simplifier.ToMesh();
            optimizedMesh.name = "FootballerPrototypeMobileMesh";
            optimizedMesh.RecalculateBounds();

            if (optimizedMesh.vertexCount > MaxMobileFootballerVertices)
            {
                int foundVertices = optimizedMesh.vertexCount;
                UnityEngine.Object.DestroyImmediate(optimizedMesh);
                throw new InvalidOperationException(
                    "Mobile skinned-mesh budget was not reached: found " +
                    foundVertices + " vertices, maximum " +
                    MaxMobileFootballerVertices + ". Refusing an unoptimized APK.");
            }

            ValidateSkinningData(sourceMesh, optimizedMesh);
            if (optimizedMesh.subMeshCount != sourceMesh.subMeshCount ||
                optimizedMesh.blendShapeCount != sourceMesh.blendShapeCount ||
                CountTriangles(optimizedMesh) <= 0)
            {
                UnityEngine.Object.DestroyImmediate(optimizedMesh);
                throw new InvalidOperationException(
                    "Mesh simplification dropped source submeshes, blend shapes or triangles.");
            }

            Directory.CreateDirectory("Assets/Resources/TF3D");
            AssetDatabase.DeleteAsset(MobileMeshAssetPath);
            AssetDatabase.CreateAsset(optimizedMesh, MobileMeshAssetPath);
            AssetDatabase.SaveAssets();

            Mesh savedMesh =
                AssetDatabase.LoadAssetAtPath<Mesh>(MobileMeshAssetPath);
            if (savedMesh == null)
                throw new InvalidOperationException(
                    "Simplified mobile mesh asset could not be reloaded from Resources/TF3D.");
            return savedMesh;
        }

        private static void ValidateSkinningData(Mesh sourceMesh, Mesh optimizedMesh)
        {
            if (optimizedMesh.bindposes == null ||
                optimizedMesh.bindposes.Length != sourceMesh.bindposes.Length)
                throw new InvalidOperationException(
                    "Mesh simplification changed the Humanoid bind-pose count.");

            BoneWeight[] weights = optimizedMesh.boneWeights;
            if (weights == null || weights.Length != optimizedMesh.vertexCount)
                throw new InvalidOperationException(
                    "Mesh simplification did not preserve one skin-weight record per vertex.");

            int bindPoseCount = optimizedMesh.bindposes.Length;
            for (int i = 0; i < weights.Length; i++)
            {
                BoneWeight weight = weights[i];
                float total = weight.weight0 + weight.weight1 +
                    weight.weight2 + weight.weight3;
                if (total <= 0.001f)
                    throw new InvalidOperationException(
                        "Simplified vertex " + i + " has no Humanoid skin influence.");

                ValidateBoneIndex(weight.boneIndex0, weight.weight0, bindPoseCount, i);
                ValidateBoneIndex(weight.boneIndex1, weight.weight1, bindPoseCount, i);
                ValidateBoneIndex(weight.boneIndex2, weight.weight2, bindPoseCount, i);
                ValidateBoneIndex(weight.boneIndex3, weight.weight3, bindPoseCount, i);

                if (Mathf.Abs(total - 1f) > 0.0001f)
                {
                    weight.weight0 /= total;
                    weight.weight1 /= total;
                    weight.weight2 /= total;
                    weight.weight3 /= total;
                    weights[i] = weight;
                }
            }

            optimizedMesh.boneWeights = weights;
        }

        private static void ValidateBoneIndex(
            int boneIndex, float weight, int bindPoseCount, int vertexIndex)
        {
            if (weight > 0.0001f && (boneIndex < 0 || boneIndex >= bindPoseCount))
                throw new InvalidOperationException(
                    "Simplified vertex " + vertexIndex +
                    " references missing Humanoid bind pose " + boneIndex + ".");
        }

        private static long CountTriangles(Mesh mesh)
        {
            long total = 0;
            for (int i = 0; i < mesh.subMeshCount; i++)
                total += (long)mesh.GetIndexCount(i) / 3L;
            return total;
        }

        private static void RequireHumanoidRig(Animator animator)
        {
            HumanBodyBones[] requiredBones =
            {
                HumanBodyBones.Head,
                HumanBodyBones.LeftUpperLeg,
                HumanBodyBones.LeftLowerLeg,
                HumanBodyBones.LeftFoot,
                HumanBodyBones.RightUpperLeg,
                HumanBodyBones.RightLowerLeg,
                HumanBodyBones.RightFoot,
                HumanBodyBones.LeftUpperArm,
                HumanBodyBones.LeftLowerArm,
                HumanBodyBones.LeftHand,
                HumanBodyBones.RightUpperArm,
                HumanBodyBones.RightLowerArm,
                HumanBodyBones.RightHand
            };
            for (int i = 0; i < requiredBones.Length; i++)
            {
                if (animator.GetBoneTransform(requiredBones[i]) == null)
                    throw new InvalidOperationException(
                        "The imported Humanoid Avatar is missing required bone " +
                        requiredBones[i] + ".");
            }
        }
    }

    /// <summary>
    /// Material-only Rocketbox import fix, adapted from Microsoft's
    /// FixRocketboxMaxImport postprocessor (MIT). There is deliberately no
    /// model postprocessing here: the b9a7cb9 comparison showed that the
    /// original Humanoid import of this FBX retargets the shared locomotion
    /// clips correctly, while rotating Bip01 clavicle/upper-arm bones during
    /// import changes the Avatar reference pose and spoils the run cycle.
    /// The m301 materials carry their color only in the diffuse texture, so
    /// their base color must stay white (Unity multiplies texture x color).
    /// Explicit diffuse/normal assignment still happens in
    /// FixRocketboxMaterials() when the comparison prefab is built.
    /// </summary>
    internal sealed class RocketboxPostprocessor : AssetPostprocessor
    {
        private void OnPostprocessMaterial(Material material)
        {
            if (material != null && material.name.StartsWith("m301"))
                material.color = Color.white;
        }
    }
}
