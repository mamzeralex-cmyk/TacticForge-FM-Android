using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Imports and validates the two shared rigged footballers used by every
    /// active player and reserve: variant A is the low-poly KayKit Adventurers
    /// Knight with baked adult-ish proportions (CC0, see
    /// Assets/Art/KayKitAdventurers/SOURCE.md); variant B is the converted
    /// CesiumMan with adult proportions (CC BY 4.0, see
    /// Assets/Art/CesiumMan/SOURCE.md). Both are committed directly to the
    /// repository. The runtime instances generated prefabs and switches the
    /// active variant live via the MODEL A/B HUD button; only the selected
    /// variant is rendered and animated per player.
    /// </summary>
    public static class FootballerPrototypeAssetImporter
    {
        private const string ModelAssetPathA =
            "Assets/Art/KayKitAdventurers/Knight.fbx";
        private const string ModelAssetPathB =
            "Assets/Art/CesiumMan/CesiumMan.fbx";

        // Deliberate low-poly budget for 22 on-pitch players on a phone.
        // The Knight skinned body is ~4,148 triangles and CesiumMan ~4,672;
        // anything remotely like the former ~144k-vertex Grab3D figure must
        // fail loudly.
        private const int MaxBodyTriangles = 8000;
        private const int MinBodyVertices = 2000;
        private const string PrefabAssetPathA =
            "Assets/Resources/TF3D/FootballerPrototype.prefab";
        private const string PrefabAssetPathB =
            "Assets/Resources/TF3D/FootballerPrototypeB.prefab";

        public static void Prepare()
        {
            Avatar avatarA = ConfigureHumanoidModel(ModelAssetPathA);
            Avatar avatarB = ConfigureHumanoidModel(ModelAssetPathB);

            // Locomotion clips are required for this build. Never silently ship a
            // successful APK with the procedural-only fallback after a retargeting failure.
            RuntimeAnimatorController locomotionController =
                FootballerLocomotionAnimationImporter.Prepare(avatarA);
            if (locomotionController == null)
                throw new InvalidOperationException(
                    "Humanoid locomotion controller was not created; refusing a fallback-only APK.");

            BuildVariantPrefab(
                ModelAssetPathA, avatarA, locomotionController,
                "KayKit Knight", "FootballerPrototype", PrefabAssetPathA);
            BuildVariantPrefab(
                ModelAssetPathB, avatarB, locomotionController,
                "CesiumMan", "FootballerPrototypeB", PrefabAssetPathB);
        }

        private static Avatar ConfigureHumanoidModel(string modelAssetPath)
        {
            if (!File.Exists(modelAssetPath))
                throw new FileNotFoundException(
                    "The committed CC0 rigged footballer FBX is missing.", modelAssetPath);

            AssetDatabase.ImportAsset(modelAssetPath, ImportAssetOptions.ForceUpdate);
            ModelImporter importer = AssetImporter.GetAtPath(modelAssetPath) as ModelImporter;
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
            // submeshes once per shared source mesh. Read/Write must be enabled or
            // Unity can expose no CPU vertex array in the Android player.
            importer.isReadable = true;
            importer.meshCompression = ModelImporterMeshCompression.Off;
            importer.SaveAndReimport();

            GameObject importedModel =
                AssetDatabase.LoadAssetAtPath<GameObject>(modelAssetPath);
            Avatar avatar = AssetDatabase.LoadAllAssetsAtPath(modelAssetPath)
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

            return avatar;
        }

        private static void BuildVariantPrefab(
            string modelAssetPath, Avatar avatar,
            RuntimeAnimatorController locomotionController,
            string instanceName, string wrapperName, string prefabAssetPath)
        {
            GameObject importedModel =
                AssetDatabase.LoadAssetAtPath<GameObject>(modelAssetPath);
            if (importedModel == null)
                throw new InvalidOperationException(
                    "Unity could not instantiate the imported footballer model " +
                    modelAssetPath + ".");

            GameObject wrapper = new GameObject(wrapperName);
            try
            {
                GameObject instance = PrefabUtility.InstantiatePrefab(importedModel) as GameObject;
                if (instance == null)
                    throw new InvalidOperationException(
                        "Unity could not instantiate the imported footballer model.");
                instance.name = instanceName;
                instance.transform.SetParent(wrapper.transform, false);

                Animator animator = instance.GetComponentInChildren<Animator>(true);
                if (animator == null)
                    animator = instance.AddComponent<Animator>();
                animator.avatar = avatar;
                animator.runtimeAnimatorController = locomotionController;
                animator.applyRootMotion = false;
                animator.cullingMode = AnimatorCullingMode.CullUpdateTransforms;

                RequireBone(animator, HumanBodyBones.Head);
                RequireBone(animator, HumanBodyBones.LeftUpperLeg);
                RequireBone(animator, HumanBodyBones.LeftLowerLeg);
                RequireBone(animator, HumanBodyBones.LeftFoot);
                RequireBone(animator, HumanBodyBones.RightUpperLeg);
                RequireBone(animator, HumanBodyBones.RightLowerLeg);
                RequireBone(animator, HumanBodyBones.RightFoot);
                RequireBone(animator, HumanBodyBones.LeftUpperArm);
                RequireBone(animator, HumanBodyBones.LeftLowerArm);
                RequireBone(animator, HumanBodyBones.LeftHand);
                RequireBone(animator, HumanBodyBones.RightUpperArm);
                RequireBone(animator, HumanBodyBones.RightLowerArm);
                RequireBone(animator, HumanBodyBones.RightHand);

                // The KayKit FBX ships non-skinned accessories (helmet, cape,
                // swords, shields) as plain mesh renderers parented around the
                // rig. A footballer must render only the skinned body, so strip
                // every renderer that is not skinned. Only the components are
                // destroyed — never the GameObject — in case an accessory mesh
                // node happens to share a transform with a bone.
                Renderer[] allRenderers =
                    instance.GetComponentsInChildren<Renderer>(true);
                int strippedAccessories = 0;
                for (int rendererIndex = 0; rendererIndex < allRenderers.Length; rendererIndex++)
                {
                    Renderer renderer = allRenderers[rendererIndex];
                    if (renderer is SkinnedMeshRenderer)
                        continue;
                    MeshFilter accessoryFilter =
                        renderer.GetComponent<MeshFilter>();
                    if (accessoryFilter != null)
                        UnityEngine.Object.DestroyImmediate(accessoryFilter);
                    UnityEngine.Object.DestroyImmediate(renderer);
                    strippedAccessories++;
                }
                Debug.Log("[TF3D][MODEL_IMPORT] Stripped non-skinned accessory renderers: " +
                    strippedAccessories + ".");

                SkinnedMeshRenderer[] skinned =
                    instance.GetComponentsInChildren<SkinnedMeshRenderer>(true);
                if (skinned.Length == 0)
                    throw new InvalidOperationException(
                        "The footballer FBX imported without a SkinnedMeshRenderer.");

                HashSet<Transform> uniqueBones = new HashSet<Transform>();
                int vertexCount = 0;
                int triangleCount = 0;
                for (int rendererIndex = 0; rendererIndex < skinned.Length; rendererIndex++)
                {
                    SkinnedMeshRenderer renderer = skinned[rendererIndex];
                    if (renderer.sharedMesh == null)
                        throw new InvalidOperationException(
                            "Imported skinned renderer has no mesh: " + renderer.name);
                    if (!renderer.sharedMesh.isReadable)
                        throw new InvalidOperationException(
                            "Imported skinned mesh is not CPU-readable; enable ModelImporter Read/Write: " +
                            renderer.name);
                    vertexCount += renderer.sharedMesh.vertexCount;
                    triangleCount += renderer.sharedMesh.triangles.Length / 3;
                    if (renderer.bones != null)
                    {
                        for (int boneIndex = 0; boneIndex < renderer.bones.Length; boneIndex++)
                        {
                            if (renderer.bones[boneIndex] != null)
                                uniqueBones.Add(renderer.bones[boneIndex]);
                        }
                    }

                    Material[] materials = renderer.sharedMaterials;
                    string materialNames = string.Join(",",
                        materials.Select(material =>
                            material != null ? material.name : "<null>").ToArray());
                    Debug.Log("[TF3D][MODEL_IMPORT] Renderer=" + renderer.name +
                        "; materials=" + materialNames +
                        "; vertices=" + renderer.sharedMesh.vertexCount);
                }

                if (vertexCount < MinBodyVertices || uniqueBones.Count < 15)
                    throw new InvalidOperationException(
                        "Imported footballer model is incomplete: vertices=" + vertexCount +
                        ", bones=" + uniqueBones.Count + ".");
                if (triangleCount <= 0 || triangleCount > MaxBodyTriangles)
                    throw new InvalidOperationException(
                        "Imported footballer body is outside the low-poly budget: triangles=" +
                        triangleCount + " (allowed 1.." + MaxBodyTriangles + "). " +
                        "The shared 22-player figure must stay cheap enough for a phone.");

                animator.enabled = false;
                Directory.CreateDirectory("Assets/Resources/TF3D");
                PrefabUtility.UnpackPrefabInstance(
                    instance, PrefabUnpackMode.Completely, InteractionMode.AutomatedAction);
                GameObject savedPrefab =
                    PrefabUtility.SaveAsPrefabAsset(wrapper, prefabAssetPath);
                if (savedPrefab == null)
                    throw new InvalidOperationException(
                        "Unity failed to save the generated footballer prefab.");

                AssetDatabase.SaveAssets();
                AssetDatabase.Refresh();

                GameObject verifiedPrefab =
                    AssetDatabase.LoadAssetAtPath<GameObject>(prefabAssetPath);
                Animator verifiedAnimator = verifiedPrefab != null
                    ? verifiedPrefab.GetComponentInChildren<Animator>(true) : null;
                if (verifiedAnimator == null || verifiedAnimator.avatar == null ||
                    !verifiedAnimator.avatar.isValid || !verifiedAnimator.avatar.isHuman ||
                    verifiedAnimator.runtimeAnimatorController == null ||
                    verifiedAnimator.runtimeAnimatorController.name != "FootballerLocomotion" ||
                    verifiedPrefab.GetComponentsInChildren<SkinnedMeshRenderer>(true).Length == 0)
                    throw new InvalidOperationException(
                        "Saved footballer prefab failed its post-save Humanoid/skin/locomotion-controller validation.");

                Debug.Log("[TF3D][MODEL_IMPORT] Valid Humanoid prototype prepared: " +
                    "vertices=" + vertexCount + ", triangles=" + triangleCount +
                    ", uniqueBones=" + uniqueBones.Count +
                    ", skinnedRenderers=" + skinned.Length +
                    ", strippedAccessories=" + strippedAccessories +
                    ", avatar=" + verifiedAnimator.avatar.name +
                    ", prefab=" + prefabAssetPath +
                    ". Low-poly body shared by the full roster without duplicating mesh data per player.");
            }
            finally
            {
                UnityEngine.Object.DestroyImmediate(wrapper);
            }
        }

        private static void RequireBone(Animator animator, HumanBodyBones bone)
        {
            if (animator.GetBoneTransform(bone) == null)
                throw new InvalidOperationException(
                    "The imported Humanoid Avatar is missing required bone " + bone + ".");
        }
    }
}
