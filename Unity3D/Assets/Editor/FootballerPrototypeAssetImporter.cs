using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Imports and validates the shared CC0 rigged footballer used by every
    /// active player and reserve. CI downloads the FBX; the runtime instances a
    /// generated prefab so the large binary does not need to be committed.
    /// </summary>
    public static class FootballerPrototypeAssetImporter
    {
        private const string ModelAssetPath =
            "Assets/Art/FootballerPrototype/ManBaseCharacterRigged.fbx";
        private const string PrefabAssetPath =
            "Assets/Resources/TF3D/FootballerPrototype.prefab";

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
            // submeshes once per shared source mesh. Read/Write must be enabled or
            // Unity can expose no CPU vertex array in the Android player.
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

            // Locomotion clips are required for this build. Never silently ship a
            // successful APK with the procedural-only fallback after a retargeting failure.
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
                        "Unity could not instantiate the imported footballer model.");
                instance.name = "Rigged Man Base";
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

                SkinnedMeshRenderer[] skinned =
                    instance.GetComponentsInChildren<SkinnedMeshRenderer>(true);
                if (skinned.Length == 0)
                    throw new InvalidOperationException(
                        "The footballer FBX imported without a SkinnedMeshRenderer.");

                HashSet<Transform> uniqueBones = new HashSet<Transform>();
                int vertexCount = 0;
                int skinInfluenceMax = 0;
                int verticesWithOverTwoInfluences = 0;
                int skinInfluenceVertexTotal = 0;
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
                    // Measure how many bone influences the imported mesh really
                    // carries per vertex. Runtime SkinQuality.Bone4 can only use
                    // influences present here; Bone2 truncation is only harmless
                    // if this asset is authored with at most two per vertex.
                    BoneWeight[] boneWeights = renderer.sharedMesh.boneWeights;
                    for (int vertexIndex = 0; vertexIndex < boneWeights.Length; vertexIndex++)
                    {
                        int influences = 0;
                        if (boneWeights[vertexIndex].weight0 > 0.001f) influences++;
                        if (boneWeights[vertexIndex].weight1 > 0.001f) influences++;
                        if (boneWeights[vertexIndex].weight2 > 0.001f) influences++;
                        if (boneWeights[vertexIndex].weight3 > 0.001f) influences++;
                        if (influences > skinInfluenceMax)
                            skinInfluenceMax = influences;
                        if (influences > 2)
                            verticesWithOverTwoInfluences++;
                    }
                    skinInfluenceVertexTotal += boneWeights.Length;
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

                Debug.Log("[TF3D][MODEL_IMPORT] Skin influences: max=" + skinInfluenceMax +
                    ", verticesWithMoreThanTwo=" + verticesWithOverTwoInfluences +
                    "/" + skinInfluenceVertexTotal + ".");
                if (skinInfluenceMax <= 2)
                    Debug.LogWarning("[TF3D][MODEL_IMPORT] Footballer mesh carries at most two " +
                        "influences per vertex; runtime Bone4 will have no deformation effect " +
                        "on this asset (kept for correctness if the source asset is replaced).");

                if (vertexCount < 5000 || uniqueBones.Count < 15)
                    throw new InvalidOperationException(
                        "Imported footballer model is incomplete: vertices=" + vertexCount +
                        ", bones=" + uniqueBones.Count + ".");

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
                if (verifiedAnimator == null || verifiedAnimator.avatar == null ||
                    !verifiedAnimator.avatar.isValid || !verifiedAnimator.avatar.isHuman ||
                    verifiedAnimator.runtimeAnimatorController == null ||
                    verifiedAnimator.runtimeAnimatorController.name != "FootballerLocomotion" ||
                    verifiedPrefab.GetComponentsInChildren<SkinnedMeshRenderer>(true).Length == 0)
                    throw new InvalidOperationException(
                        "Saved footballer prefab failed its post-save Humanoid/skin/locomotion-controller validation.");

                Debug.Log("[TF3D][MODEL_IMPORT] Valid CC0 Humanoid prototype prepared: " +
                    "vertices=" + vertexCount + ", uniqueBones=" + uniqueBones.Count +
                    ", skinnedRenderers=" + skinned.Length +
                    ", avatar=" + verifiedAnimator.avatar.name +
                    ", prefab=" + PrefabAssetPath +
                    ". The shared full-roster mesh retains source detail without duplicating mesh data per player.");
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
