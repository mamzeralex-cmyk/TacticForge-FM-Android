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

        // The source FBX currently imports at 143,899 vertices per player.
        // 16k retains useful body/kit silhouette at broadcast-camera pixel sizes.
        private const int MaxMobileFootballerVertices = 16000;
        private const float MobileMeshQuality = 0.08f;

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
            options.MaxIterationCount = 150;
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
}
