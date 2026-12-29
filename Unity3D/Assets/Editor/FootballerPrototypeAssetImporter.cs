using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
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
            importer.SaveAndReimport();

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
                AssetDatabase.LoadAssetAtPath<RuntimeAnimatorController>(
                    "Assets/Resources/TF3D/FootballerLocomotionKayKit.controller");
            if (locomotionController == null)
                locomotionController = FootballerLocomotionAnimationImporter.PrepareKayKit(avatar);
            if (locomotionController == null)
                throw new InvalidOperationException(
                    "Humanoid locomotion controller is missing for the reference footballer.");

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
                    verifiedAnimator.runtimeAnimatorController.name != "FootballerLocomotionKayKit")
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
